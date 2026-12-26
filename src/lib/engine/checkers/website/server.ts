import { buildReport, CAUTION_THRESHOLD } from "../../report";
import type { Evidence, ExtractedEntities, RiskReport, SiteFacts, SourceStatus } from "../../types";
import { checkBrandImpersonation } from "./brands";
import { evaluateDnsEvidence, lookupDnsRecords, type DnsSummary } from "./dnsCheck";
import { fetchPageSafely, type FetchPageResult, type HopRequester, type TlsFacts } from "./fetchPage";
import { inspectHtml, type PageInspectionResult } from "./pageInspect";
import { evaluateRdapEvidence, lookupRdap, type RdapResult } from "./rdap";
import { checkSafeBrowsing, type SafeBrowsingResult } from "./safeBrowsing";
import type { HostResolveFn } from "./ssrf";
import { getRegistrableDomain, isIpHost, normalizeWebsiteUrl, runUrlChecks, stripIpv6Brackets } from "./urlChecks";

const TOTAL_BUDGET_MS = 10_000;

export interface WebsiteSignalsInput {
  submittedUrl: string;
  normalizedUrl: URL;
  fetchResult: FetchPageResult;
  pageInspection: PageInspectionResult | null;
  rdap: { ok: true; data: RdapResult } | { ok: false; error: string };
  dns: { ok: true; data: DnsSummary } | { ok: false; error: string };
  safeBrowsing: SafeBrowsingResult;
  checkedAt?: string;
}

function evaluateTlsEvidence(tls: TlsFacts | null, checkedAt: string): Evidence[] {
  if (!tls) return [];
  const source = "TLS certificate";

  if (tls.tlsError) {
    return [
      {
        id: "tls_invalid_cert",
        title: "HTTPS certificate validation failed",
        explanation:
          "The site's HTTPS certificate could not be verified (expired, self-signed or mismatched hostname).",
        points: 35,
        matchedText: [tls.tlsError],
        category: "malicious_link",
        source,
        checkedAt,
      },
    ];
  }

  if (tls.daysRemaining !== null && tls.daysRemaining < 0) {
    return [
      {
        id: "tls_expired",
        title: "HTTPS certificate has expired",
        explanation: "The site's security certificate is expired.",
        points: 35,
        matchedText: [`Expired ${Math.abs(tls.daysRemaining)} day(s) ago (${tls.validTo?.slice(0, 10) ?? ""})`],
        category: "malicious_link",
        source,
        checkedAt,
      },
    ];
  }

  if (tls.daysRemaining !== null && tls.daysRemaining <= 14) {
    return [
      {
        id: "tls_expiring_soon",
        title: `HTTPS certificate expires soon (${tls.daysRemaining} days left)`,
        explanation: "Certificate expiry is imminent; monitor carefully.",
        points: 10,
        matchedText: [`Issuer: ${tls.issuer ?? "Unknown"} · Expires ${tls.validTo?.slice(0, 10) ?? ""}`],
        category: "malicious_link",
        source,
        checkedAt,
      },
    ];
  }

  if (tls.issuer || tls.validTo) {
    return [
      {
        id: "tls_valid_context",
        title: "HTTPS certificate present (context only)",
        explanation:
          "HTTPS encrypts the connection, but scam sites also get free certificates. A valid certificate is never proof of safety.",
        points: 0,
        matchedText: [
          `Issuer: ${tls.issuer ?? "Unknown"}${tls.daysRemaining !== null ? ` · ${tls.daysRemaining} days remaining` : ""}`,
        ],
        source,
        checkedAt,
      },
    ];
  }

  return [];
}

function mergeEntities(url: URL, pageEntities: ExtractedEntities | null): ExtractedEntities {
  const base: ExtractedEntities = {
    urls: [url.toString()],
    phones: [],
    upiIds: [],
    emails: [],
    amounts: [],
    deadlines: [],
  };
  if (!pageEntities) return base;
  return {
    urls: [...new Set([url.toString(), ...pageEntities.urls])].slice(0, 12),
    phones: pageEntities.phones.slice(0, 10),
    upiIds: pageEntities.upiIds.slice(0, 10),
    emails: pageEntities.emails.slice(0, 10),
    amounts: pageEntities.amounts.slice(0, 10),
    deadlines: pageEntities.deadlines.slice(0, 10),
  };
}

/**
 * Pure scoring and report assembly for Website Intelligence.
 * Unit-tested with offline fixtures for every hard-STOP, CAUTION, and LOOKS_OK path.
 */
export function scoreWebsiteSignals(input: WebsiteSignalsInput): RiskReport {
  const checkedAt = input.checkedAt ?? new Date().toISOString();
  const submittedHost = stripIpv6Brackets(input.normalizedUrl.hostname).toLowerCase();
  const finalUrlObj = (() => {
    try {
      return new URL(input.fetchResult.finalUrl);
    } catch {
      return input.normalizedUrl;
    }
  })();
  const finalHost = stripIpv6Brackets(finalUrlObj.hostname).toLowerCase();
  const finalRegistrable = getRegistrableDomain(finalHost) || finalHost;

  // Check URL & brand rules on the submitted URL, and also on finalUrl if redirected to a different host.
  const submittedBrand = checkBrandImpersonation(submittedHost, checkedAt);
  const submittedUrlEvidence = runUrlChecks(input.normalizedUrl, {
    isOfficialHost: submittedBrand.officialBrand !== null,
    checkedAt,
  });

  const evidenceMap = new Map<string, Evidence>();
  const addEvidence = (items: Evidence[]) => {
    for (const item of items) {
      const existing = evidenceMap.get(item.id);
      if (!existing) {
        evidenceMap.set(item.id, { ...item, matchedText: [...item.matchedText] });
      } else {
        existing.points = Math.max(existing.points, item.points);
        existing.forcesStop = Boolean(existing.forcesStop || item.forcesStop);
        existing.matchedText = [...new Set([...existing.matchedText, ...item.matchedText])];
      }
    }
  };

  addEvidence(submittedBrand.evidence);
  addEvidence(submittedUrlEvidence);

  if (finalUrlObj.toString() !== input.normalizedUrl.toString()) {
    const finalBrand = checkBrandImpersonation(finalHost, checkedAt);
    const finalUrlEvidence = runUrlChecks(finalUrlObj, {
      isOfficialHost: finalBrand.officialBrand !== null,
      checkedAt,
    });
    // If redirect moved from a benign shortener onto an official domain, drop only the shortener's unrelated official flag?
    // Keep all URL evidence transparent; add final destination evidence.
    addEvidence(finalBrand.evidence);
    addEvidence(finalUrlEvidence);
  }

  // Fetch failure MUST produce CAUTION (at least 25 pts), never LOOKS_OK.
  if (!input.fetchResult.ok) {
    addEvidence([
      {
        id: "site_fetch_failed",
        title:
          input.fetchResult.code === "BLOCKED_ADDRESS"
            ? "Destination address is blocked (private or internal network)"
            : "Website could not be fetched for full inspection",
        explanation: `${input.fetchResult.message} Because the page could not be inspected, treat it with caution.`,
        points: 25,
        matchedText: [input.fetchResult.message],
        category: "malicious_link",
        source: "Page fetch",
        checkedAt,
      },
    ]);
  }

  // TLS, RDAP, DNS, Page Inspection, Safe Browsing
  addEvidence(evaluateTlsEvidence(input.fetchResult.tls, checkedAt));

  if (input.rdap.ok) {
    addEvidence(evaluateRdapEvidence(input.rdap.data, finalRegistrable, checkedAt));
  }

  if (input.dns.ok) {
    addEvidence(evaluateDnsEvidence(input.dns.data, checkedAt));
  }

  if (input.pageInspection) {
    addEvidence(input.pageInspection.evidence);
  }

  addEvidence(input.safeBrowsing.evidence);

  // Hard STOP combination rules
  const hasBrandImpersonation =
    evidenceMap.has("brand_in_domain") ||
    evidenceMap.has("brand_in_subdomain") ||
    evidenceMap.has("brand_typosquat") ||
    evidenceMap.has("page_brand_impersonation");
  const hasCredentialForm = evidenceMap.has("page_credential_form");
  const hasIpHost = evidenceMap.has("url_ip_host");

  if (hasBrandImpersonation && hasCredentialForm) {
    addEvidence([
      {
        id: "impersonation_credential_form",
        title: "Brand impersonation combined with a login, OTP or card form",
        explanation:
          "This page imitates a trusted brand on an unofficial domain and asks for sensitive credentials (password, OTP, PIN or card details).",
        points: 40,
        matchedText: [finalHost, ...(evidenceMap.get("page_credential_form")?.matchedText ?? [])].slice(0, 5),
        category: "kyc_fraud",
        forcesStop: true,
        source: "Combined risk rule",
        checkedAt,
      },
    ]);
  }

  if (hasIpHost && hasCredentialForm) {
    addEvidence([
      {
        id: "ip_host_login_form",
        title: "Raw IP address hosting a login or credential form",
        explanation:
          "Legitimate organisations never serve login or OTP forms from a raw numeric IP address.",
        points: 40,
        matchedText: [finalHost, ...(evidenceMap.get("page_credential_form")?.matchedText ?? [])].slice(0, 5),
        category: "malicious_link",
        forcesStop: true,
        source: "Combined risk rule",
        checkedAt,
      },
    ]);
  }

  // Hidden-destination or missing key source (RDAP) for final domain must never return LOOKS_OK.
  const hasShortener = evidenceMap.has("url_shortener");
  const rdapFailedForFinal = !input.rdap.ok && !isIpHost(finalHost);
  if (hasShortener || rdapFailedForFinal) {
    const currentScore = Array.from(evidenceMap.values()).reduce((sum, e) => sum + e.points, 0);
    const needed = Math.max(0, CAUTION_THRESHOLD - currentScore);
    const reasons: string[] = [];
    if (hasShortener) reasons.push("A URL shortener hides the real destination.");
    if (rdapFailedForFinal && !input.rdap.ok) {
      reasons.push(`Domain age lookup (RDAP) failed for ${finalRegistrable}: ${input.rdap.error}`);
    }

    addEvidence([
      {
        id: hasShortener ? "hidden_destination_caution" : "rdap_lookup_failed",
        title:
          hasShortener && rdapFailedForFinal
            ? "Shortened link with incomplete domain verification (minimum CAUTION)"
            : hasShortener
              ? "Shortened link hides destination (minimum CAUTION)"
              : "Domain lookup (RDAP) unavailable for final domain (minimum CAUTION)",
        explanation:
          "Because the destination was hidden or a key verification source failed, this link cannot receive a green LOOKS OK verdict. Verify it independently before opening.",
        points: needed,
        matchedText: reasons,
        category: "malicious_link",
        source: hasShortener && !rdapFailedForFinal ? "URL inspection" : "RDAP",
        checkedAt,
      },
    ]);
  }

  const evidenceList = Array.from(evidenceMap.values());
  const entities = mergeEntities(finalUrlObj, input.pageInspection?.entities ?? null);

  const siteFacts: SiteFacts = {
    submittedUrl: input.submittedUrl,
    finalUrl: input.fetchResult.finalUrl,
    httpStatus: input.fetchResult.ok ? input.fetchResult.httpStatus : null,
    pageTitle: input.pageInspection?.title || null,
    redirectChain: input.fetchResult.redirectChain,
    resolvedIps: input.fetchResult.resolvedIps,
    domain: finalRegistrable,
    domainAgeDays: input.rdap.ok ? input.rdap.data.domainAgeDays : null,
    registeredAt: input.rdap.ok ? input.rdap.data.registeredAt : null,
    registrar: input.rdap.ok ? input.rdap.data.registrar : null,
    tlsIssuer: input.fetchResult.tls?.issuer ?? null,
    tlsValidTo: input.fetchResult.tls?.validTo ?? null,
    tlsDaysRemaining: input.fetchResult.tls?.daysRemaining ?? null,
    dnsRecords: input.dns.ok ? input.dns.data : null,
    formCount: input.pageInspection?.formCount ?? 0,
    crossOriginFormActions: input.pageInspection?.crossOriginFormActions ?? [],
    apkOrExeLinks: input.pageInspection?.apkOrExeLinks ?? [],
    ...(input.fetchResult.ok
      ? {}
      : {
          fetchError: {
            code: input.fetchResult.code,
            message: input.fetchResult.message,
          },
        }),
  };

  const sources: SourceStatus[] = [
    { name: "URL & brand rules", status: "checked", checkedAt, detail: "URL structure and Indian brand registry" },
    {
      name: "Page fetch & HTML inspection",
      status: input.fetchResult.ok ? "checked" : "failed",
      checkedAt,
      detail: input.fetchResult.ok
        ? `HTTP ${input.fetchResult.httpStatus}${input.fetchResult.truncated ? " (capped at 512 KB)" : ""}`
        : input.fetchResult.message,
    },
    {
      name: "TLS certificate",
      status:
        finalUrlObj.protocol !== "https:"
          ? "not_checked"
          : input.fetchResult.tls?.tlsError
            ? "failed"
            : input.fetchResult.tls?.issuer || input.fetchResult.tls?.validTo
              ? "checked"
              : "not_checked",
      checkedAt,
      detail:
        finalUrlObj.protocol !== "https:"
          ? "Site uses HTTP (no TLS)"
          : input.fetchResult.tls?.tlsError ?? input.fetchResult.tls?.issuer ?? "Certificate details unavailable",
    },
    {
      name: "RDAP domain lookup",
      status: input.rdap.ok ? "checked" : "failed",
      checkedAt,
      detail: input.rdap.ok
        ? input.rdap.data.domainAgeDays !== null
          ? `Age: ${input.rdap.data.domainAgeDays} days`
          : "Record returned without registration date"
        : input.rdap.error,
    },
    {
      name: "DNS lookup",
      status: input.dns.ok ? "checked" : "failed",
      checkedAt,
      detail: input.dns.ok
        ? `${input.dns.data.a.length} A, ${input.dns.data.mx.length} MX, SPF=${input.dns.data.hasSpf ? "yes" : "no"}, DMARC=${input.dns.data.hasDmarc ? "yes" : "no"}`
        : input.dns.error,
    },
    input.safeBrowsing.source,
  ];

  return buildReport("website", evidenceList, entities, { siteFacts, sources });
}

export interface ServerWebsiteOptions {
  resolveHost?: HostResolveFn;
  requestHop?: HopRequester;
  fetchFn?: typeof fetch;
  safeBrowsingApiKey?: string;
  timeoutBudgetMs?: number;
}

export async function analyzeWebsiteServer(
  rawUrl: string,
  options: ServerWebsiteOptions = {},
): Promise<{ ok: true; report: RiskReport } | { ok: false; code: "INVALID_URL"; error: string }> {
  const norm = normalizeWebsiteUrl(rawUrl);
  if (!norm.ok) {
    return { ok: false, code: "INVALID_URL", error: norm.error };
  }

  const totalBudgetMs = options.timeoutBudgetMs ?? TOTAL_BUDGET_MS;
  const deadline = Date.now() + totalBudgetMs;
  const initialHost = stripIpv6Brackets(norm.url.hostname).toLowerCase();
  const initialRegistrable = getRegistrableDomain(initialHost);

  const fetchPromise = fetchPageSafely(norm.url, {
    timeoutBudgetMs: Math.min(6000, totalBudgetMs),
    resolveHost: options.resolveHost,
    requestHop: options.requestHop,
  });

  // Run RDAP, DNS, and Safe Browsing in parallel on the initial target within budget,
  // unless the target is an internal/blocked literal IP (avoid leaking internal hostnames externally).
  const isLocalAlias =
    initialHost === "localhost" || initialHost.endsWith(".localhost") || initialHost.endsWith(".local");
  const skipExternalForLiteral = !initialRegistrable || isLocalAlias;

  const [fetchResult, initialRdap, initialDns] = await Promise.all([
    fetchPromise,
    skipExternalForLiteral
      ? Promise.resolve({ ok: false as const, error: "Skipped external RDAP for IP or local hostname" })
      : lookupRdap(initialRegistrable, Math.min(3000, Math.max(1000, deadline - Date.now())), options.fetchFn),
    skipExternalForLiteral
      ? Promise.resolve({ ok: false as const, error: "Skipped DNS records for IP or local hostname" })
      : lookupDnsRecords(initialRegistrable, Math.min(2500, Math.max(1000, deadline - Date.now()))),
  ]);

  let finalRegistrable = initialRegistrable;
  let finalHost = initialHost;
  try {
    const u = new URL(fetchResult.finalUrl);
    finalHost = stripIpv6Brackets(u.hostname).toLowerCase();
    finalRegistrable = getRegistrableDomain(finalHost);
  } catch {
    // Keep initial
  }

  // If a redirect changed the registrable domain (e.g. bit.ly -> target.com), look up RDAP & DNS for finalRegistrable.
  const remainingAfterFetch = Math.max(500, deadline - Date.now());
  const redirectedToNewDomain =
    finalRegistrable &&
    finalRegistrable !== initialRegistrable &&
    finalHost !== "localhost" &&
    !finalHost.endsWith(".localhost");

  const [finalRdap, finalDns, safeBrowsing] = await Promise.all([
    redirectedToNewDomain
      ? lookupRdap(finalRegistrable, Math.min(2500, remainingAfterFetch), options.fetchFn)
      : Promise.resolve(initialRdap),
    redirectedToNewDomain
      ? lookupDnsRecords(finalRegistrable, Math.min(2000, remainingAfterFetch))
      : Promise.resolve(initialDns),
    !fetchResult.ok && fetchResult.code === "BLOCKED_ADDRESS"
      ? Promise.resolve<SafeBrowsingResult>({
          evidence: [],
          source: {
            name: "Google Safe Browsing",
            status: "not_checked",
            detail: "Skipped for blocked internal/private address",
          },
        })
      : checkSafeBrowsing(
          [norm.normalized, fetchResult.finalUrl],
          Math.min(2500, remainingAfterFetch),
          options.fetchFn,
          options.safeBrowsingApiKey,
        ),
  ]);

  const checkedAt = new Date().toISOString();
  const pageInspection = fetchResult.ok ? inspectHtml(fetchResult.html, fetchResult.finalUrl, checkedAt) : null;

  const report = scoreWebsiteSignals({
    submittedUrl: norm.normalized,
    normalizedUrl: norm.url,
    fetchResult,
    pageInspection,
    rdap: finalRdap,
    dns: finalDns,
    safeBrowsing,
    checkedAt,
  });

  return { ok: true, report };
}
