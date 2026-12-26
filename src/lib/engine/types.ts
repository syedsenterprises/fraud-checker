/**
 * LOCKED SHARED TYPES — Fraud Checker by Syeds Enterprises.
 * Every checker (message now; website, app, call, UPI, screenshot, privacy later)
 * consumes AnalysisInput and returns RiskReport. Change only with a version bump.
 */

export const ENGINE_VERSION = "1.0.0";

export type CheckerKind =
  | "message"
  | "website"
  | "app"
  | "call"
  | "upi"
  | "screenshot"
  | "privacy";

export type Verdict = "STOP" | "CAUTION" | "LOOKS_OK";

export type Confidence = "low" | "medium" | "high";

export type ScamCategory =
  | "digital_arrest"
  | "otp_fraud"
  | "remote_access"
  | "safe_account"
  | "refund_trap"
  | "kyc_fraud"
  | "advance_fee"
  | "job_scam"
  | "investment_scam"
  | "family_emergency"
  | "impersonation"
  | "malicious_link"
  | "upi_payment"
  | "none";

export interface AnalysisInput {
  kind: CheckerKind;
  /** Raw user-supplied content. Never sent anywhere in Milestone 1. */
  text: string;
}

export interface Evidence {
  /** Stable rule id, e.g. "otp_request". */
  id: string;
  title: string;
  explanation: string;
  /** Points this rule contributed to the score. */
  points: number;
  /** Exact snippets from the user's own input or observed fact that triggered the rule. */
  matchedText: string[];
  category?: ScamCategory;
  /** If true, verdict is STOP regardless of total score. */
  forcesStop?: boolean;
  /** External or internal source that produced this evidence (e.g. "RDAP", "TLS certificate"). */
  source?: string;
  /** ISO-8601 timestamp when that source was checked. */
  checkedAt?: string;
}

export type WebsiteFetchErrorCode =
  | "INVALID_URL"
  | "DNS_FAILURE"
  | "TIMEOUT"
  | "BLOCKED_ADDRESS"
  | "UNREACHABLE"
  | "TOO_MANY_REDIRECTS"
  | "UNSUPPORTED_CONTENT"
  | "RESPONSE_TOO_LARGE";

export interface SiteFacts {
  submittedUrl: string;
  finalUrl: string | null;
  httpStatus: number | null;
  pageTitle: string | null;
  redirectChain: string[];
  resolvedIps: string[];
  domain: string;
  domainAgeDays: number | null;
  registeredAt: string | null;
  registrar: string | null;
  tlsIssuer: string | null;
  tlsValidTo: string | null;
  tlsDaysRemaining: number | null;
  dnsRecords: {
    a: string[];
    aaaa: string[];
    mx: string[];
    ns: string[];
    hasSpf: boolean;
    hasDmarc: boolean;
  } | null;
  formCount: number;
  crossOriginFormActions: string[];
  apkOrExeLinks: string[];
  fetchError?: {
    code: WebsiteFetchErrorCode;
    message: string;
  };
}

export interface SourceStatus {
  name: string;
  status: "checked" | "not_checked" | "failed";
  checkedAt?: string;
  detail?: string;
}

export interface ExtractedEntities {
  urls: string[];
  phones: string[];
  upiIds: string[];
  emails: string[];
  amounts: string[];
  deadlines: string[];
}

export interface RiskReport {
  checker: CheckerKind;
  verdict: Verdict;
  /** 0-100, sum of evidence points capped at 100. */
  score: number;
  confidence: Confidence;
  category: ScamCategory;
  categoryLabel: string;
  evidence: Evidence[];
  /** Rule ids that forced a STOP verdict. */
  forcedStopBy: string[];
  scammerGoal: string;
  nextSteps: string[];
  entities: ExtractedEntities;
  engineVersion: string;
  siteFacts?: SiteFacts;
  sources?: SourceStatus[];
}

/** Every checker implements this and registers itself in the registry. */
export interface Checker {
  kind: CheckerKind;
  label: string;
  analyze(input: AnalysisInput): RiskReport;
}
