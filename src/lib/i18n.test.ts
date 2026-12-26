import { describe, expect, it } from "vitest";
import { analyze } from "./engine";
import { I18N, LANGUAGE_OPTIONS, getLanguageDirection, getLanguageMeta, type Language } from "./i18n";
import { buildShareSummary } from "./summary";

function collectEmptyStrings(obj: unknown, prefix = ""): string[] {
  if (typeof obj === "string") return obj.trim().length > 0 ? [] : [`empty:${prefix}`];
  if (!obj || typeof obj !== "object") return [`invalid:${prefix}`];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectEmptyStrings(v, prefix ? `${prefix}.${k}` : k),
  );
}

function collectKeys(obj: unknown, prefix = ""): string[] {
  if (typeof obj === "string") return [prefix];
  if (!obj || typeof obj !== "object") return [];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectKeys(v, prefix ? `${prefix}.${k}` : k),
  );
}

describe("14-language Indian i18n expansion", () => {
  const expectedLangs: Language[] = [
    "en",
    "hinglish",
    "hi",
    "bn",
    "te",
    "mr",
    "ta",
    "ur",
    "gu",
    "kn",
    "ml",
    "pa",
    "or",
    "as",
  ];

  it("registers all 14 languages with native script labels", () => {
    expect(LANGUAGE_OPTIONS).toHaveLength(14);
    expect(LANGUAGE_OPTIONS.map((l) => l.id)).toEqual(expectedLangs);
    for (const opt of LANGUAGE_OPTIONS) {
      expect(opt.nativeLabel.trim().length).toBeGreaterThan(0);
    }
  });

  it("has complete non-empty dictionary keys across all 14 languages matching English", () => {
    const enKeys = collectKeys(I18N.en).sort();
    for (const lang of expectedLangs) {
      expect(collectEmptyStrings(I18N[lang])).toEqual([]);
      expect(collectKeys(I18N[lang]).sort()).toEqual(enKeys);
    }
  });

  it("sets RTL direction strictly for Urdu and LTR for all other 13 languages", () => {
    for (const lang of expectedLangs) {
      expect(getLanguageDirection(lang)).toBe(lang === "ur" ? "rtl" : "ltr");
    }
  });

  it("maps valid BCP-47 speechSynthesis language tags for all 14 languages", () => {
    expect(getLanguageMeta("bn").speechLang).toBe("bn-IN");
    expect(getLanguageMeta("te").speechLang).toBe("te-IN");
    expect(getLanguageMeta("mr").speechLang).toBe("mr-IN");
    expect(getLanguageMeta("ta").speechLang).toBe("ta-IN");
    expect(getLanguageMeta("ur").speechLang).toBe("ur-IN");
    expect(getLanguageMeta("gu").speechLang).toBe("gu-IN");
    expect(getLanguageMeta("kn").speechLang).toBe("kn-IN");
    expect(getLanguageMeta("ml").speechLang).toBe("ml-IN");
    expect(getLanguageMeta("pa").speechLang).toBe("pa-IN");
    expect(getLanguageMeta("or").speechLang).toBe("or-IN");
    expect(getLanguageMeta("as").speechLang).toBe("as-IN");
    for (const lang of expectedLangs) {
      expect(getLanguageMeta(lang).speechLang).toMatch(/^[a-z]{2}-IN$/);
    }
  });

  it("generates localised share summaries for all 14 languages without leaking sensitive input", () => {
    const secret = "Call 9876543210 and send me the OTP right now";
    const r = analyze({ kind: "message", text: secret });
    for (const lang of expectedLangs) {
      const s = buildShareSummary(r, lang);
      expect(s).toContain("Syeds Enterprises");
      expect(s).toContain("1930");
      expect(s).toContain("cybercrime.gov.in");
      expect(s).not.toContain(secret);
      expect(s).not.toContain("9876543210");
      expect(s).toContain(I18N[lang].summary.verdict);
      expect(s).toContain(I18N[lang].verdictLabel[r.verdict]);
    }
  });
});
