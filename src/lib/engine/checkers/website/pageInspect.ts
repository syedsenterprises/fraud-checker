import { extractEntities } from "../../extract";
import type { Evidence, ExtractedEntities } from "../../types";
import { checkPageBrandImpersonation } from "./brands";
import { getRegistrableDomain, stripIpv6Brackets } from "./urlChecks";

export interface PageInspectionResult {
  title: string;
  visibleText: string;
  formCount: number;
  crossOriginFormActions: string[];
  sensitiveInputMatches: string[];
  apkOrExeLinks: string[];
  entities: ExtractedEntities;
  evidence: Evidence[];
}

function decodeBasicEntities(s: string): string {
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function extractAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`, "i");
  const m = tag.match(re);
  if (!m) return null;
  return decodeBasicEntities((m[1] ?? m[2] ?? m[3] ?? "").trim());
}

const SENSITIVE_FIELD_RE =
  /\b(?:otp|one[\s_-]?time[\s_-]?code|one[\s_-]?time[\s_-]?password|pin|m[\s_-]?pin|upi[\s_-]?pin|cvv|cvc|card[\s_-]?number|cc[\s_-]?number|debit[\s_-]?card|credit[\s_-]?card|passcode|password|aadhaar|aadhar|pan[\s_-]?number|net[\s_-]?banking)\b/i;

const DANGEROUS_DOWNLOAD_RE = /\.(?:apk|exe|msi|bat|cmd|scr|vbs|dmg)(?:$|[?#])/i;

export function inspectHtml(html: string, finalUrl: string, checkedAt?: string): PageInspectionResult {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeBasicEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : "";

  // Strip scripts, styles, noscript, svg and comments before extracting visible text (never execute JS).
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const visibleText = decodeBasicEntities(stripped).replace(/\s+/g, " ").trim();

  let baseUrl: URL | null = null;
  try {
    baseUrl = new URL(finalUrl);
  } catch {
    baseUrl = null;
  }
  const finalHost = baseUrl ? stripIpv6Brackets(baseUrl.hostname).toLowerCase() : "";
  const finalRegistrable = getRegistrableDomain(finalHost);

  // Inspect <form> elements
  const formTags = html.match(/<form\b[^>]*>/gi) ?? [];
  const crossOriginFormActions: string[] = [];
  for (const tag of formTags) {
    const action = extractAttr(tag, "action");
    if (!action || action.startsWith("#") || action.toLowerCase().startsWith("javascript:")) continue;
    if (baseUrl) {
      try {
        const resolved = new URL(action, baseUrl);
        const actionHost = stripIpv6Brackets(resolved.hostname).toLowerCase();
        const actionRegistrable = getRegistrableDomain(actionHost);
        const sameSite =
          actionHost === finalHost ||
          (finalRegistrable !== "" && actionRegistrable === finalRegistrable);
        if (!sameSite && actionHost) {
          crossOriginFormActions.push(resolved.toString());
        }
      } catch {
        // Ignore unparseable relative actions
      }
    }
  }

  // Inspect <input> fields for password / OTP / card / PIN prompts
  const inputTags = html.match(/<input\b[^>]*>/gi) ?? [];
  const sensitiveInputMatches: string[] = [];
  for (const tag of inputTags) {
    const type = (extractAttr(tag, "type") ?? "text").toLowerCase();
    if (type === "hidden" || type === "submit" || type === "button" || type === "reset") continue;
    const name = extractAttr(tag, "name") ?? "";
    const id = extractAttr(tag, "id") ?? "";
    const placeholder = extractAttr(tag, "placeholder") ?? "";
    const autocomplete = extractAttr(tag, "autocomplete") ?? "";
    const ariaLabel = extractAttr(tag, "aria-label") ?? "";

    if (type === "password") {
      sensitiveInputMatches.push(placeholder || name || id || 'input[type="password"]');
      continue;
    }

    const combined = `${name} ${id} ${placeholder} ${autocomplete} ${ariaLabel}`;
    const m = combined.match(SENSITIVE_FIELD_RE);
    if (m) {
      sensitiveInputMatches.push(placeholder || name || id || m[0]);
    }
  }

  // Inspect <a href="..."> and download links for APK/EXE binaries
  const linkTags = html.match(/<a\b[^>]*>/gi) ?? [];
  const apkOrExeLinks: string[] = [];
  for (const tag of linkTags) {
    const href = extractAttr(tag, "href");
    if (!href) continue;
    if (DANGEROUS_DOWNLOAD_RE.test(href)) {
      try {
        apkOrExeLinks.push(baseUrl ? new URL(href, baseUrl).toString() : href);
      } catch {
        apkOrExeLinks.push(href);
      }
    }
  }

  const entities = extractEntities(visibleText);
  const uniqCrossOrigin = [...new Set(crossOriginFormActions)];
  const uniqSensitive = [...new Set(sensitiveInputMatches)].slice(0, 6);
  const uniqDownloads = [...new Set(apkOrExeLinks)].slice(0, 6);

  const evidence: Evidence[] = [];
  const source = "Page inspection";

  if (uniqSensitive.length > 0) {
    evidence.push({
      id: "page_credential_form",
      title: "Page asks for password, OTP, PIN or card details",
      explanation:
        "The fetched page contains form fields requesting sensitive credentials (password, OTP, PIN, CVV or card details). Never enter these unless you verified the domain independently.",
      points: 25,
      matchedText: uniqSensitive,
      category: "otp_fraud",
      source,
      checkedAt,
    });
  }

  if (uniqCrossOrigin.length > 0) {
    evidence.push({
      id: "form_cross_origin",
      title: "Form submits data to a different domain",
      explanation:
        "A form on this page sends what you type to an external domain instead of the site you visited.",
      points: 25,
      matchedText: uniqCrossOrigin,
      category: "malicious_link",
      source,
      checkedAt,
    });
  }

  if (uniqDownloads.length > 0) {
    evidence.push({
      id: "page_apk_exe_download",
      title: "Page links to an APK or executable download",
      explanation:
        "Links to .apk or .exe files outside official app stores are a common way scammers install spyware that reads SMS OTPs.",
      points: 40,
      matchedText: uniqDownloads,
      category: "malicious_link",
      source,
      checkedAt,
    });
  }

  if (entities.upiIds.length > 0) {
    evidence.push({
      id: "page_upi_id_present",
      title: "Page text contains a UPI ID",
      explanation:
        "A UPI ID appears in the page text. Verify who owns it through an independent channel before sending money.",
      points: 15,
      matchedText: entities.upiIds.slice(0, 5),
      category: "upi_payment",
      source,
      checkedAt,
    });
  }

  evidence.push(...checkPageBrandImpersonation(title, visibleText, finalHost, checkedAt));

  return {
    title,
    visibleText,
    formCount: formTags.length,
    crossOriginFormActions: uniqCrossOrigin,
    sensitiveInputMatches: uniqSensitive,
    apkOrExeLinks: uniqDownloads,
    entities,
    evidence,
  };
}
