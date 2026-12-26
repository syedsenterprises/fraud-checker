import { extractEntities } from "../../extract";
import { buildReport } from "../../report";
import type { AnalysisInput, Checker, Evidence, RiskReport, SourceStatus } from "../../types";
import { analyzePhoneFormat } from "../call";
import { isValidEmailFormat } from "./hibp";

export { isValidEmailFormat, type HibpBreach, type HibpResult } from "./hibp";

export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "sharklasers.com",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "10minutemail.com",
  "10minutemail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "throwawaymail.com",
  "getnada.com",
  "trashmail.com",
  "dispostable.com",
  "maildrop.cc",
  "fakeinbox.com",
  "mintemail.com",
  "mohmal.com",
  "tempail.com",
  "burnermail.io",
  "emailondeck.com",
  "mailnesia.com",
]);

export function checkEmailDomain(rawEmail: string): {
  valid: boolean;
  domain: string;
  isDisposable: boolean;
} {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmailFormat(email)) {
    return { valid: false, domain: "", isDisposable: false };
  }
  const domain = email.split("@")[1] ?? "";
  const isDisposable =
    DISPOSABLE_EMAIL_DOMAINS.has(domain) ||
    Array.from(DISPOSABLE_EMAIL_DOMAINS).some((d) => domain.endsWith(`.${d}`));
  return { valid: true, domain, isDisposable };
}

export const EMAIL_SAFETY_GUIDANCE = [
  "Change any password reused across your email, banking or shopping accounts.",
  "Turn on two-step verification (2FA) using an authenticator app rather than SMS where available.",
  "Check your account recovery email, recovery phone number and active login sessions.",
];

// ---------- Password strength + k-anonymity ----------
const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty",
  "qwerty123",
  "abc123",
  "111111",
  "000000",
  "letmein",
  "welcome",
  "welcome123",
  "admin",
  "admin123",
  "india123",
  "iloveyou",
  "monkey",
  "dragon",
  "sunshine",
  "master",
  "pass@123",
  "p@ssword",
]);

export interface PasswordStrengthResult {
  label: "weak" | "fair" | "strong" | "very_strong";
  score: 0 | 1 | 2 | 3 | 4;
  reasons: string[];
  suggestions: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const reasons: string[] = [];
  const suggestions: string[] = [];

  if (!password) {
    return { label: "weak", score: 0, reasons: ["Password is empty."], suggestions: ["Enter a password to evaluate locally."] };
  }

  const lower = password.toLowerCase();
  const isCommon = COMMON_PASSWORDS.has(lower);
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const varietyCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  const hasRepeat = /(.)\1{3,}/.test(password);

  if (isCommon) {
    reasons.push("Appears on a list of very common passwords.");
    suggestions.push("Choose a unique phrase of 4+ random words instead of a common password.");
    return { label: "weak", score: 0, reasons, suggestions };
  }

  let pts = 0;
  if (password.length >= 16) {
    pts += 2;
    reasons.push("Great length (16+ characters).");
  } else if (password.length >= 12) {
    pts += 2;
    reasons.push("Good length (12+ characters).");
  } else if (password.length >= 8) {
    pts += 1;
    reasons.push("Acceptable minimum length (8–11 characters).");
    suggestions.push("Aim for 12+ characters or a memorable passphrase.");
  } else {
    reasons.push("Too short (under 8 characters).");
    suggestions.push("Use at least 12 characters.");
  }

  if (varietyCount >= 4) {
    pts += 2;
    reasons.push("Mixes lowercase, uppercase, numbers and symbols.");
  } else if (varietyCount >= 3) {
    pts += 1;
    reasons.push("Uses 3 character types.");
    suggestions.push("Adding a symbol or uppercase letter strengthens it further.");
  } else {
    reasons.push("Limited character variety.");
    suggestions.push("Mix uppercase, lowercase, digits and symbols (or lengthen the passphrase).");
  }

  if (hasRepeat) {
    pts = Math.max(0, pts - 1);
    reasons.push("Contains 4 or more repeated characters in a row.");
    suggestions.push("Avoid repeating the same character consecutively.");
  }

  const capped = password.length < 8 ? Math.min(1, pts) : pts;
  const score = Math.min(4, Math.max(0, capped)) as 0 | 1 | 2 | 3 | 4;
  const label: PasswordStrengthResult["label"] =
    score >= 4 ? "very_strong" : score === 3 ? "strong" : score === 2 ? "fair" : "weak";

  return { label, score, reasons, suggestions };
}

export async function sha1HexUpper(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export type PasswordPwnedResult =
  | {
      ok: true;
      prefix: string;
      count: number;
      source: SourceStatus;
    }
  | {
      ok: false;
      prefix: string;
      message: string;
      source: SourceStatus;
    };

/**
 * k-anonymity check against Have I Been Pwned Pwned Passwords range API.
 * ONLY the first 5 characters of the SHA-1 hash are sent.
 * The full password and full hash never leave the device.
 */
export async function checkPasswordKAnonymity(
  password: string,
  fetchFn: typeof fetch = fetch,
): Promise<PasswordPwnedResult> {
  const checkedAt = new Date().toISOString();
  const fullHash = await sha1HexUpper(password);
  const prefix = fullHash.slice(0, 5);
  const suffix = fullHash.slice(5);

  try {
    const res = await fetchFn(`https://api.pwnedpasswords.com/range/${prefix}`, {
      method: "GET",
      headers: { "Add-Padding": "true" },
    });

    if (!res.ok) {
      return {
        ok: false,
        prefix,
        message: `Pwned Passwords lookup failed (HTTP ${res.status}). Do not treat this as clean.`,
        source: {
          name: "Pwned Passwords (k-anonymity)",
          status: "failed",
          checkedAt,
          detail: `HTTP ${res.status} (only prefix ${prefix} sent)`,
        },
      };
    }

    const body = await res.text();
    let count = 0;
    for (const line of body.split(/\r?\n/)) {
      const [hashSuffix, rawCount] = line.trim().split(":");
      if (hashSuffix?.toUpperCase() === suffix) {
        const parsed = Number.parseInt(rawCount ?? "0", 10);
        if (Number.isFinite(parsed) && parsed > 0) count = parsed;
        break;
      }
    }

    return {
      ok: true,
      prefix,
      count,
      source: {
        name: "Pwned Passwords (k-anonymity)",
        status: "checked",
        checkedAt,
        detail: `Prefix ${prefix} checked locally (${count > 0 ? `${count} breach hit(s)` : "no match found"})`,
      },
    };
  } catch {
    return {
      ok: false,
      prefix,
      message: "Could not reach Pwned Passwords API. Do not treat this as clean.",
      source: {
        name: "Pwned Passwords (k-anonymity)",
        status: "failed",
        checkedAt,
        detail: `Network error (only prefix ${prefix} attempted)`,
      },
    };
  }
}

// ---------- Phone exposure guidance ----------
export const PHONE_GUIDANCE_CARDS = [
  {
    id: "chakshu",
    title: "Report spam & fraud on Sanchar Saathi (Chakshu)",
    body: "Use the official Department of Telecommunications portal to report suspected fraud calls/SMS and check mobile connections issued in your name.",
    url: "https://sancharsaathi.gov.in",
    linkLabel: "sancharsaathi.gov.in",
  },
  {
    id: "dnd",
    title: "Register DND via TRAI",
    body: "Reduce unsolicited telemarketing by enabling Do Not Disturb (SMS 'START 0' to 1909 or use the TRAI DND app).",
    url: "https://www.trai.gov.in",
    linkLabel: "trai.gov.in",
  },
  {
    id: "sim_swap",
    title: "Warning signs of a SIM swap attack",
    body: "Sudden loss of mobile signal for hours, unexpected 'SIM upgrade' calls, or OTPs/alerts you did not request. Contact your telecom operator immediately from another phone.",
  },
  {
    id: "misused",
    title: "If your number is being misused",
    body: "Check active SIMs under your name on Sanchar Saathi (TAFCOP), report impersonation/fraud on cybercrime.gov.in, and call 1930 if money moved.",
  },
];

// ---------- Government ID safety (NO ID number input anywhere) ----------
export type GovIdType = "aadhaar" | "pan" | "passport" | "voter_id" | "driving_licence";

export interface GovIdGuide {
  id: GovIdType;
  label: string;
  disclaimer: string;
  steps: string[];
  officialUrl: string;
  officialLabel: string;
}

const NO_PUBLIC_LEAK_LIST_DISCLAIMER =
  "No public tool can list everywhere an ID has leaked. Use only the official government checks below — never enter your full ID number on third-party sites.";

export const GOV_ID_GUIDES: GovIdGuide[] = [
  {
    id: "aadhaar",
    label: "Aadhaar",
    disclaimer: NO_PUBLIC_LEAK_LIST_DISCLAIMER,
    steps: [
      "Check your Aadhaar authentication history regularly on the official myAadhaar / UIDAI portal.",
      "Always share a Masked Aadhaar (hiding the first 8 digits) instead of the full copy.",
      "Lock your biometrics on the UIDAI portal or mAadhaar app when you do not need biometric verification.",
      "Never share an Aadhaar OTP with anyone on a call, WhatsApp or unknown link.",
    ],
    officialUrl: "https://myaadhaar.uidai.gov.in",
    officialLabel: "myaadhaar.uidai.gov.in",
  },
  {
    id: "pan",
    label: "PAN",
    disclaimer: NO_PUBLIC_LEAK_LIST_DISCLAIMER,
    steps: [
      "Log in to the official Income Tax e-filing portal to review account activity, AIS and Form 26AS.",
      "Check your credit report (CIBIL, Experian, Equifax or CRIF) for unknown loans or credit cards opened in your name.",
      "If you spot suspicious loans or returns, report misuse to the Income Tax grievance portal, the lender, and cybercrime.gov.in.",
    ],
    officialUrl: "https://www.incometax.gov.in",
    officialLabel: "incometax.gov.in",
  },
  {
    id: "passport",
    label: "Passport",
    disclaimer: NO_PUBLIC_LEAK_LIST_DISCLAIMER,
    steps: [
      "If lost, stolen or misused, file a police FIR immediately (or contact the nearest Indian Embassy/Consulate if abroad).",
      "Report the loss and apply for a re-issue only through the official Passport Seva portal.",
      "Avoid uploading clear passport photos on social media or sending them to unverified job/travel agents.",
    ],
    officialUrl: "https://www.passportindia.gov.in",
    officialLabel: "passportindia.gov.in",
  },
  {
    id: "voter_id",
    label: "Voter ID (EPIC)",
    disclaimer: NO_PUBLIC_LEAK_LIST_DISCLAIMER,
    steps: [
      "Verify your electoral roll entry and profile details only on the official Election Commission Voters' Service Portal.",
      "If your card is lost or misused, report it to your local Electoral Registration Officer (ERO) / District Election Office.",
      "Never share copies of your Voter ID with unknown loan, prize or KYC callers.",
    ],
    officialUrl: "https://voters.eci.gov.in",
    officialLabel: "voters.eci.gov.in",
  },
  {
    id: "driving_licence",
    label: "Driving Licence",
    disclaimer: NO_PUBLIC_LEAK_LIST_DISCLAIMER,
    steps: [
      "If lost or stolen, lodge a police report / e-FIR for lost documents right away.",
      "Check licence status and request a duplicate only through the official Parivahan Sewa portal or your RTO.",
      "Share only via DigiLocker where possible rather than emailing unmasked photos.",
    ],
    officialUrl: "https://parivahan.gov.in",
    officialLabel: "parivahan.gov.in",
  },
];

// ---------- Incident response mode ----------
export type IncidentType =
  | "shared_credentials"
  | "clicked_link"
  | "installed_app"
  | "sent_money"
  | "shared_id"
  | "screen_shared";

export interface IncidentPlan {
  id: IncidentType;
  label: string;
  urgency: "critical" | "high";
  summary: string;
  steps: string[];
}

export const INCIDENT_PLANS: IncidentPlan[] = [
  {
    id: "sent_money",
    label: "I sent money",
    urgency: "critical",
    summary: "Act in the first few minutes — quick reporting greatly improves the chance of freezing the stolen funds.",
    steps: [
      "Call the National Cyber Crime Helpline 1930 immediately (do not wait for tomorrow).",
      "Call your bank or UPI app's official fraud helpline right away to freeze/dispute the transfer and block your card/UPI if needed.",
      "Preserve evidence: screenshots of the payment, UPI Reference / UTR number, transaction ID, recipient UPI ID/account, phone number and chat logs.",
      "File a formal complaint on cybercrime.gov.in with the exact transaction IDs and timestamps.",
      "Block and report the scammer's number on Sanchar Saathi (Chakshu).",
    ],
  },
  {
    id: "shared_credentials",
    label: "I shared an OTP, PIN or password",
    urgency: "critical",
    summary: "Assume someone may already be trying to log in or move money.",
    steps: [
      "Call your bank immediately on its official number to freeze the account, block cards/UPI, and reset net-banking access.",
      "If any money moved or unauthorised alerts arrived, call 1930 immediately.",
      "Change your banking, email and UPI passwords from a clean, trusted device — never on a link sent by the caller.",
      "Turn on two-step verification (2FA) and review active login sessions / linked devices.",
      "Preserve SMS/call screenshots and file a report at cybercrime.gov.in.",
    ],
  },
  {
    id: "screen_shared",
    label: "I screen-shared with a stranger",
    urgency: "critical",
    summary: "Cut off access first so they cannot watch new OTPs or tap your banking apps.",
    steps: [
      "Cut the call and turn on Airplane Mode (or disconnect Wi-Fi and mobile data) immediately.",
      "Uninstall the remote-access / screen-share app (such as AnyDesk, TeamViewer or QuickSupport) while offline.",
      "Call your bank from a DIFFERENT phone to freeze transactions and check if any beneficiaries were added.",
      "Call 1930 immediately if money moved or any OTP/PIN appeared on screen during the session.",
      "Reconnect only after cleanup, change banking and email passwords from a clean device, enable 2FA, and report on cybercrime.gov.in.",
    ],
  },
  {
    id: "installed_app",
    label: "I installed an app someone sent",
    urgency: "critical",
    summary: "Malicious APKs can silently read SMS OTPs and stay hidden using Accessibility or Device Admin.",
    steps: [
      "Turn on Airplane Mode immediately so the app cannot send your SMS/OTPs out.",
      "Go to Settings and revoke Accessibility, Device Admin, SMS and 'Install unknown apps' permissions for the app, then uninstall it.",
      "Run Google Play Protect (or your phone's built-in security scanner) before reconnecting banking apps.",
      "If you opened any banking/UPI app after installing it, call your bank and 1930 from a different phone to freeze accounts.",
      "Change passwords from a clean device, turn on 2FA, preserve screenshots of who sent the APK, and report on cybercrime.gov.in.",
    ],
  },
  {
    id: "clicked_link",
    label: "I clicked a suspicious link",
    urgency: "high",
    summary: "Simply opening a page rarely compromises a modern phone by itself — act quickly if you typed details or downloaded anything.",
    steps: [
      "Close the browser tab immediately and do not type any OTP, password, card or Aadhaar details.",
      "If a file started downloading (especially an .apk), delete it without opening or installing it.",
      "If you entered any password, OTP or card details on that page, call your bank / 1930 if financial, and change those passwords from a clean device.",
      "Turn on two-step verification (2FA) on email and key accounts.",
      "Preserve a screenshot of the link/message, block the sender, and report it on Sanchar Saathi (Chakshu) or cybercrime.gov.in.",
    ],
  },
  {
    id: "shared_id",
    label: "I shared ID documents",
    urgency: "high",
    summary: "You cannot recall a sent photo, so focus on locking misuse routes and watching for unauthorised accounts.",
    steps: [
      "If Aadhaar was shared, lock your biometrics immediately on myaadhaar.uidai.gov.in and check authentication history periodically.",
      "If PAN was shared, check your credit report over the next few months for unknown loans/cards and review Income Tax e-filing activity.",
      "Preserve screenshots showing who received the ID, their number and what they claimed.",
      "Report the incident on cybercrime.gov.in (and file a police report if Passport/DL/Voter ID misuse is suspected).",
      "Stay alert for follow-up impersonation calls claiming to be banks, police or lenders using your ID details.",
    ],
  },
];

// ---------- Digital footprint checklist ----------
export interface FootprintLink {
  engine: string;
  label: string;
  url: string;
}

/** Generates quoted search links purely in the browser. Nothing is searched automatically. */
export function buildFootprintLinks(input: {
  name?: string;
  email?: string;
  phone?: string;
}): FootprintLink[] {
  const terms = [input.name, input.email, input.phone]
    .map((v) => (v ?? "").replace(/"/g, "").trim())
    .filter(Boolean);
  if (terms.length === 0) return [];

  const links: FootprintLink[] = [];
  for (const term of terms) {
    const q = encodeURIComponent(`"${term}"`);
    links.push(
      { engine: "Google", label: `Search "${term}" on Google`, url: `https://www.google.com/search?q=${q}` },
      { engine: "DuckDuckGo", label: `Search "${term}" on DuckDuckGo`, url: `https://duckduckgo.com/?q=${q}` },
      { engine: "Bing", label: `Search "${term}" on Bing`, url: `https://www.bing.com/search?q=${q}` },
    );
  }
  return links;
}

export const SOCIAL_PRIVACY_GUIDES = [
  {
    platform: "WhatsApp",
    tips: [
      "Set Profile Photo, Last Seen and About to 'My Contacts' (or 'Nobody').",
      "Turn on Two-Step Verification PIN inside Settings → Account.",
      "Restrict 'Who can add me to groups' to 'My Contacts' to avoid scam trading groups.",
    ],
  },
  {
    platform: "Instagram & Facebook",
    tips: [
      "Switch personal accounts to Private/Friends-only and hide phone number & email from your profile.",
      "Turn on Two-Factor Authentication with an authenticator app.",
      "Review 'Where you're logged in' and remove unknown devices or old connected apps.",
    ],
  },
  {
    platform: "Google Account",
    tips: [
      "Run Google Security Checkup to review third-party app access and active devices.",
      "Turn on 2-Step Verification and verify your recovery phone/email.",
      "Check 'Results about you' to request removal of personal contact details shown in Google Search.",
    ],
  },
  {
    platform: "LinkedIn",
    tips: [
      "Limit visibility of your email address and connections list to direct connections only.",
      "Enable Two-Step Verification and be cautious of unsolicited high-pay job or crypto offers.",
    ],
  },
];

// ---------- Registry checker implementation ----------
export const privacyChecker: Checker = {
  kind: "privacy",
  label: "Privacy Shield",
  analyze(input: AnalysisInput): RiskReport {
    const checkedAt = new Date().toISOString();
    const raw = input.text.trim();
    const entities = extractEntities(raw);
    const evidence: Evidence[] = [];
    const sources: SourceStatus[] = [
      {
        name: "Local Privacy Shield checks",
        status: "checked",
        checkedAt,
        detail: "Email/phone format rules evaluated locally (never stored)",
      },
      {
        name: "Have I Been Pwned (HIBP)",
        status: "not_checked",
        detail: "Use the Privacy Shield Email section for optional server breach lookup",
      },
      {
        name: "Government ID leak lookup",
        status: "not_checked",
        detail: "Not possible — no public tool can list everywhere an ID has leaked",
      },
    ];

    const emailCheck = checkEmailDomain(raw);
    if (emailCheck.valid) {
      if (emailCheck.isDisposable) {
        evidence.push({
          id: "privacy_disposable_email",
          title: "Disposable / temporary email domain detected",
          explanation:
            "Temporary inbox domains are frequently used for throwaway accounts and scams. Do not use them for banking, Aadhaar or important recovery.",
          points: 30,
          matchedText: [emailCheck.domain],
          category: "impersonation",
          source: "Disposable domain list",
          checkedAt,
        });
      } else {
        evidence.push({
          id: "privacy_email_format_ok",
          title: "Email format looks valid (breach lookup not checked here)",
          explanation: EMAIL_SAFETY_GUIDANCE.join(" "),
          points: 0,
          matchedText: [emailCheck.domain],
          source: "Email format check",
          checkedAt,
        });
      }
    } else {
      const phoneInfo = analyzePhoneFormat(raw);
      if (phoneInfo && phoneInfo.kind !== "unknown") {
        evidence.push({
          id: "privacy_phone_format",
          title: `Phone number format: ${phoneInfo.label} (context only)`,
          explanation: `${phoneInfo.note} No public tool can list everywhere a phone number has leaked.`,
          points: 0,
          matchedText: [phoneInfo.label],
          source: "Number format check",
          checkedAt,
        });
      }
    }

    return buildReport("privacy", evidence, entities, { sources });
  },
};
