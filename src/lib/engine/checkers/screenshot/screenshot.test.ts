import { describe, expect, it, vi } from "vitest";
import { analyzeScreenshotText, processScreenshotUpload } from "./index";
import { createGeminiVisionAdapter, MAX_SCREENSHOT_BYTES } from "./vision";

const validImage = {
  mimeType: "image/png",
  base64Data: Buffer.from("fake-png-bytes").toString("base64"),
  byteLength: 14,
};

describe("screenshot checker & vision adapter", () => {
  it("rejects upload when consent checkbox is not ticked", async () => {
    const adapter = createGeminiVisionAdapter("mock-key", async () => "unused");
    const res = await processScreenshotUpload({ consent: false, image: validImage }, adapter);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("CONSENT_REQUIRED");
  });

  it("returns VISION_NOT_CONFIGURED honestly when GEMINI_API_KEY is absent (never fakes OCR)", async () => {
    const adapter = createGeminiVisionAdapter("");
    expect(adapter.isConfigured).toBe(false);
    const res = await processScreenshotUpload({ consent: true, image: validImage }, adapter);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("VISION_NOT_CONFIGURED");
      expect(res.message).toMatch(/not configured/i);
    }
  });

  it("rejects unsupported MIME types and oversized images", async () => {
    const adapter = createGeminiVisionAdapter("mock-key", async () => "ok");
    const badMime = await processScreenshotUpload(
      { consent: true, image: { ...validImage, mimeType: "application/pdf" } },
      adapter,
    );
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) expect(badMime.code).toBe("INVALID_IMAGE");

    const tooBig = await processScreenshotUpload(
      { consent: true, image: { ...validImage, byteLength: MAX_SCREENSHOT_BYTES + 1 } },
      adapter,
    );
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.code).toBe("INVALID_IMAGE");
  });

  it("routes mocked vision-extracted text through both message engine and website URL rules", async () => {
    const transport = vi.fn(
      async () => "Your SBI account is blocked! Share OTP now at https://sbi-kyc-update.xyz/verify",
    );
    const adapter = createGeminiVisionAdapter("mock-key", transport);
    expect(adapter.isConfigured).toBe(true);

    const res = await processScreenshotUpload({ consent: true, image: validImage }, adapter);
    expect(transport).toHaveBeenCalledOnce();
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.report.checker).toBe("screenshot");
      expect(res.report.verdict).toBe("STOP");
      expect(res.report.forcedStopBy).toContain("otp_request");
      expect(res.report.evidence.map((e) => e.id)).toContain("brand_in_domain");
      expect(res.report.sources?.find((s) => s.name === "Image storage")?.detail).toMatch(/never stored/i);
    }
  });

  it("manual paste fallback runs the same message + URL engine and enforces shortener CAUTION", () => {
    const r = analyzeScreenshotText("Check this link: https://bit.ly/3xyz", "manual_paste");
    expect(r.checker).toBe("screenshot");
    expect(r.verdict).not.toBe("LOOKS_OK");
    expect(r.evidence.some((e) => e.id === "url_shortener")).toBe(true);
  });
});
