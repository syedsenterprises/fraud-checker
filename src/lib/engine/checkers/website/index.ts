import { extractEntities } from "../../extract";
import { buildReport, CAUTION_THRESHOLD } from "../../report";
import type { AnalysisInput, Checker, Evidence, RiskReport, SourceStatus } from "../../types";
import { checkBrandImpersonation } from "./brands";
import { getRegistrableDomain, normalizeWebsiteUrl, runUrlChecks, stripIpv6Brackets } from "./urlChecks";

export const websiteChecker: Checker = {
  kind: "website",
  label: "Website",
  analyze(input: AnalysisInput): RiskReport {
    const checkedAt = new Date().toISOString();
    const norm = normalizeWebsiteUrl(input.text);
    const entities = extractEntities(input.text);

    if (!norm.ok) {
      const evidence: Evidence[] = [
        {
          id: "invalid_url",
          title: "Invalid or unsupported website URL",
          explanation: norm.error,
          points: 25,
          matchedText: [input.text.trim() || "(empty)"],
          category: "malicious_link",
          source: "URL validation",
          checkedAt,
        },
      ];
      return buildReport("website", evidence, entities, {
        sources: [{ name: "URL validation", status: "failed", checkedAt, detail: norm.error }],
      });
    }

    const host = stripIpv6Brackets(norm.url.hostname).toLowerCase();
    const brandResult = checkBrandImpersonation(host, checkedAt);
    const urlEvidence = runUrlChecks(norm.url, {
      isOfficialHost: brandResult.officialBrand !== null,
      checkedAt,
    });

    const combined = [...brandResult.evidence, ...urlEvidence];
    if (urlEvidence.some((e) => e.id === "url_shortener")) {
      const currentScore = combined.reduce((sum, e) => sum + e.points, 0);
      const needed = Math.max(0, CAUTION_THRESHOLD - currentScore);
      combined.push({
        id: "hidden_destination_caution",
        title: "Shortened link hides destination (minimum CAUTION)",
        explanation:
          "A URL shortener hides the real website behind a redirect, so this link cannot receive a green LOOKS OK verdict.",
        points: needed,
        matchedText: ["A URL shortener hides the real destination."],
        category: "malicious_link",
        source: "URL inspection",
        checkedAt,
      });
    }

    const sources: SourceStatus[] = [
      { name: "URL & brand rules", status: "checked", checkedAt, detail: "Checked URL structure and official brand list" },
      { name: "Live page fetch & TLS", status: "not_checked", detail: "Requires server inspection" },
      { name: "RDAP domain lookup", status: "not_checked", detail: "Requires server inspection" },
      { name: "DNS lookup", status: "not_checked", detail: "Requires server inspection" },
      { name: "Google Safe Browsing", status: "not_checked", detail: "Requires server inspection" },
    ];

    return buildReport("website", combined, entities, {
      siteFacts: {
        submittedUrl: norm.normalized,
        finalUrl: null,
        httpStatus: null,
        pageTitle: null,
        redirectChain: [],
        resolvedIps: [],
        domain: getRegistrableDomain(host) || host,
        domainAgeDays: null,
        registeredAt: null,
        registrar: null,
        tlsIssuer: null,
        tlsValidTo: null,
        tlsDaysRemaining: null,
        dnsRecords: null,
        formCount: 0,
        crossOriginFormActions: [],
        apkOrExeLinks: [],
      },
      sources,
    });
  },
};
