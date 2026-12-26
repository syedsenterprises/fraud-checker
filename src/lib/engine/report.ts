import { CATEGORIES } from "./categories";
import {
  ENGINE_VERSION,
  type CheckerKind,
  type Confidence,
  type Evidence,
  type ExtractedEntities,
  type RiskReport,
  type ScamCategory,
  type SiteFacts,
  type SourceStatus,
  type Verdict,
} from "./types";

export const STOP_THRESHOLD = 60;
export const HARD_STOP_FLOOR = 90;
// Lower index = more specific explanation of what is happening to the user.
const FORCED_PRIORITY: ScamCategory[] = [
  "digital_arrest",
  "safe_account",
  "remote_access",
  "refund_trap",
  "otp_fraud",
];
export const CAUTION_THRESHOLD = 25;

export const REPORTING_STEPS = [
  "Lost money? Call the National Cyber Crime Helpline 1930 immediately (the first hours matter).",
  "Report the fraud at cybercrime.gov.in.",
  "Report the sender's number on Sanchar Saathi (Chakshu) and block it.",
];

/** Shared scoring used by every checker: deterministic, explainable, no randomness. */
export function buildReport(
  checker: CheckerKind,
  evidence: Evidence[],
  entities: ExtractedEntities,
  extras?: { siteFacts?: SiteFacts; sources?: SourceStatus[] },
): RiskReport {
  const sorted = [...evidence].sort((a, b) => b.points - a.points);
  const riskEvidence = sorted.filter((e) => e.points > 0 || e.forcesStop);
  const rawScore = Math.min(100, sorted.reduce((sum, e) => sum + e.points, 0));
  const forcedStopBy = sorted.filter((e) => e.forcesStop).map((e) => e.id);
  const score = forcedStopBy.length > 0 ? Math.max(HARD_STOP_FLOOR, rawScore) : rawScore;

  const verdict: Verdict =
    forcedStopBy.length > 0 || score >= STOP_THRESHOLD
      ? "STOP"
      : score >= CAUTION_THRESHOLD
        ? "CAUTION"
        : "LOOKS_OK";

  // Lead category: most specific forced-stop rule first, then highest-scoring categorised risk rule.
  const rank = (e: Evidence) => FORCED_PRIORITY.indexOf(e.category ?? "none");
  const forced = riskEvidence.filter((e) => e.forcesStop && e.category);
  const lead =
    (forced.length ? forced.reduce((a, b) => (rank(b) < rank(a) ? b : a)) : undefined) ??
    riskEvidence.find((e) => e.category && e.category !== "impersonation") ??
    riskEvidence.find((e) => e.category);
  const category: ScamCategory = verdict === "LOOKS_OK" && !lead ? "none" : (lead?.category ?? "none");

  const confidence: Confidence =
    forcedStopBy.length > 0 || riskEvidence.length >= 3
      ? "high"
      : riskEvidence.length === 2 || score >= CAUTION_THRESHOLD
        ? "medium"
        : "low";

  const info = CATEGORIES[category];
  const nextSteps =
    verdict === "LOOKS_OK"
      ? [...CATEGORIES.none.steps]
      : [
          ...info.steps,
          ...(verdict === "STOP" ? ["Do not reply, click, call back or pay."] : []),
          ...REPORTING_STEPS,
        ];

  return {
    checker,
    verdict,
    score,
    confidence,
    category,
    categoryLabel: info.label,
    evidence: sorted,
    forcedStopBy,
    scammerGoal: verdict === "LOOKS_OK" ? CATEGORIES.none.scammerGoal : info.scammerGoal,
    nextSteps,
    entities,
    engineVersion: ENGINE_VERSION,
    ...(extras?.siteFacts ? { siteFacts: extras.siteFacts } : {}),
    ...(extras?.sources ? { sources: extras.sources } : {}),
  };
}
