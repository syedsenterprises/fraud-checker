import { describe, expect, it } from "vitest";
import { analyze, detectInputKind, extractEntities, isCheckerAvailable } from "./index";
import { SAMPLE_CASES } from "../samples";

const check = (text: string) => analyze({ kind: "message", text });
const ids = (text: string) => check(text).evidence.map((e) => e.id);

describe("hard STOP rules", () => {
  it("digital arrest = STOP", () => {
    const r = check("This is CBI. You are under digital arrest. Do not disconnect the call.");
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("digital_arrest");
    expect(r.category).toBe("digital_arrest");
  });

  it("OTP request = STOP", () => {
    const r = check("Please share the OTP sent to your phone to complete verification.");
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("otp_request");
  });

  it("OTP request forces STOP even with no other signals", () => {
    const r = check("send me the otp");
    expect(r.verdict).toBe("STOP");
  });

  it("AnyDesk install = STOP", () => {
    const r = check("Please install AnyDesk so our technician can fix your account.");
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("remote_access_install");
    expect(r.category).toBe("remote_access");
  });

  it("UPI refund + PIN = STOP", () => {
    const r = check("To receive your refund of Rs 500, enter your UPI PIN on the request.");
    expect(r.verdict).toBe("STOP");
    expect(r.evidence.map((e) => e.id)).toContain("refund_pin_trap");
    expect(r.category).toBe("refund_trap");
  });

  it("safe account transfer = STOP", () => {
    const r = check("Move your funds to a safe account for protection.");
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("safe_account_transfer");
  });
});

describe("danger offers", () => {
  it("fake job fee = danger (STOP)", () => {
    const r = check(
      "You have been selected for a work from home data entry job. Pay ₹999 registration fee to confirm your joining.",
    );
    expect(r.verdict).toBe("STOP");
    expect(r.category).toBe("job_scam");
  });

  it("prize processing fee = danger (STOP)", () => {
    const r = check("Congratulations, you have won a lottery of 10 lakh. Pay processing fee of Rs 5000 to release it.");
    expect(r.verdict).toBe("STOP");
    expect(r.category).toBe("advance_fee");
  });

  it("guaranteed returns flagged", () => {
    const r = check("Join our VIP group: guaranteed returns of 5% daily, double your money in 20 days!");
    expect(r.verdict).not.toBe("LOOKS_OK");
    expect(r.category).toBe("investment_scam");
  });

  it("family emergency with new number flagged", () => {
    const r = check("Mom this is my new number, I had an accident, please send 20000 urgently.");
    expect(r.verdict).not.toBe("LOOKS_OK");
    expect(r.evidence.map((e) => e.id)).toContain("family_emergency_money");
  });
});

describe("KYC and impersonation", () => {
  it("KYC threat flagged", () => {
    const r = check("Your bank account will be blocked. Update your KYC now.");
    expect(r.verdict).not.toBe("LOOKS_OK");
    expect(r.evidence.map((e) => e.id)).toContain("account_block_kyc");
  });

  it("phishing-looking link flagged", () => {
    expect(ids("Verify here: http://bit.ly/3abc")).toContain("suspicious_link");
  });
});

describe("low-risk and edge cases", () => {
  it("normal family message = low risk", () => {
    const r = check("Hi beta, dinner is ready. Come home by 8 and bring milk on the way. Love, Papa");
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.score).toBeLessThan(25);
    expect(r.evidence).toHaveLength(0);
  });

  it("bare UPI ID = CAUTION, not STOP", () => {
    const r = check("ramesh.kumar@okaxis");
    expect(r.verdict).toBe("CAUTION");
    expect(r.forcedStopBy).toHaveLength(0);
  });

  it("genuine bank OTP SMS that says 'do not share' is not an OTP request", () => {
    const r = check("482913 is your OTP for login. Do not share it with anyone. -SBI");
    expect(r.evidence.map((e) => e.id)).not.toContain("otp_request");
    expect(r.verdict).toBe("LOOKS_OK");
  });

  it("postal pin code is not a PIN request", () => {
    expect(ids("Please send me your address and pin code for the wedding card")).not.toContain("otp_request");
  });

  it("empty input looks OK with no evidence", () => {
    const r = check("");
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.score).toBe(0);
  });

  it("score is deterministic, every point comes from evidence, and hard-rule STOP floors at 90", () => {
    for (const s of SAMPLE_CASES) {
      const a = check(s.text);
      const b = check(s.text);
      expect(a).toEqual(b);
      const sum = a.evidence.reduce((n, e) => n + e.points, 0);
      const expectedScore = a.forcedStopBy.length > 0 ? Math.max(90, Math.min(100, sum)) : Math.min(100, sum);
      expect(a.score).toBe(expectedScore);
      for (const e of a.evidence) {
        expect(e.matchedText.length).toBeGreaterThan(0);
        for (const m of e.matchedText) {
          // Evidence is quoted from the user's own input (link reasons are appended in parentheses).
          const quoted = m.replace(/ \([^)]*\)$/, "").replace(/…$/, "");
          expect(s.text.replace(/\s+/g, " ").toLowerCase()).toContain(quoted.toLowerCase());
        }
      }
    }
  });

  it("hard-rule STOP floors score at 90 even when rule points total 60", () => {
    const r = check("send me the otp");
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("otp_request");
    expect(r.score).toBe(90);
    expect(r.evidence.reduce((n, e) => n + e.points, 0)).toBe(60);
  });

  it("never claims safety in next steps", () => {
    const r = check("See you at the movie tonight!");
    expect(r.nextSteps.join(" ")).not.toMatch(/100%\s*safe/i);
  });
});

describe("sample cases", () => {
  const expected: Record<string, string> = {
    "digital-arrest": "STOP",
    "fake-kyc": "STOP",
    "otp-request": "STOP",
    anydesk: "STOP",
    "upi-refund": "STOP",
    "job-fee": "STOP",
    "prize-fee": "STOP",
    normal: "LOOKS_OK",
  };
  for (const s of SAMPLE_CASES) {
    it(`${s.label} → ${expected[s.id]}`, () => expect(check(s.text).verdict).toBe(expected[s.id]));
  }
});

describe("entity extraction", () => {
  const text =
    "Pay ₹4,999 to winner.claim@ybl or call +91 98765 43210 before midnight. Visit https://example-offer.xyz/claim. Mail help@support-desk.com. Within 2 hours only.";
  const e = extractEntities(text);

  it("finds URL", () => expect(e.urls).toContain("https://example-offer.xyz/claim"));
  it("finds phone", () => expect(e.phones).toContain("+91 98765 43210"));
  it("finds UPI ID and does not confuse it with email", () => {
    expect(e.upiIds).toEqual(["winner.claim@ybl"]);
    expect(e.emails).toEqual(["help@support-desk.com"]);
  });
  it("finds amount", () => expect(e.amounts).toContain("₹4,999"));
  it("finds deadlines", () => {
    expect(e.deadlines.map((d) => d.toLowerCase())).toEqual(
      expect.arrayContaining(["before midnight", "within 2 hours"]),
    );
  });
  it("finds Rs amounts and 10-digit phones", () => {
    const e2 = extractEntities("Send Rs. 500 to 9123456789");
    expect(e2.amounts).toContain("Rs. 500");
    expect(e2.phones).toContain("9123456789");
  });
});

describe("Hinglish detection and negation", () => {
  it.each(["OTP batao", "OTP share karo", "PIN bhej do"])('"%s" = STOP (credential request)', (text) => {
    const r = check(text);
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("otp_request");
  });

  it("account band + turant KYC karo = account-block/KYC threat", () => {
    const r = check("Aapka account band ho jayega, turant KYC karo");
    expect(r.verdict).not.toBe("LOOKS_OK");
    expect(r.evidence.map((e) => e.id)).toContain("account_block_kyc");
  });

  it("turant paise bhejo, kisi ko mat batao = urgency + secrecy", () => {
    const r = check("Turant paise bhejo, kisi ko mat batao");
    const fired = r.evidence.map((e) => e.id);
    expect(fired).toContain("urgency_pressure");
    expect(fired).toContain("secrecy_pressure");
    expect(r.verdict).toBe("CAUTION");
  });

  it("naukri ke liye pehle fees jama karo = job upfront fee", () => {
    const r = check("Naukri ke liye pehle fees jama karo");
    expect(r.verdict).not.toBe("LOOKS_OK");
    expect(r.evidence.map((e) => e.id)).toContain("job_fee");
  });

  it("inaam mila hai, pehle processing fees bhejo = prize fee", () => {
    const r = check("Aapko inaam mila hai, pehle processing fees bhejo");
    expect(r.verdict).toBe("STOP");
    expect(r.evidence.map((e) => e.id)).toContain("upfront_fee_offer");
  });

  it("AnyDesk install karo, screen share karo = STOP (remote access)", () => {
    const r = check("AnyDesk install karo, screen share karo");
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("remote_access_install");
    expect(r.evidence.map((e) => e.id)).toContain("screen_share_request");
  });

  it.each(["OTP kisi ko mat batao", "bank kabhi OTP nahi mangta", "OTP share mat karo"])(
    'genuine Hinglish safety warning "%s" is NOT a credential request',
    (text) => {
      const r = check(text);
      expect(r.evidence.map((e) => e.id)).not.toContain("otp_request");
      expect(r.verdict).toBe("LOOKS_OK");
    },
  );

  it("normal Hinglish message scores low", () => {
    const r = check("Bhai kal milte hai, khana kha liya?");
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.score).toBe(0);
    expect(r.evidence).toHaveLength(0);
  });
});

describe("registry and routing", () => {
  it("all 7 checkers are registered including privacy", () => {
    expect(isCheckerAvailable("message")).toBe(true);
    expect(isCheckerAvailable("website")).toBe(true);
    expect(isCheckerAvailable("app")).toBe(true);
    expect(isCheckerAvailable("call")).toBe(true);
    expect(isCheckerAvailable("upi")).toBe(true);
    expect(isCheckerAvailable("screenshot")).toBe(true);
    expect(isCheckerAvailable("privacy")).toBe(true);
  });
  it("detects input kind for auto-detect routing suggestions", () => {
    expect(detectInputKind("https://foo.com/login")).toBe("website");
    expect(detectInputKind("sbi-kyc.xyz")).toBe("website");
    expect(detectInputKind("abc@oksbi")).toBe("upi");
    expect(detectInputKind("upi://pay?pa=shop@okaxis&pn=Shop&am=100")).toBe("upi");
    expect(detectInputKind("9876543210")).toBe("call");
    expect(detectInputKind("+91 98765 43210")).toBe("call");
    expect(detectInputKind("+44 20 7946 0958")).toBe("call");
    expect(detectInputKind("1800-111-2222")).toBe("call");
    expect(detectInputKind("022-26543210")).toBe("call");
    expect(detectInputKind("hello there, is this a scam?")).toBe("message");
    expect(detectInputKind("user@gmail.com")).toBe("message");
    expect(detectInputKind("127.0.0.1")).toBe("website");
    expect(detectInputKind("2026")).toBe("message");
  });
});
