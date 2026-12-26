import { extractEntities } from "../../extract";
import { buildReport } from "../../report";
import type { AnalysisInput, Checker, Evidence, RiskReport, SourceStatus } from "../../types";
import { normalizeWebsiteUrl } from "../website/urlChecks";

export type UpiContext = "unknown" | "paying" | "refund" | "prize" | "job" | "loan";

export interface UpiIntentFields {
  isIntentUri: boolean;
  action: "pay" | "collect" | "mandate" | null;
  pa: string | null;
  pn: string | null;
  am: string | null;
  tn: string | null;
  cu: string | null;
  mc: string | null;
  tr: string | null;
}

export interface UpiCheckInput {
  input: string;
  amount?: string;
  context?: UpiContext;
}

export type QrPayloadClassification =
  | { kind: "upi"; value: string }
  | { kind: "website"; value: string; normalizedUrl: string }
  | { kind: "text"; value: string };

export const UPI_PIN_WARNING =
  "Entering a UPI PIN only sends money OUT of your account. It is NEVER needed to receive money.";

const VALID_VPA_RE = /^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9]{1,63}$/i;
const MERCHANT_HANDLE_RE =
  /^(?:paytmqr|bharatpe|razorpay|rzp|payu|ccavenue|merchant|biz|shop|store|q\d{4,})|(?:qr|biz|merchant|payu|rzp)$/i;
const PERSONAL_PSP_RE =
  /@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|upi|paytm|apl|waaxis|wahdfcbank|waicici|wasbi|jupiteraxis|pingpay|fbl)$/i;
const COLLECT_WORDING_RE =
  /\b(?:collect\s+request|approve\s+(?:the\s+)?(?:request|payment|collect)|accept\s+(?:the\s+)?(?:request|collect|payment)|enter\s+(?:your\s+)?(?:upi\s+)?pin\s+to\s+receive|scan\s+(?:the\s+|this\s+)?qr\s+to\s+receive)\b/i;
const LURE_TEXT_RE =
  /\b(?:refund|cash\s?back|prize|lottery|winner|lucky\s+draw|job\s+offer|registration\s+fee|loan\s+(?:approval|processing|fee)|receive\s+(?:money|refund|prize))\b/i;

function parseNumericAmount(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[₹,\s]|rs\.?|inr/gi, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function extractNoteAmounts(note: string): number[] {
  const amounts: number[] = [];
  const matches = note.matchAll(/(?:₹|\brs\.?|\binr\s*)\s*(\d[\d,]*(?:\.\d{1,2})?)/gi);
  for (const m of matches) {
    const val = parseNumericAmount(m[1]);
    if (val !== null) amounts.push(val);
  }
  if (amounts.length === 0) {
    const plain = note.matchAll(/\b(\d[\d,]*(?:\.\d{1,2})?)\s*(?:rupees|\/-)\b/gi);
    for (const m of plain) {
      const val = parseNumericAmount(m[1]);
      if (val !== null) amounts.push(val);
    }
  }
  return amounts;
}

export function parseUpiIntent(raw: string): UpiIntentFields | null {
  const trimmed = raw.trim();
  if (!/^upi:\/\//i.test(trimmed)) return null;

  const qIndex = trimmed.indexOf("?");
  const authority = (qIndex === -1 ? trimmed.slice(6) : trimmed.slice(6, qIndex)).toLowerCase().replace(/\/+$/, "");
  const query = qIndex === -1 ? "" : trimmed.slice(qIndex + 1);
  const params = new URLSearchParams(query);

  const action =
    authority === "pay" || authority === "collect" || authority === "mandate" ? authority : null;

  const get = (key: string): string | null => {
    const v = params.get(key)?.trim();
    return v ? v : null;
  };

  return {
    isIntentUri: true,
    action,
    pa: get("pa"),
    pn: get("pn"),
    am: get("am"),
    tn: get("tn"),
    cu: get("cu"),
    mc: get("mc"),
    tr: get("tr"),
  };
}

export function classifyQrPayload(decoded: string): QrPayloadClassification {
  const trimmed = decoded.trim();
  if (/^upi:\/\//i.test(trimmed)) {
    return { kind: "upi", value: trimmed };
  }
  if (VALID_VPA_RE.test(trimmed)) {
    return { kind: "upi", value: trimmed };
  }
  if (!/\s/.test(trimmed)) {
    const norm = normalizeWebsiteUrl(trimmed);
    if (norm.ok) {
      return { kind: "website", value: trimmed, normalizedUrl: norm.normalized };
    }
  }
  return { kind: "text", value: trimmed };
}

function classifyHandleStyle(vpa: string, mc: string | null): { style: "merchant" | "personal" | "unclear"; note: string } {
  const [userPart = ""] = vpa.split("@");
  if ((mc && mc !== "0000") || MERCHANT_HANDLE_RE.test(userPart)) {
    return {
      style: "merchant",
      note: "This handle looks merchant-like (based on merchant category code or handle pattern). Scammers can still register merchant accounts, so verify the name shown in your UPI app.",
    };
  }
  if (/^[6-9]\d{9}$/.test(userPart) || PERSONAL_PSP_RE.test(vpa)) {
    return {
      style: "personal",
      note: "This handle looks personal-like based on its format (not certainty — some small shops use personal handles, and scammers do too). Confirm who owns it before paying.",
    };
  }
  return {
    style: "unclear",
    note: "Cannot tell whether this UPI handle is personal or merchant from its format alone. Verify the payee name inside your UPI app before paying.",
  };
}

const CONTEXT_STOP_META: Record<
  Exclude<UpiContext, "unknown" | "paying">,
  { label: string; category: "refund_trap" | "advance_fee" | "job_scam" }
> = {
  refund: { label: "refund or cashback", category: "refund_trap" },
  prize: { label: "prize or lottery claim", category: "advance_fee" },
  job: { label: "job or task offer", category: "job_scam" },
  loan: { label: "loan approval or processing", category: "advance_fee" },
};

export function analyzeUpi(rawInput: UpiCheckInput): RiskReport {
  const checkedAt = new Date().toISOString();
  const raw = rawInput.input.trim();
  const context: UpiContext = rawInput.context ?? "unknown";
  const expectedAmount = parseNumericAmount(rawInput.amount);

  const evidence: Evidence[] = [];
  const extracted = extractEntities(raw);
  const intent = parseUpiIntent(raw);
  const qrClass = raw ? classifyQrPayload(raw) : null;

  // Standing warning — always shown for every UPI / QR check (0 pts context)
  evidence.push({
    id: "upi_standing_pin_warning",
    title: "Standing UPI safety rule",
    explanation: UPI_PIN_WARNING,
    points: 0,
    matchedText: ["UPI PIN only sends money out"],
    source: "UPI safety rule",
    checkedAt,
  });

  // Case 1: QR / input contains a website URL instead of UPI
  if (qrClass?.kind === "website") {
    evidence.push({
      id: "upi_contains_website_url",
      title: "This looks like a website link, not a UPI payment",
      explanation:
        "Scanned QR codes sometimes open websites instead of starting a UPI payment. Inspect the link in the Website checker before opening it.",
      points: 25,
      matchedText: [qrClass.normalizedUrl],
      category: "malicious_link",
      source: "QR/UPI parser",
      checkedAt,
    });

    return buildReport(
      "upi",
      evidence,
      { ...extracted, urls: [...new Set([qrClass.normalizedUrl, ...extracted.urls])] },
      {
        sources: [
          { name: "UPI intent parser", status: "checked", checkedAt, detail: "Decoded payload is a website URL, not UPI" },
          { name: "Live website inspection", status: "not_checked", detail: "Use the Website tab to inspect this link" },
        ],
      },
    );
  }

  const vpa = intent?.pa ?? extracted.upiIds[0] ?? null;
  const vpaValid = vpa ? VALID_VPA_RE.test(vpa) : false;

  if (intent) {
    if (!intent.pa) {
      evidence.push({
        id: "upi_missing_pa",
        title: "UPI link is missing a payee address (pa)",
        explanation: "A valid UPI payment link must include a payee UPI ID in the 'pa' field.",
        points: 30,
        matchedText: [raw.slice(0, 120)],
        category: "upi_payment",
        source: "UPI intent parser",
        checkedAt,
      });
    } else if (!vpaValid) {
      evidence.push({
        id: "upi_invalid_format",
        title: "Payee UPI ID format looks invalid",
        explanation: "UPI IDs normally look like name@handle with no spaces or dots after '@'.",
        points: 30,
        matchedText: [intent.pa],
        category: "upi_payment",
        source: "UPI intent parser",
        checkedAt,
      });
    }

    if (intent.action === "collect") {
      evidence.push({
        id: "upi_collect_uri",
        title: "UPI link uses a collect-request action",
        explanation:
          "Approving a collect request takes money OUT of your account. Never approve one if you expected to receive money.",
        points: 35,
        matchedText: ["upi://collect"],
        category: "refund_trap",
        forcesStop: context === "refund" || context === "prize" || context === "job" || context === "loan",
        source: "UPI intent parser",
        checkedAt,
      });
    }

    // Amount mismatch between note (tn) and amount field (am)
    const uriAmount = parseNumericAmount(intent.am);
    if (uriAmount !== null && intent.tn) {
      const noteAmounts = extractNoteAmounts(intent.tn);
      const mismatched = noteAmounts.find((n) => Math.abs(n - uriAmount) > 0.01);
      if (mismatched !== undefined) {
        evidence.push({
          id: "upi_amount_mismatch",
          title: "Amount in note does not match payment amount field",
          explanation: `The UPI note mentions ₹${mismatched}, but the actual payment amount (am) is ₹${uriAmount}. Always trust the amount field your UPI app asks you to approve.`,
          points: 35,
          matchedText: [`Note: ${intent.tn}`, `Amount (am): ₹${uriAmount}`],
          category: "refund_trap",
          source: "UPI intent parser",
          checkedAt,
        });
      }
    }

    // Amount mismatch between user-entered expected amount and URI amount field (am)
    if (uriAmount !== null && expectedAmount !== null && Math.abs(uriAmount - expectedAmount) > 0.01) {
      evidence.push({
        id: "upi_expected_amount_mismatch",
        title: "UPI link amount differs from the amount you expected",
        explanation: `You entered ₹${expectedAmount}, but the UPI link sets am=₹${uriAmount}. Do not proceed until confirmed.`,
        points: 35,
        matchedText: [`Expected: ₹${expectedAmount}`, `URI amount (am): ₹${uriAmount}`],
        category: "refund_trap",
        source: "UPI intent parser",
        checkedAt,
      });
    }
  } else if (raw && !vpa) {
    // Check if user typed something that looks like an invalid VPA (contains @)
    if (raw.includes("@") && !/\s/.test(raw)) {
      evidence.push({
        id: "upi_invalid_format",
        title: "UPI ID format looks invalid",
        explanation: "A UPI ID looks like name@handle with no dot in the handle after '@'.",
        points: 25,
        matchedText: [raw],
        category: "upi_payment",
        source: "UPI format check",
        checkedAt,
      });
    }
  }

  // Personal vs merchant-looking handle (cautious wording, 0 pts context)
  if (vpa && vpaValid) {
    const styleInfo = classifyHandleStyle(vpa, intent?.mc ?? null);
    evidence.push({
      id: "upi_handle_style",
      title: `Handle style: ${
        styleInfo.style === "merchant"
          ? "appears merchant-like"
          : styleInfo.style === "personal"
            ? "appears personal-like"
            : "unclear (context only)"
      }`,
      explanation: styleInfo.note,
      points: 0,
      matchedText: [vpa, ...(intent?.mc ? [`mc=${intent.mc}`] : [])],
      source: "UPI format check",
      checkedAt,
    });
  }

  // Collect-request style wording in note or raw text
  const textToScan = `${raw} ${intent?.tn ?? ""}`.trim();
  const collectMatch = textToScan.match(COLLECT_WORDING_RE);
  if (collectMatch) {
    evidence.push({
      id: "upi_collect_wording",
      title: "Collect-request or 'PIN to receive' wording",
      explanation:
        "Phrases like 'approve collect request' or 'enter PIN to receive' are classic traps that pull money OUT of your account.",
      points: 35,
      matchedText: [collectMatch[0]],
      category: "refund_trap",
      source: "UPI wording rules",
      checkedAt,
    });
  }

  // Refund / cashback / prize / job / loan context = STOP
  if (context === "refund" || context === "prize" || context === "job" || context === "loan") {
    const meta = CONTEXT_STOP_META[context];
    evidence.push({
      id: "upi_lure_context_stop",
      title: `Asked to use UPI for a ${meta.label}`,
      explanation:
        context === "refund"
          ? "You NEVER need to approve a UPI payment, scan a QR code or enter your UPI PIN to receive a refund or cashback."
          : `Genuine ${meta.label} situations do not ask you to pay or enter your UPI PIN to an unknown handle.`,
      points: 60,
      matchedText: [`Context: ${meta.label}`, ...(vpa ? [vpa] : [])],
      category: meta.category,
      forcesStop: true,
      source: "UPI context rule",
      checkedAt,
    });
  } else if (LURE_TEXT_RE.test(textToScan) && (collectMatch || intent?.am || vpa)) {
    const lureHit = textToScan.match(LURE_TEXT_RE)?.[0] ?? "refund/prize/job/loan";
    const isStrongTrap = Boolean(collectMatch || /\b(?:pin|qr|pay\s+fee|processing\s+fee|registration\s+fee)\b/i.test(textToScan));
    evidence.push({
      id: "upi_lure_text",
      title: `Payment linked to ${lureHit.toLowerCase()} wording`,
      explanation:
        "Refunds, cashbacks, prizes, jobs and loans never require you to enter your UPI PIN or pay upfront fees.",
      points: isStrongTrap ? 60 : 35,
      matchedText: [lureHit],
      category: "refund_trap",
      forcesStop: isStrongTrap,
      source: "UPI wording rules",
      checkedAt,
    });
  }

  // Bare UPI ID with no context stays CAUTION (25 pts, no forcesStop), consistent with Milestone 1
  const hasRiskEvidence = evidence.some((e) => e.points > 0 || e.forcesStop);
  if (vpa && vpaValid && !hasRiskEvidence && context === "unknown") {
    evidence.push({
      id: "upi_bare_id_caution",
      title: "Bare UPI ID with no context",
      explanation:
        "A UPI ID alone can receive money, but without knowing who sent it or why, treat it with caution and verify the owner on a known number first.",
      points: 25,
      matchedText: [vpa],
      category: "upi_payment",
      source: "UPI safety rule",
      checkedAt,
    });
  } else if (!intent && !vpa && !hasRiskEvidence) {
    evidence.push({
      id: "upi_no_valid_id",
      title: "No valid UPI ID or payment link found",
      explanation:
        "This input does not contain a recognisable UPI ID (name@handle) or upi:// payment link, so it cannot be verified as a UPI recipient.",
      points: 25,
      matchedText: [raw ? raw.slice(0, 120) : "(empty)"],
      category: "upi_payment",
      source: "UPI format check",
      checkedAt,
    });
  }

  const entities = {
    ...extracted,
    upiIds: vpa ? [...new Set([vpa, ...extracted.upiIds])] : extracted.upiIds,
    amounts:
      intent?.am && !extracted.amounts.includes(`₹${intent.am}`)
        ? [`₹${intent.am}`, ...extracted.amounts]
        : extracted.amounts,
  };

  const sources: SourceStatus[] = [
    {
      name: "UPI intent / ID parser",
      status: raw ? "checked" : "not_checked",
      checkedAt: raw ? checkedAt : undefined,
      detail: intent ? "Parsed upi:// intent parameters" : vpa ? "Parsed UPI ID" : "No UPI ID found",
    },
    {
      name: "UPI context & PIN-trap rules",
      status: "checked",
      checkedAt,
      detail: `Context: ${context}`,
    },
    {
      name: "Bank / PSP account verification",
      status: "not_checked",
      detail: "Not accessible — verify the payee name inside your UPI app before entering PIN",
    },
  ];

  const report = buildReport("upi", evidence, entities, { sources });
  const nextSteps = report.nextSteps.includes(UPI_PIN_WARNING)
    ? report.nextSteps
    : [UPI_PIN_WARNING, ...report.nextSteps];
  return { ...report, nextSteps };
}

export const upiChecker: Checker = {
  kind: "upi",
  label: "UPI / QR",
  analyze(input: AnalysisInput): RiskReport {
    const raw = input.text.trim();
    if (raw.startsWith("{")) {
      try {
        return analyzeUpi(JSON.parse(raw) as UpiCheckInput);
      } catch {
        // Fall through
      }
    }
    return analyzeUpi({ input: raw, context: "unknown" });
  },
};
