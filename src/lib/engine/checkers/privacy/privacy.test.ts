import { describe, expect, it, vi } from "vitest";
import {
  GOV_ID_GUIDES,
  INCIDENT_PLANS,
  analyze,
  analyzeApp,
  analyzeCall,
  analyzePhoneFormat,
  analyzeUpi,
  buildFootprintLinks,
  checkEmailDomain,
  checkPasswordKAnonymity,
  evaluatePasswordStrength,
  isValidEmailFormat,
  sha1HexUpper,
} from "../../index";
import { checkEmailBreaches } from "./hibp";

describe("hard-STOP score floor calibration", () => {
  it("floors hard-rule STOP score at 90 across checkers when raw points < 90", () => {
    const appR = analyzeApp({ apkFromStranger: true });
    expect(appR.verdict).toBe("STOP");
    expect(appR.forcedStopBy).toContain("apk_from_stranger");
    expect(appR.score).toBe(90);

    const callR = analyzeCall({ askedForOtpPinCvv: true });
    expect(callR.verdict).toBe("STOP");
    expect(callR.forcedStopBy).toContain("call_otp_request");
    expect(callR.score).toBe(90);

    const upiR = analyzeUpi({ input: "refund@ybl", context: "refund" });
    expect(upiR.verdict).toBe("STOP");
    expect(upiR.forcedStopBy).toContain("upi_lure_context_stop");
    expect(upiR.score).toBe(90);
  });
});

describe("email validation, disposable detection & HIBP adapter", () => {
  it("validates email format and flags disposable domains", () => {
    expect(isValidEmailFormat("user@example.com")).toBe(true);
    expect(isValidEmailFormat("not-an-email")).toBe(false);

    expect(checkEmailDomain("abc@mailinator.com")).toEqual({
      valid: true,
      domain: "mailinator.com",
      isDisposable: true,
    });
    expect(checkEmailDomain("ramesh@gmail.com")).toEqual({
      valid: true,
      domain: "gmail.com",
      isDisposable: false,
    });

    const r = analyze({ kind: "privacy", text: "temp@yopmail.com" });
    expect(r.verdict).toBe("CAUTION");
    expect(r.evidence.some((e) => e.id === "privacy_disposable_email")).toBe(true);
  });

  it("returns not_checked honestly when HIBP_API_KEY is absent", async () => {
    const res = await checkEmailBreaches("user@example.com", { apiKey: "" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("NOT_CONFIGURED");
      expect(res.source.status).toBe("not_checked");
    }
  });

  it("parses mocked HIBP breach response and 404 clean response", async () => {
    const breached = await checkEmailBreaches("user@example.com", {
      apiKey: "fake-key",
      fetchFn: async () =>
        new Response(
          JSON.stringify([
            {
              Name: "ExampleBreach",
              Domain: "example.org",
              BreachDate: "2023-05-01",
              PwnCount: 500000,
              DataClasses: ["Email addresses", "Passwords"],
            },
          ]),
          { status: 200 },
        ),
    });
    expect(breached.ok).toBe(true);
    if (breached.ok) {
      expect(breached.breached).toBe(true);
      expect(breached.breaches[0]?.name).toBe("ExampleBreach");
      expect(breached.breaches[0]?.breachDate).toBe("2023-05-01");
      expect(breached.source.status).toBe("checked");
    }

    const clean = await checkEmailBreaches("clean@example.com", {
      apiKey: "fake-key",
      fetchFn: async () => new Response(null, { status: 404 }),
    });
    expect(clean.ok).toBe(true);
    if (clean.ok) {
      expect(clean.breached).toBe(false);
      expect(clean.breaches).toHaveLength(0);
    }
  });

  it("never fakes clean result on HIBP error", async () => {
    const res = await checkEmailBreaches("user@example.com", {
      apiKey: "fake-key",
      fetchFn: async () => new Response("error", { status: 500 }),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.source.status).toBe("failed");
  });
});

describe("password k-anonymity & strength", () => {
  it("sends ONLY the 5-character SHA-1 prefix and matches suffix locally", async () => {
    const secret = "SuperSecret#Test2026!";
    const fullHash = await sha1HexUpper(secret);
    const prefix = fullHash.slice(0, 5);
    const suffix = fullHash.slice(5);

    let calledUrl = "";
    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      calledUrl = String(url);
      return new Response(`00000000000000000000000000000000000:0\n${suffix}:42\n`, { status: 200 });
    });

    const res = await checkPasswordKAnonymity(secret, mockFetch as unknown as typeof fetch);
    expect(mockFetch).toHaveBeenCalledOnce();
    expect(calledUrl).toBe(`https://api.pwnedpasswords.com/range/${prefix}`);
    expect(calledUrl).not.toContain(secret);
    expect(calledUrl).not.toContain(fullHash);
    expect(calledUrl).not.toContain(suffix);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.prefix).toBe(prefix);
      expect(res.count).toBe(42);
      expect(res.source.status).toBe("checked");
    }
  });

  it("evaluates password strength locally", () => {
    expect(evaluatePasswordStrength("password").label).toBe("weak");
    expect(evaluatePasswordStrength("india123").label).toBe("weak");
    expect(evaluatePasswordStrength("Ab1!").label).toBe("weak");
    expect(evaluatePasswordStrength("HelloWorld1").label).toBe("fair");
    expect(evaluatePasswordStrength("HelloWorld12").label).toBe("strong");
    expect(evaluatePasswordStrength("Tr0ub4dor&Horse!2026").label).toBe("very_strong");
  });
});

describe("phone format, gov ID safety, incident plans & footprint links", () => {
  it("formats Indian mobile numbers without claiming leak database access", () => {
    const info = analyzePhoneFormat("+91 98765 43210");
    expect(info?.kind).toBe("indian_mobile");
    expect(info?.note).toMatch(/do not access truecaller/i);
  });

  it("every government ID guide warns that no public tool can list all leaks", () => {
    expect(GOV_ID_GUIDES.map((g) => g.id)).toEqual([
      "aadhaar",
      "pan",
      "passport",
      "voter_id",
      "driving_licence",
    ]);
    for (const guide of GOV_ID_GUIDES) {
      expect(guide.disclaimer).toMatch(/no public tool can list everywhere an id has leaked/i);
    }
  });

  it("incident plans are specific per incident type and include 1930 for money/credentials", () => {
    expect(INCIDENT_PLANS).toHaveLength(6);
    const byId = new Map(INCIDENT_PLANS.map((p) => [p.id, p]));
    expect(byId.get("sent_money")?.steps.join(" ")).toContain("1930");
    expect(byId.get("shared_credentials")?.steps.join(" ")).toContain("1930");
    expect(byId.get("screen_shared")?.steps.join(" ")).toContain("1930");
    expect(byId.get("installed_app")?.steps.join(" ")).toMatch(/accessibility/i);
    expect(byId.get("shared_id")?.steps.join(" ")).toMatch(/biometrics/i);
    expect(byId.get("clicked_link")?.steps.join(" ")).toMatch(/close the browser tab/i);

    // Ensure plans are genuinely distinct (not identical boilerplate)
    const firstSteps = new Set(INCIDENT_PLANS.map((p) => p.steps[0]));
    expect(firstSteps.size).toBeGreaterThanOrEqual(5);
  });

  it("generates local quoted search links for Google, DuckDuckGo, and Bing", () => {
    expect(buildFootprintLinks({})).toHaveLength(0);
    const links = buildFootprintLinks({ name: "Asha Rao", email: "asha@example.com" });
    expect(links).toHaveLength(6);
    expect(links[0]?.url).toContain("https://www.google.com/search?q=");
    expect(links[0]?.url).toContain(encodeURIComponent('"Asha Rao"'));
    expect(links.some((l) => l.engine === "DuckDuckGo")).toBe(true);
    expect(links.some((l) => l.engine === "Bing")).toBe(true);
  });
});
