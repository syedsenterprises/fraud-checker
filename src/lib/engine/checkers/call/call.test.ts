import { describe, expect, it } from "vitest";
import { analyze, analyzeCall, analyzePhoneFormat } from "../../index";

describe("call checker hard rules", () => {
  it("OTP/PIN request forces STOP regardless of score", () => {
    const r = analyzeCall({ askedForOtpPinCvv: true });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("call_otp_request");
  });

  it("remote-access/screen-share request forces STOP regardless of score", () => {
    const r = analyzeCall({ askedToInstallOrShareScreen: true });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("call_remote_access");
  });

  it("digital-arrest/legal threat forces STOP regardless of score", () => {
    const r = analyzeCall({ threatenedArrestOrLegal: true });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("call_digital_arrest");
  });

  it("safe-account transfer forces STOP regardless of score", () => {
    const r = analyzeCall({ askedSafeAccountOrFee: true });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("call_safe_account");
  });

  it("includes required safety next steps on STOP/CAUTION", () => {
    const r = analyzeCall({ askedForOtpPinCvv: true });
    const stepsText = r.nextSteps.join(" ");
    expect(stepsText).toMatch(/cut the call/i);
    expect(stepsText).toMatch(/official number/i);
    expect(stepsText).toMatch(/sanchar saathi.*chakshu/i);
    expect(stepsText).toContain("1930");
  });
});

describe("call checker transcript & genuine calls", () => {
  it("runs caller transcript through the message engine", () => {
    const r = analyzeCall({
      phoneNumber: "+91 98765 43210",
      transcript: "Sir AnyDesk install karo aur screen share karo",
    });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("remote_access_install");
  });

  it("genuine call script scores low (LOOKS_OK)", () => {
    const r = analyze({
      kind: "call",
      text: JSON.stringify({
        phoneNumber: "022-26543210",
        transcript: "Hello, this is Anjali from Smile Clinic confirming your dental appointment tomorrow at 4 PM.",
      }),
    });
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.score).toBe(0);
  });
});

describe("phone number format analysis (context only)", () => {
  it("classifies Indian mobile, 140, 160, toll-free, landline, short code, and international without claiming Truecaller", () => {
    expect(analyzePhoneFormat("+91 98765 43210")?.kind).toBe("indian_mobile");
    expect(analyzePhoneFormat("1408912345")?.kind).toBe("indian_telemarketing_140");
    expect(analyzePhoneFormat("1600123456")?.kind).toBe("indian_service_160");
    expect(analyzePhoneFormat("1800-111-2222")?.kind).toBe("indian_toll_free");
    expect(analyzePhoneFormat("022-26543210")?.kind).toBe("indian_landline");
    expect(analyzePhoneFormat("1930")?.kind).toBe("short_code");
    expect(analyzePhoneFormat("+44 20 7946 0958")?.kind).toBe("international");

    const info = analyzePhoneFormat("+91 98765 43210");
    expect(info?.note).toMatch(/do not access truecaller/i);
  });
});
