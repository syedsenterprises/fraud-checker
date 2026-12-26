import type { SourceStatus } from "../../types";

export interface HibpBreach {
  name: string;
  domain: string;
  breachDate: string;
  pwnCount: number;
  dataClasses: string[];
}

export type HibpResult =
  | {
      ok: true;
      breached: boolean;
      breaches: HibpBreach[];
      source: SourceStatus;
    }
  | {
      ok: false;
      code: "NOT_CONFIGURED" | "INVALID_EMAIL" | "RATE_LIMITED" | "PROVIDER_ERROR";
      message: string;
      source: SourceStatus;
    };

const EMAIL_FORMAT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailFormat(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 254 && EMAIL_FORMAT_RE.test(trimmed);
}

/**
 * Server-side Have I Been Pwned v3 adapter behind HIBP_API_KEY.
 * Never returns a fake clean result when the key is missing or the service fails.
 */
export async function checkEmailBreaches(
  rawEmail: string,
  options: { apiKey?: string; fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<HibpResult> {
  const checkedAt = new Date().toISOString();
  const email = rawEmail.trim().toLowerCase();

  if (!isValidEmailFormat(email)) {
    return {
      ok: false,
      code: "INVALID_EMAIL",
      message: "Enter a valid email address first.",
      source: {
        name: "Have I Been Pwned (HIBP)",
        status: "not_checked",
        checkedAt,
        detail: "Invalid email format",
      },
    };
  }

  const apiKey = (options.apiKey ?? process.env.HIBP_API_KEY ?? "").trim();
  if (!apiKey) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message:
        "Breach lookup not checked (HIBP_API_KEY is not configured on this server). Follow the safety steps below to protect your account.",
      source: {
        name: "Have I Been Pwned (HIBP)",
        status: "not_checked",
        checkedAt,
        detail: "HIBP_API_KEY not configured",
      },
    };
  }

  const fetchFn = options.fetchFn ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 6000);

  try {
    const url = `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=false`;
    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        "hibp-api-key": apiKey,
        "user-agent": "FraudChecker/1.0 (Syeds Enterprises)",
        accept: "application/json",
      },
      signal: controller.signal,
    });

    if (res.status === 404) {
      return {
        ok: true,
        breached: false,
        breaches: [],
        source: {
          name: "Have I Been Pwned (HIBP)",
          status: "checked",
          checkedAt,
          detail: "0 known breaches returned for this address",
        },
      };
    }

    if (res.status === 429) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        message: "Have I Been Pwned rate-limited this request. Try again shortly.",
        source: {
          name: "Have I Been Pwned (HIBP)",
          status: "failed",
          checkedAt,
          detail: "HTTP 429 rate limited",
        },
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        code: "PROVIDER_ERROR",
        message: `Breach lookup failed (HTTP ${res.status}). Do not treat this as clean.`,
        source: {
          name: "Have I Been Pwned (HIBP)",
          status: "failed",
          checkedAt,
          detail: `HTTP ${res.status}`,
        },
      };
    }

    const data = (await res.json()) as unknown;
    const rawList = Array.isArray(data) ? data : [];
    const breaches: HibpBreach[] = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .map((item) => ({
        name: typeof item.Name === "string" ? item.Name : "Unknown breach",
        domain: typeof item.Domain === "string" ? item.Domain : "",
        breachDate: typeof item.BreachDate === "string" ? item.BreachDate : "Unknown date",
        pwnCount: typeof item.PwnCount === "number" ? item.PwnCount : 0,
        dataClasses: Array.isArray(item.DataClasses)
          ? item.DataClasses.filter((c): c is string => typeof c === "string")
          : [],
      }));

    return {
      ok: true,
      breached: breaches.length > 0,
      breaches,
      source: {
        name: "Have I Been Pwned (HIBP)",
        status: "checked",
        checkedAt,
        detail: `${breaches.length} breach(es) found`,
      },
    };
  } catch (err) {
    const detail = err instanceof Error && err.name === "AbortError" ? "Request timed out" : "Network error";
    return {
      ok: false,
      code: "PROVIDER_ERROR",
      message: `Breach lookup failed (${detail}). Do not treat this as clean.`,
      source: {
        name: "Have I Been Pwned (HIBP)",
        status: "failed",
        checkedAt,
        detail,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
