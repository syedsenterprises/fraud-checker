import type { Evidence, SourceStatus } from "../../types";

interface SafeBrowsingResponse {
  matches?: Array<{
    threatType?: string;
    platformType?: string;
    threat?: { url?: string };
  }>;
}

export interface SafeBrowsingResult {
  evidence: Evidence[];
  source: SourceStatus;
}

export async function checkSafeBrowsing(
  urls: string[],
  timeoutMs: number = 3000,
  fetchFn: typeof fetch = fetch,
  apiKey: string | undefined = process.env.GOOGLE_SAFE_BROWSING_API_KEY,
): Promise<SafeBrowsingResult> {
  const cleanKey = apiKey?.trim();
  if (!cleanKey) {
    return {
      evidence: [],
      source: {
        name: "Google Safe Browsing",
        status: "not_checked",
        detail: "API key not configured (optional)",
      },
    };
  }

  const uniqueUrls = [...new Set(urls.filter(Boolean))];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const checkedAt = new Date().toISOString();

  try {
    const res = await fetchFn(
      "https://safebrowsing.googleapis.com/v4/threatMatches:find",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": cleanKey,
          "User-Agent": "FraudChecker/1.0 (Syeds Enterprises Scam Shield)",
        },
        body: JSON.stringify({
          client: { clientId: "fraud-checker-syeds", clientVersion: "1.0.0" },
          threatInfo: {
            threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: uniqueUrls.map((url) => ({ url })),
          },
        }),
        signal: controller.signal,
      },
    );

    if (!res.ok) {
      return {
        evidence: [],
        source: {
          name: "Google Safe Browsing",
          status: "not_checked",
          checkedAt,
          detail: `Lookup returned HTTP ${res.status}; treated as not checked`,
        },
      };
    }

    const data = (await res.json()) as SafeBrowsingResponse;
    const matches = Array.isArray(data.matches) ? data.matches : [];
    if (matches.length > 0) {
      const labels = matches.map((m) => `${m.threatType ?? "THREAT"}: ${m.threat?.url ?? uniqueUrls[0]}`);
      return {
        evidence: [
          {
            id: "safe_browsing_match",
            title: "Flagged by Google Safe Browsing",
            explanation:
              "Google Safe Browsing lists this URL for phishing (social engineering), malware or harmful software.",
            points: 60,
            matchedText: labels,
            category: "malicious_link",
            forcesStop: true,
            source: "Google Safe Browsing",
            checkedAt,
          },
        ],
        source: {
          name: "Google Safe Browsing",
          status: "checked",
          checkedAt,
          detail: `${matches.length} threat match(es) found`,
        },
      };
    }

    return {
      evidence: [],
      source: {
        name: "Google Safe Browsing",
        status: "checked",
        checkedAt,
        detail: "No threat matches returned (not a guarantee of safety)",
      },
    };
  } catch {
    return {
      evidence: [],
      source: {
        name: "Google Safe Browsing",
        status: "not_checked",
        checkedAt,
        detail: "Lookup failed or timed out; treated as not checked",
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
