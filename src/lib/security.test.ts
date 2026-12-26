import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { POST as emailPost } from "@/app/api/check-email-exposure/route";
import { POST as screenshotPost } from "@/app/api/check-screenshot/route";
import { POST as websitePost } from "@/app/api/check-website/route";
import { POST as explainPost } from "@/app/api/explain/route";
import { analyze, analyzeUpi, parseUpiIntent } from "./engine";
import { hasValidImageMagicBytes } from "./engine/checkers/screenshot/vision";
import { parseFlexibleIpv4ToInt, resolveAndValidateHost } from "./engine/checkers/website/ssrf";
import { normalizeWebsiteUrl, runUrlChecks } from "./engine/checkers/website/urlChecks";
import { buildShareSummary } from "./summary";

describe("SSRF adversarial bypass regression tests", () => {
  it.each([
    "2130706433", // decimal 127.0.0.1
    "0x7f000001", // hex 127.0.0.1
    "0177.0.0.1", // octal 127.0.0.1
    "127.1", // shorthand 127.0.0.1
    "0", // shorthand 0.0.0.0
    "0x0", // hex 0.0.0.0
    "012.0.0.1", // octal 10.0.0.1
    "0251.0376.0251.0376", // octal 169.254.169.254
    "2852039166", // decimal 169.254.169.254
    "localhost.",
    "::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
  ])("resolveAndValidateHost blocks non-canonical/private target: %s", async (target) => {
    const res = await resolveAndValidateHost(target, async () => {
      throw new Error("Should never reach DNS for blocked literal/alias");
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("BLOCKED_ADDRESS");
  });

  it("parseFlexibleIpv4ToInt converts canonical public IP and ignores domain names", () => {
    expect(parseFlexibleIpv4ToInt("93.184.216.34")).toBe(1572395042);
    expect(parseFlexibleIpv4ToInt("example.com")).toBeNull();
  });

  it("flags URLs with credentials and ignores fragment-injected internal URLs", () => {
    const cred = normalizeWebsiteUrl("https://sbi.co.in:pass@evil.example/kyc");
    expect(cred.ok).toBe(true);
    if (cred.ok) {
      expect(runUrlChecks(cred.url).some((e) => e.id === "url_userinfo_at")).toBe(true);
    }

    const frag = normalizeWebsiteUrl("https://example.com/#http://127.0.0.1/admin");
    expect(frag.ok).toBe(true);
    if (frag.ok) {
      expect(frag.url.hostname).toBe("example.com");
    }
  });
});

describe("API abuse, content-type, body-size & magic-byte regression tests", () => {
  it("validates real PNG/JPEG/WebP magic bytes and rejects spoofed content", () => {
    expect(hasValidImageMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png")).toBe(true);
    expect(hasValidImageMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
    expect(
      hasValidImageMagicBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
        "image/webp",
      ),
    ).toBe(true);
    expect(hasValidImageMagicBytes(new TextEncoder().encode("<script>alert(1)</script>"), "image/png")).toBe(false);
  });

  it("enforces Content-Type and body size on /api/check-website", async () => {
    const badCt = await websitePost(
      new Request("http://localhost/api/check-website", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: '{"url":"https://example.com"}',
      }),
    );
    expect(badCt.status).toBe(415);

    const big = await websitePost(
      new Request("http://localhost/api/check-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: `https://example.com/${"a".repeat(9000)}` }),
      }),
    );
    expect(big.status).toBe(413);

    const malformed = await websitePost(
      new Request("http://localhost/api/check-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad json",
      }),
    );
    expect(malformed.status).toBe(400);
    const errText = await malformed.text();
    expect(errText).not.toMatch(/at\s+\w+\s+\(/);
    expect(errText).not.toContain("C:\\");
  });

  it("enforces Content-Type and body size on /api/check-email-exposure", async () => {
    const badCt = await emailPost(
      new Request("http://localhost/api/check-email-exposure", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: '{"email":"a@b.com"}',
      }),
    );
    expect(badCt.status).toBe(415);

    const big = await emailPost(
      new Request("http://localhost/api/check-email-exposure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: `${"a".repeat(5000)}@b.com` }),
      }),
    );
    expect(big.status).toBe(413);
  });

  it("enforces Content-Type, Content-Length, and magic bytes on /api/check-screenshot", async () => {
    const badCt = await screenshotPost(
      new Request("http://localhost/api/check-screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
    );
    expect(badCt.status).toBe(415);

    const fd = new FormData();
    fd.append("consent", "true");
    fd.append("image", new Blob(["not actually a png"], { type: "image/png" }), "fake.png");
    const spoofed = await screenshotPost(
      new Request("http://localhost/api/check-screenshot", {
        method: "POST",
        body: fd,
      }),
    );
    expect(spoofed.status).toBe(400);
    const body = await spoofed.json();
    expect(body.error).toMatch(/valid png, jpeg or webp/i);
  });

  it("enforces Content-Type, size, and score bounds on /api/explain", async () => {
    const badCt = await explainPost(
      new Request("http://localhost/api/explain", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "{}",
      }),
    );
    expect(badCt.status).toBe(415);

    const badScore = await explainPost(
      new Request("http://localhost/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "en",
          report: { verdict: "STOP", score: 999, evidence: [], nextSteps: [] },
        }),
      }),
    );
    expect(badScore.status).toBe(400);
  });
});

describe("XSS, security headers, and robustness", () => {
  it("keeps HTML/script payloads inert in UPI parsing, reports, and share summaries", () => {
    const payload = '<script>alert(1)</script><img src=x onerror=alert(1)>';
    const parsed = parseUpiIntent(`upi://pay?pa=shop@okaxis&pn=${encodeURIComponent(payload)}&tn=${encodeURIComponent(payload)}`);
    expect(parsed?.pn).toBe(payload);

    const r = analyze({ kind: "message", text: `${payload} send me the OTP` });
    expect(r.verdict).toBe("STOP");
    const summary = buildShareSummary(r, "en");
    expect(summary).not.toContain("<script>");
    expect(summary).not.toContain("onerror=");

    const upiR = analyzeUpi({ input: `upi://pay?pa=shop@okaxis&tn=${encodeURIComponent(payload)}`, context: "refund" });
    expect(upiR.verdict).toBe("STOP");
    expect(buildShareSummary(upiR, "en")).not.toContain("<script>");
  });

  it("handles very long, emoji, and RTL text cleanly without crashing", () => {
    const rtl = `تحذير عاجل 🚨🔐 ${"A".repeat(4000)} send me the OTP`;
    const r = analyze({ kind: "message", text: rtl });
    expect(r.verdict).toBe("STOP");
    expect(r.score).toBe(90);
  });

  it("configures strict security headers in next.config.ts", async () => {
    const headerRules = await nextConfig.headers?.();
    expect(headerRules).toBeDefined();
    const list = headerRules?.[0]?.headers ?? [];
    const byKey = new Map(list.map((h) => [h.key.toLowerCase(), h.value]));
    expect(byKey.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(byKey.get("content-security-policy")).toContain("object-src 'none'");
    expect(byKey.get("content-security-policy")).toContain("https://api.pwnedpasswords.com");
    expect(byKey.get("x-content-type-options")).toBe("nosniff");
    expect(byKey.get("referrer-policy")).toBe("no-referrer");
    expect(byKey.get("x-frame-options")).toBe("DENY");
  });
});
