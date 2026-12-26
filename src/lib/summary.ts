import type { RiskReport, Verdict } from "./engine";
import { I18N, type Language } from "./i18n";

export const BRAND = "Fraud Checker by Syeds Enterprises";

export const VERDICT_LABEL: Record<Verdict, string> = {
  STOP: "STOP",
  CAUTION: "CAUTION",
  LOOKS_OK: "LOOKS OK",
};

/** Shareable summary in the chosen language. Deliberately excludes the user's input and matched snippets. */
export function buildShareSummary(r: RiskReport, language: Language = "en"): string {
  const t = I18N[language];
  const riskFlags = r.evidence.filter((e) => e.points > 0 || e.forcesStop);
  const flags = riskFlags.length
    ? riskFlags.map((e) => `• ${e.title}`).join("\n")
    : `• ${t.summary.noMatch}`;
  const steps = r.nextSteps.slice(0, 3).map((s) => `• ${s}`).join("\n");
  const scoreNote =
    r.forcedStopBy.length > 0
      ? `${r.score}/100, ${t.summary.hardRuleNote}, ${r.confidence}`
      : `${r.score}/100, ${r.confidence}`;
  return [
    BRAND,
    `${t.summary.verdict}: ${t.verdictLabel[r.verdict]} (${scoreNote})`,
    `${t.summary.type}: ${r.categoryLabel}`,
    "",
    `${t.summary.warningSigns}:`,
    flags,
    "",
    `${t.summary.whatToDo}:`,
    steps,
    "",
    t.summary.reportLine,
    t.summary.withheldNote[r.checker],
  ].join("\n");
}
