import { normalizeWebsiteUrl } from "./checkers/website/urlChecks";
import { extractEntities } from "./extract";
import type { CheckerKind } from "./types";

const LONE_PHONE_RE = /^\+?\d[\d\s()-]{6,18}\d$/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/** Guesses what the user pasted so the UI can suggest a tab (never a silent switch). */
export function detectInputKind(text: string): CheckerKind {
  const t = text.trim();
  if (!t) return "message";

  if (!/\s/.test(t) && /^upi:\/\//i.test(t)) return "upi";

  if (IPV4_RE.test(t)) return "website";

  const digits = t.replace(/\D/g, "");
  if (LONE_PHONE_RE.test(t) && digits.length >= 7 && digits.length <= 15) {
    return "call";
  }

  if (/\s/.test(t)) return "message";

  const e = extractEntities(t);
  if (e.upiIds.length === 1 && e.upiIds[0] === t) return "upi";
  if (e.urls.length === 1 && e.urls[0].length >= t.length - 1) return "website";

  if (!t.includes("@")) {
    const norm = normalizeWebsiteUrl(t);
    if (norm.ok && /\.[a-z]{2,}/i.test(t)) return "website";
  }

  return "message";
}
