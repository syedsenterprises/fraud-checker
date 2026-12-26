import type { ExtractedEntities } from "./types";

const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];
const all = (text: string, re: RegExp) => Array.from(text.matchAll(re), (m) => m[0]);
const trimPunct = (s: string) => s.replace(/[),.;:!?'"\]]+$/, "");

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
// name@handle where handle has no dot (UPI VPA), e.g. ramesh@okaxis, 98xxxx@ybl
const UPI_RE = /(?<![\w.@-])[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9]{1,63}(?![\w@-]|\.[a-z])/gi;
const URL_RE =
  /\b(?:https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|(?:[a-z0-9-]+\.)+(?:com|in|net|org|xyz|top|info|co|io|app|link|click|live|online|site|shop|icu|buzz|ly|me|gd|cc|tk|ml|ga|cf|vip|win|loan)(?:\/[^\s<>"']*)?)/gi;
const PHONE_RES = [
  /(?<![\d+])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
  /(?<!\d)1800[\s-]?\d{3}[\s-]?\d{4}(?!\d)/g,
  /\+(?!91)\d{1,3}[\s-]?\d{6,12}(?!\d)/g,
];
const AMOUNT_RES = [
  /(?:₹|\brs\.?|\binr)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:lakhs?|crores?|cr|k)\b)?/gi,
  /\b\d[\d,]*(?:\.\d+)?\s?(?:rupees|lakhs?|crores?)\b/gi,
];
const DEADLINE_RE =
  /\b(?:within\s+\d+\s*(?:minutes?|mins?|hours?|hrs?|days?)|in\s+(?:the\s+)?next\s+\d+\s*(?:minutes?|mins?|hours?|hrs?)|\d+\s*(?:minutes?|mins?|hours?|hrs?)\s+(?:left|only)|today(?:\s+itself)?|tonight|immediately|(?:by|before)\s+midnight|before\s+\d{1,2}(?::\d{2})?\s?(?:am|pm)|24\s*(?:hours|hrs))\b/gi;

export function extractEntities(text: string): ExtractedEntities {
  const emails = uniq(all(text, EMAIL_RE));
  const noEmails = text.replace(EMAIL_RE, " ");
  const upiIds = uniq(all(noEmails, UPI_RE));
  const noIds = noEmails.replace(UPI_RE, " ");
  return {
    urls: uniq(all(noIds, URL_RE).map(trimPunct)),
    phones: uniq(PHONE_RES.flatMap((re) => all(text, re))),
    upiIds,
    emails,
    amounts: uniq(AMOUNT_RES.flatMap((re) => all(text, re))),
    deadlines: uniq(all(text, DEADLINE_RE)),
  };
}
