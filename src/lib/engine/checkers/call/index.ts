import { extractEntities } from "../../extract";
import { buildReport } from "../../report";
import type { AnalysisInput, Checker, Evidence, RiskReport, SourceStatus } from "../../types";
import { runMessageRules } from "../message/rules";

export type ClaimedAuthority =
  | ""
  | "bank"
  | "police"
  | "courier"
  | "telecom"
  | "family_emergency"
  | "other";

export interface CallCheckInput {
  phoneNumber?: string;
  transcript?: string;
  askedForOtpPinCvv?: boolean;
  askedToInstallOrShareScreen?: boolean;
  threatenedArrestOrLegal?: boolean;
  toldToStayOnCallOrSecret?: boolean;
  askedSafeAccountOrFee?: boolean;
  claimedAuthority?: ClaimedAuthority;
}

export interface PhoneFormatInfo {
  normalized: string;
  kind:
    | "indian_mobile"
    | "indian_telemarketing_140"
    | "indian_service_160"
    | "indian_toll_free"
    | "indian_landline"
    | "short_code"
    | "international"
    | "unknown";
  label: string;
  note: string;
}

const CALL_SAFETY_STEPS = [
  "Cut the call immediately.",
  "Call the bank or organisation yourself using the official number from their app, website or card.",
  "Block the number and report it on Sanchar Saathi (Chakshu) at sancharsaathi.gov.in.",
  "If money moved, call the National Cyber Crime Helpline 1930 immediately.",
];

export function analyzePhoneFormat(raw: string): PhoneFormatInfo | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[\s().-]/g, "");
  const digits = cleaned.replace(/^\+/, "");

  if (!/^\+?\d+$/.test(cleaned)) {
    return {
      normalized: trimmed,
      kind: "unknown",
      label: "Unrecognised number format",
      note: "This does not match standard phone number patterns. Format analysis is context only — we do not access Truecaller or any private caller database.",
    };
  }

  if (/^\d{3,6}$/.test(cleaned)) {
    return {
      normalized: cleaned,
      kind: "short_code",
      label: "Short code (3–6 digits)",
      note: "Short codes are commonly used for emergency helplines (like 1930) or automated alerts. Format analysis is context only — we do not access Truecaller or any private caller database.",
    };
  }

  if (/^(?:\+?91|0)?140\d{7}$/.test(cleaned)) {
    return {
      normalized: cleaned,
      kind: "indian_telemarketing_140",
      label: "Indian 140-series telemarketing number",
      note: "TRAI assigns 140-series numbers to promotional/telemarketing callers. Format analysis is context only — we do not access Truecaller or any private caller database.",
    };
  }

  if (/^(?:\+?91|0)?160\d{7}$/.test(cleaned)) {
    return {
      normalized: cleaned,
      kind: "indian_service_160",
      label: "Indian 160-series service number",
      note: "TRAI reserves 160-series numbers for transactional/service calls from regulated entities, though caller ID can still be spoofed. Format analysis is context only — we do not access Truecaller or any private caller database.",
    };
  }

  if (/^(?:\+?91|0)?18(?:00|60)\d{6,8}$/.test(cleaned)) {
    return {
      normalized: cleaned,
      kind: "indian_toll_free",
      label: "Indian toll-free / helpline format (1800/1860)",
      note: "Matches India's toll-free/service pattern. Never trust a number from a caller or SMS alone — verify on the official website. We do not access Truecaller or any private caller database.",
    };
  }

  if (/^(?:\+?91|0)?[6-9]\d{9}$/.test(cleaned)) {
    return {
      normalized: cleaned,
      kind: "indian_mobile",
      label: "Indian mobile number (10 digits)",
      note: "Matches a standard Indian mobile number. Note that banks and police rarely use random personal mobile numbers for official action. We do not access Truecaller or any private caller database.",
    };
  }

  if (/^0[1-9]\d{8,9}$/.test(cleaned)) {
    return {
      normalized: cleaned,
      kind: "indian_landline",
      label: "Indian landline format (STD code + number)",
      note: "Matches an Indian STD landline pattern. Caller ID can be spoofed, so verify independently. We do not access Truecaller or any private caller database.",
    };
  }

  if ((cleaned.startsWith("+") && !cleaned.startsWith("+91") && digits.length >= 7 && digits.length <= 15) ||
      (cleaned.startsWith("00") && digits.length >= 9 && digits.length <= 17)) {
    return {
      normalized: cleaned,
      kind: "international",
      label: "International number format",
      note: "Matches an international calling code. Be extra cautious if an international number claims to be an Indian bank, courier or police office. We do not access Truecaller or any private caller database.",
    };
  }

  return {
    normalized: cleaned,
    kind: "unknown",
    label: "Unrecognised number format",
    note: "Does not match standard Indian mobile, landline, short-code or international formats. We do not access Truecaller or any private caller database.",
  };
}

const AUTHORITY_LABEL: Record<Exclude<ClaimedAuthority, "">, string> = {
  bank: "Bank / UPI support",
  police: "Police / CBI / ED / Court",
  courier: "Courier / Customs",
  telecom: "Telecom / TRAI",
  family_emergency: "Family emergency",
  other: "Other organisation",
};

export function analyzeCall(input: CallCheckInput): RiskReport {
  const checkedAt = new Date().toISOString();
  const phoneNumber = (input.phoneNumber ?? "").trim().slice(0, 64);
  const transcript = (input.transcript ?? "").slice(0, 20_000).normalize("NFKC").trim();
  const evidence: Evidence[] = [];
  const source = "Call questionnaire";

  // Number format context (never scores risk points or claims Truecaller access)
  const phoneInfo = analyzePhoneFormat(phoneNumber);
  if (phoneInfo) {
    evidence.push({
      id: "call_phone_format",
      title: `Caller number format: ${phoneInfo.label} (context only)`,
      explanation: phoneInfo.note,
      points: 0,
      matchedText: [phoneInfo.normalized],
      source: "Number format check",
      checkedAt,
    });
  }

  // Hard STOP guided rules
  if (input.askedForOtpPinCvv) {
    evidence.push({
      id: "call_otp_request",
      title: "Caller asked for OTP, PIN or CVV",
      explanation:
        "No real bank, UPI app, courier or government office ever asks for an OTP, PIN or CVV over a call. Sharing it lets them steal your money.",
      points: 60,
      matchedText: ["Yes — asked for OTP / PIN / CVV"],
      category: "otp_fraud",
      forcesStop: true,
      source,
      checkedAt,
    });
  }

  if (input.askedToInstallOrShareScreen) {
    evidence.push({
      id: "call_remote_access",
      title: "Caller asked to install an app or share your screen",
      explanation:
        "Remote-access apps (like AnyDesk or TeamViewer) and screen sharing let scammers watch your OTPs and control your banking apps.",
      points: 60,
      matchedText: ["Yes — asked to install app / share screen"],
      category: "remote_access",
      forcesStop: true,
      source,
      checkedAt,
    });
  }

  if (input.threatenedArrestOrLegal) {
    evidence.push({
      id: "call_digital_arrest",
      title: "Caller threatened arrest, account closure or legal action",
      explanation:
        "'Digital arrest' does not exist in Indian law. Police, CBI, ED, customs and courts never arrest or clear cases over a phone or video call.",
      points: 60,
      matchedText: ["Yes — threatened arrest / legal action / closure"],
      category: "digital_arrest",
      forcesStop: true,
      source,
      checkedAt,
    });
  }

  if (input.askedSafeAccountOrFee) {
    evidence.push({
      id: "call_safe_account",
      title: "Caller asked to transfer money to a 'safe account' or pay a fee",
      explanation:
        "No bank, RBI or police officer will ever ask you to move money to a 'safe' or 'verification' account, or pay a fee to clear a case or receive a refund.",
      points: 60,
      matchedText: ["Yes — safe account transfer / fee requested"],
      category: "safe_account",
      forcesStop: true,
      source,
      checkedAt,
    });
  }

  // Soft guided signals
  if (input.toldToStayOnCallOrSecret) {
    evidence.push({
      id: "call_secrecy_pressure",
      title: "Caller told you to stay on the call or tell no one",
      explanation:
        "Isolating you from family and friends is a classic tactic to keep you panicked and prevent anyone from warning you.",
      points: 30,
      matchedText: ["Yes — stay on call / keep secret"],
      category: "digital_arrest",
      source,
      checkedAt,
    });
  }

  if (input.claimedAuthority) {
    evidence.push({
      id: "call_claimed_authority",
      title: `Caller claimed to be: ${AUTHORITY_LABEL[input.claimedAuthority]}`,
      explanation:
        "Scammers impersonate banks, police, couriers, telecom providers or relatives to win quick trust. Always verify on an official number yourself.",
      points: 15,
      matchedText: [AUTHORITY_LABEL[input.claimedAuthority]],
      category:
        input.claimedAuthority === "family_emergency"
          ? "family_emergency"
          : input.claimedAuthority === "police"
            ? "digital_arrest"
            : "impersonation",
      source,
      checkedAt,
    });
  }

  // Run what the caller said through the shared message engine
  const transcriptEntities = extractEntities(transcript);
  if (transcript) {
    const msgEvidence = runMessageRules(transcript, transcriptEntities).map((e) => ({
      ...e,
      source: "Message engine (call notes)",
      checkedAt,
    }));
    evidence.push(...msgEvidence);
  }

  const entities = {
    ...transcriptEntities,
    phones: phoneNumber
      ? [...new Set([phoneNumber, ...transcriptEntities.phones])]
      : transcriptEntities.phones,
  };

  const sources: SourceStatus[] = [
    {
      name: "Caller number format check",
      status: phoneInfo ? "checked" : "not_checked",
      checkedAt: phoneInfo ? checkedAt : undefined,
      detail: phoneInfo ? phoneInfo.label : "No caller number entered",
    },
    {
      name: "Call questionnaire hard rules",
      status: "checked",
      checkedAt,
      detail: "Checked OTP/PIN, remote access, digital arrest and safe-account rules",
    },
    {
      name: "Message scam engine (call notes)",
      status: transcript ? "checked" : "not_checked",
      checkedAt: transcript ? checkedAt : undefined,
      detail: transcript ? "Scanned what the caller said for English/Hinglish scam patterns" : "No call summary entered",
    },
    {
      name: "Private caller databases (e.g. Truecaller)",
      status: "not_checked",
      detail: "Not accessed — format analysis is context only",
    },
  ];

  const report = buildReport("call", evidence, entities, { sources });

  const nextSteps =
    report.verdict === "LOOKS_OK"
      ? [
          ...report.nextSteps,
          "If the caller later asks for money, OTPs or app installs, cut the call and check again.",
        ]
      : [
          ...CALL_SAFETY_STEPS,
          ...report.nextSteps.filter(
            (s) =>
              !/1930/.test(s) &&
              !/sanchar saathi/i.test(s) &&
              !/disconnect the call/i.test(s) &&
              !/cut the call/i.test(s),
          ),
        ];

  return { ...report, nextSteps };
}

export const callChecker: Checker = {
  kind: "call",
  label: "Call",
  analyze(input: AnalysisInput): RiskReport {
    const raw = input.text.trim();
    if (raw.startsWith("{")) {
      try {
        return analyzeCall(JSON.parse(raw) as CallCheckInput);
      } catch {
        // Fall through
      }
    }
    const looksLikePhone = /^\+?[\d\s().-]{3,20}$/.test(raw) && (raw.match(/\d/g)?.length ?? 0) >= 3;
    return analyzeCall(looksLikePhone ? { phoneNumber: raw } : { transcript: raw });
  },
};
