import type { Evidence } from "../../types";

export interface RdapResult {
  registeredAt: string | null;
  domainAgeDays: number | null;
  registrar: string | null;
}

interface RdapEvent {
  eventAction?: string;
  eventDate?: string;
}

interface RdapEntity {
  roles?: string[];
  vcardArray?: unknown[];
  handle?: string;
  publicIds?: Array<{ type?: string; identifier?: string }>;
}

interface RdapPayload {
  events?: RdapEvent[];
  entities?: RdapEntity[];
}

function extractRegistrarName(entities?: RdapEntity[]): string | null {
  if (!Array.isArray(entities)) return null;
  const registrar = entities.find(
    (e) => Array.isArray(e.roles) && e.roles.some((r) => r.toLowerCase() === "registrar"),
  );
  if (!registrar) return null;

  if (Array.isArray(registrar.vcardArray) && Array.isArray(registrar.vcardArray[1])) {
    const props = registrar.vcardArray[1] as unknown[];
    for (const prop of props) {
      if (Array.isArray(prop) && prop[0] === "fn" && typeof prop[3] === "string" && prop[3].trim()) {
        return prop[3].trim();
      }
    }
  }

  if (typeof registrar.handle === "string" && registrar.handle.trim()) {
    return registrar.handle.trim();
  }

  return null;
}

export function parseRdapResponse(payload: unknown, now: Date = new Date()): RdapResult {
  if (!payload || typeof payload !== "object") {
    return { registeredAt: null, domainAgeDays: null, registrar: null };
  }
  const data = payload as RdapPayload;
  const regEvent = Array.isArray(data.events)
    ? data.events.find((ev) => {
        const action = ev.eventAction?.toLowerCase();
        return action === "registration" || action === "registered";
      })
    : undefined;

  let registeredAt: string | null = null;
  let domainAgeDays: number | null = null;

  if (regEvent?.eventDate) {
    const parsed = new Date(regEvent.eventDate);
    if (!Number.isNaN(parsed.getTime())) {
      registeredAt = parsed.toISOString();
      const diffMs = now.getTime() - parsed.getTime();
      domainAgeDays = Math.max(0, Math.floor(diffMs / 86_400_000));
    }
  }

  const registrar = extractRegistrarName(data.entities);
  return { registeredAt, domainAgeDays, registrar };
}

export async function lookupRdap(
  registrableDomain: string,
  timeoutMs: number = 3000,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true; data: RdapResult } | { ok: false; error: string }> {
  if (!registrableDomain) {
    return { ok: false, error: "No registrable domain for RDAP lookup." };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(`https://rdap.org/domain/${encodeURIComponent(registrableDomain)}`, {
      method: "GET",
      headers: {
        Accept: "application/rdap+json, application/json",
        "User-Agent": "FraudChecker/1.0 (Syeds Enterprises Scam Shield)",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, error: `RDAP returned HTTP ${res.status}` };
    }
    const json = (await res.json()) as unknown;
    return { ok: true, data: parseRdapResponse(json) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "RDAP lookup failed";
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export function evaluateRdapEvidence(rdap: RdapResult, domain: string, checkedAt: string): Evidence[] {
  if (rdap.domainAgeDays === null) return [];
  const source = "RDAP";
  const regSummary = `${domain}: ${rdap.domainAgeDays} days old${rdap.registeredAt ? ` (registered ${rdap.registeredAt.slice(0, 10)})` : ""}${rdap.registrar ? `, registrar ${rdap.registrar}` : ""}`;

  if (rdap.domainAgeDays < 30) {
    return [
      {
        id: "domain_very_new",
        title: `Newly registered domain (${rdap.domainAgeDays} days old)`,
        explanation:
          "Domains registered less than 30 days ago are frequently created for short-lived phishing and scam campaigns.",
        points: 35,
        matchedText: [regSummary],
        category: "malicious_link",
        source,
        checkedAt,
      },
    ];
  }

  if (rdap.domainAgeDays < 180) {
    return [
      {
        id: "domain_new",
        title: `Relatively new domain (${rdap.domainAgeDays} days old)`,
        explanation:
          "Domains under 180 days old carry slightly higher uncertainty. Verify independently if it claims to be an established bank or agency.",
        points: 10,
        matchedText: [regSummary],
        category: "malicious_link",
        source,
        checkedAt,
      },
    ];
  }

  return [
    {
      id: "domain_established",
      title: `Established domain registration (${Math.floor(rdap.domainAgeDays / 365) >= 1 ? `${Math.floor(rdap.domainAgeDays / 365)}+ yr` : `${rdap.domainAgeDays} days`})`,
      explanation:
        "Domain age provides context only — old or compromised domains can still host scams.",
      points: 0,
      matchedText: [regSummary],
      source,
      checkedAt,
    },
  ];
}
