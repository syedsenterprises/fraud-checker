import type { Evidence } from "../../types";

export const MAX_URL_LENGTH = 2048;

const MULTI_PART_SUFFIXES = new Set([
  "co.in",
  "gov.in",
  "nic.in",
  "org.in",
  "net.in",
  "ac.in",
  "edu.in",
  "res.in",
  "firm.in",
  "gen.in",
  "ind.in",
  "bank.in",
  "co.uk",
  "org.uk",
  "gov.uk",
  "ac.uk",
  "com.au",
  "org.au",
  "gov.au",
  "co.jp",
  "com.sg",
  "com.br",
]);

export const URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "cutt.ly",
  "rb.gy",
  "t.ly",
  "is.gd",
  "goo.gl",
  "ow.ly",
  "shorturl.at",
  "tiny.cc",
  "s.id",
  "t.co",
  "lnkd.in",
  "buff.ly",
  "rebrand.ly",
  "short.io",
  "bl.ink",
  "v.gd",
  "clck.ru",
]);

const RISKY_TLDS = new Set([
  "xyz",
  "top",
  "click",
  "icu",
  "buzz",
  "live",
  "online",
  "site",
  "shop",
  "vip",
  "win",
  "loan",
  "tk",
  "ml",
  "ga",
  "cf",
  "gq",
  "work",
  "support",
  "cam",
  "cfd",
  "rest",
]);

const SUSPICIOUS_HOST_WORDS =
  /\b(?:login|signin|sign-in|kyc|verify|verification|refund|prize|lottery|winner|free|update|secure|security|suspend|blocked|unlock|claim|cashback|reward|wallet|aadhaar|aadhar|pancard|pan-card|challan|rto)\b|(?:kyc|verify|refund|prize|login|secure|aadhaar|aadhar|challan)/i;

const SUSPICIOUS_PATH_WORDS =
  /(?:login|signin|sign-in|kyc|verify|verification|refund|prize|lottery|winner|free|update|secure|aadhaar|aadhar|pan-?card|challan|\.apk\b|\.exe\b)/i;

export type NormalizeUrlResult =
  | { ok: true; url: URL; normalized: string; hadScheme: boolean }
  | { ok: false; error: string };

/**
 * Normalizes a user-supplied website string, prepending https:// when no scheme is given.
 * Rejects any non-http/https scheme (such as javascript:, file:, data:, ftp:).
 */
export function normalizeWebsiteUrl(raw: string): NormalizeUrlResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a website URL or domain first." };
  if (trimmed.length > MAX_URL_LENGTH) {
    return { ok: false, error: `URL is too long (maximum ${MAX_URL_LENGTH} characters).` };
  }
  if (/[\s\u0000-\u001f]/.test(trimmed)) {
    return { ok: false, error: "URL cannot contain spaces or control characters." };
  }
  if (trimmed.startsWith("//")) {
    return { ok: false, error: "Enter a full http:// or https:// URL or domain name." };
  }

  const explicitWithSlashes = trimmed.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  if (explicitWithSlashes) {
    const scheme = explicitWithSlashes[1].toLowerCase();
    if (scheme !== "http" && scheme !== "https") {
      return { ok: false, error: `Unsupported scheme "${scheme}:". Only http and https are allowed.` };
    }
  } else if (/^[a-z][a-z0-9+.-]*:(?!\d{1,5}(?:\/|$|\?|#))/i.test(trimmed)) {
    const scheme = trimmed.split(":", 1)[0].toLowerCase();
    return { ok: false, error: `Unsupported scheme "${scheme}:". Only http and https are allowed.` };
  }

  const hadScheme = /^https?:\/\//i.test(trimmed);
  const candidate = hadScheme ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, error: "That does not look like a valid website URL." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Only http and https URLs are supported." };
  }

  const host = stripIpv6Brackets(url.hostname).toLowerCase();
  if (!host) return { ok: false, error: "Missing website hostname." };
  if (!isIpHost(host) && !host.includes(".") && host !== "localhost") {
    return { ok: false, error: "Enter a valid domain name (for example, example.com)." };
  }

  return { ok: true, url, normalized: url.toString(), hadScheme };
}

export function stripIpv6Brackets(hostname: string): string {
  return hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
}

export function isIpHost(hostname: string): boolean {
  const host = stripIpv6Brackets(hostname);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
  return host.includes(":");
}

/**
 * Extracts the registrable domain (eTLD+1) using common Indian and global multi-part suffixes.
 * Returns empty string for raw IP hosts.
 */
export function getRegistrableDomain(hostname: string): string {
  const clean = stripIpv6Brackets(hostname).toLowerCase().replace(/\.+$/, "");
  if (!clean || isIpHost(clean)) return "";
  const parts = clean.split(".").filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (MULTI_PART_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
}

export function getSubdomainPrefix(hostname: string, registrable: string): string {
  const clean = stripIpv6Brackets(hostname).toLowerCase().replace(/\.+$/, "");
  if (!registrable || clean === registrable) return "";
  if (clean.endsWith(`.${registrable}`)) {
    return clean.slice(0, clean.length - registrable.length - 1);
  }
  return "";
}

export interface UrlCheckOptions {
  /** True when the caller is inspecting a non-official host (used to reduce false positives on official paths). */
  isOfficialHost?: boolean;
  checkedAt?: string;
}

export function runUrlChecks(url: URL, options: UrlCheckOptions = {}): Evidence[] {
  const evidence: Evidence[] = [];
  const host = stripIpv6Brackets(url.hostname).toLowerCase();
  const registrable = getRegistrableDomain(host);
  const subdomain = getSubdomainPrefix(host, registrable);
  const checkedAt = options.checkedAt;
  const source = "URL inspection";

  if (url.protocol === "http:") {
    evidence.push({
      id: "url_insecure_http",
      title: "Uses unencrypted HTTP instead of HTTPS",
      explanation:
        "Traffic to an http:// link is not encrypted. Legitimate banks, UPI apps and government portals use HTTPS.",
      points: 15,
      matchedText: [url.toString()],
      category: "malicious_link",
      source,
      checkedAt,
    });
  }

  if (isIpHost(host)) {
    evidence.push({
      id: "url_ip_host",
      title: "Uses a raw IP address instead of a domain name",
      explanation:
        "Legitimate services use a domain name. Scammers often host phishing pages directly on temporary IP addresses.",
      points: 35,
      matchedText: [host],
      category: "malicious_link",
      source,
      checkedAt,
    });
  }

  if (URL_SHORTENERS.has(host) || URL_SHORTENERS.has(registrable)) {
    evidence.push({
      id: "url_shortener",
      title: "URL shortener hides the real destination",
      explanation:
        "Short links hide which website you will actually visit until redirects are followed.",
      points: 20,
      matchedText: [host],
      category: "malicious_link",
      source,
      checkedAt,
    });
  }

  if (url.username || url.password) {
    const userinfo = url.password ? `${url.username}:${url.password}@${host}` : `${url.username}@${host}`;
    evidence.push({
      id: "url_userinfo_at",
      title: "Uses the '@' userinfo trick in the address",
      explanation:
        "Everything before '@' in a web address is ignored as the server name. Scammers put a trusted domain before '@' to trick you.",
      points: 35,
      matchedText: [userinfo],
      category: "malicious_link",
      source,
      checkedAt,
    });
  }

  if (host.split(".").some((label) => label.startsWith("xn--"))) {
    evidence.push({
      id: "url_punycode",
      title: "Uses internationalized punycode ('xn--') characters",
      explanation:
        "Punycode domains can replace familiar letters with look-alike characters from other alphabets (homograph attack).",
      points: 25,
      matchedText: [host],
      category: "impersonation",
      source,
      checkedAt,
    });
  }

  if (subdomain) {
    const subLabels = subdomain.split(".").filter((l) => l && l !== "www");
    if (subLabels.length >= 3) {
      evidence.push({
        id: "url_excessive_subdomains",
        title: "Unusually deep chain of subdomains",
        explanation:
          "Multiple stacked subdomains are often used to push the real domain name off the right side of a phone screen.",
        points: 15,
        matchedText: [host],
        category: "malicious_link",
        source,
        checkedAt,
      });
    }
  }

  if (!isIpHost(host)) {
    const hyphenCount = (host.match(/-/g) ?? []).length;
    const digitCount = (host.match(/\d/g) ?? []).length;
    if (hyphenCount >= 3 || digitCount >= 5) {
      evidence.push({
        id: "url_hyphens_digits",
        title: "Host contains many hyphens or digits",
        explanation:
          "Auto-generated or throwaway scam domains often string together many hyphens or numbers.",
        points: 15,
        matchedText: [host],
        category: "malicious_link",
        source,
        checkedAt,
      });
    }
  }

  const hostKeywordHits = !options.isOfficialHost ? host.match(new RegExp(SUSPICIOUS_HOST_WORDS.source, "gi")) ?? [] : [];
  const pathText = `${url.pathname}${url.search}`;
  const pathKeywordHits = pathText.match(new RegExp(SUSPICIOUS_PATH_WORDS.source, "gi")) ?? [];
  if (hostKeywordHits.length > 0 || (!options.isOfficialHost && pathKeywordHits.length > 0)) {
    const hits = [...new Set([...hostKeywordHits, ...pathKeywordHits].map((h) => h.toLowerCase()))];
    evidence.push({
      id: "url_suspicious_keywords",
      title: "Suspicious action or lure words in the link",
      explanation:
        "Phishing links frequently include words like kyc, verify, login, refund, prize, update or secure in the address.",
      points: hostKeywordHits.length > 0 ? 15 : 10,
      matchedText: hits,
      category: "kyc_fraud",
      source,
      checkedAt,
    });
  }

  if (!isIpHost(host) && !options.isOfficialHost) {
    const tld = host.split(".").pop() ?? "";
    if (RISKY_TLDS.has(tld)) {
      evidence.push({
        id: "url_risky_tld",
        title: `Uses a domain ending (.${tld}) frequently abused in scams`,
        explanation:
          "Low-cost domain endings are a weak risk signal on their own; always verify the organisation independently.",
        points: 10,
        matchedText: [`.${tld}`],
        category: "malicious_link",
        source,
        checkedAt,
      });
    }
  }

  return evidence;
}
