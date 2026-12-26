import { describe, expect, it } from "vitest";
import { analyze, analyzeApp, parseStoreLink } from "../../index";

describe("app checker", () => {
  it("fake store lookalike domain = STOP", () => {
    const r = analyzeApp({ storeUrl: "https://play-google-apk.xyz/store/apps/details?id=com.sbi.kyc" });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("app_fake_store_domain");
  });

  it("unofficial APK mirror or direct .apk link = STOP", () => {
    const r = analyzeApp({ storeUrl: "https://example.com/downloads/rto-challan.apk" });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("app_unofficial_apk_link");
  });

  it("genuine Play Store link parsing extracts package ID and does not false-positive", () => {
    const parsed = parseStoreLink("https://play.google.com/store/apps/details?id=com.sbi.lotusintouch&hl=en_IN");
    expect(parsed?.store).toBe("play_store");
    expect(parsed?.packageId).toBe("com.sbi.lotusintouch");

    const r = analyzeApp({
      storeUrl: "https://play.google.com/store/apps/details?id=com.sbi.lotusintouch",
      appName: "YONO SBI",
      developerName: "State Bank of India",
    });
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.score).toBe(0);
    expect(r.sources?.find((s) => s.name === "APK binary scanning")?.status).toBe("not_checked");
  });

  it("genuine Apple App Store link parsing extracts app ID and slug", () => {
    const parsed = parseStoreLink("https://apps.apple.com/in/app/phonepe-upi-payment/id1170055821");
    expect(parsed?.store).toBe("app_store");
    expect(parsed?.packageId).toBe("id1170055821");
    expect(parsed?.appSlug).toBe("phonepe upi payment");
  });

  it("dangerous permission combos are flagged strongly", () => {
    const smsAcc = analyzeApp({ permissions: ["sms", "accessibility"] });
    expect(smsAcc.verdict).toBe("STOP");
    expect(smsAcc.evidence.map((e) => e.id)).toContain("perm_sms_accessibility_combo");

    const ovAcc = analyzeApp({ permissions: ["screen_overlay", "accessibility"] });
    expect(ovAcc.verdict).toBe("STOP");
    expect(ovAcc.evidence.map((e) => e.id)).toContain("perm_overlay_accessibility_combo");

    const admin = analyzeApp({ permissions: ["device_admin"] });
    expect(admin.verdict).toBe("CAUTION");
    expect(admin.evidence.map((e) => e.id)).toContain("perm_device_admin");

    const unknown = analyzeApp({ permissions: ["install_unknown_apps"] });
    expect(unknown.verdict).toBe("CAUTION");
    expect(unknown.evidence.map((e) => e.id)).toContain("perm_install_unknown_apps");
  });

  it("APK sent by stranger or bank officer = STOP", () => {
    const r = analyzeApp({ apkFromStranger: true });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("apk_from_stranger");
  });

  it("flags brand impersonation, remote-access apps, and predatory loan apps", () => {
    const imp = analyzeApp({
      appName: "HDFC KYC Update",
      developerName: "Fast Help Apps",
    });
    expect(imp.verdict).not.toBe("LOOKS_OK");
    expect(imp.evidence.map((e) => e.id)).toContain("app_brand_impersonation");

    const remote = analyzeApp({ appName: "AnyDesk Remote Desktop" });
    expect(remote.verdict).toBe("CAUTION");
    expect(remote.evidence.map((e) => e.id)).toContain("app_remote_access");

    const loan = analyzeApp({
      appName: "Instant Cash Loan",
      permissions: ["contacts", "sms"],
    });
    expect(loan.verdict).toBe("STOP");
    expect(loan.evidence.map((e) => e.id)).toContain("app_predatory_loan_flags");
  });

  it("benign app with common permissions stays LOOKS_OK and works via registry", () => {
    const r = analyze({
      kind: "app",
      text: JSON.stringify({ appName: "Bob's Notes", developerName: "Bob Studio", permissions: ["camera"] }),
    });
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.score).toBe(0);
  });
});
