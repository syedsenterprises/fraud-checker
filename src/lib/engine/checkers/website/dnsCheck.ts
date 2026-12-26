import dns from "node:dns/promises";
import type { Evidence } from "../../types";

export interface DnsSummary {
  a: string[];
  aaaa: string[];
  mx: string[];
  ns: string[];
  hasSpf: boolean;
  hasDmarc: boolean;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | null> {
  return Promise.race([
    promise.catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

export async function lookupDnsRecords(
  registrableDomain: string,
  timeoutMs: number = 2500,
): Promise<{ ok: true; data: DnsSummary } | { ok: false; error: string }> {
  if (!registrableDomain) {
    return { ok: false, error: "No domain for DNS record inspection." };
  }

  const [aRes, aaaaRes, mxRes, nsRes, txtRes, dmarcRes] = await Promise.all([
    withTimeout(dns.resolve4(registrableDomain), timeoutMs),
    withTimeout(dns.resolve6(registrableDomain), timeoutMs),
    withTimeout(dns.resolveMx(registrableDomain), timeoutMs),
    withTimeout(dns.resolveNs(registrableDomain), timeoutMs),
    withTimeout(dns.resolveTxt(registrableDomain), timeoutMs),
    withTimeout(dns.resolveTxt(`_dmarc.${registrableDomain}`), timeoutMs),
  ]);

  const a = aRes ?? [];
  const aaaa = aaaaRes ?? [];
  const mx = (mxRes ?? []).map((m) => m.exchange).filter(Boolean);
  const ns = nsRes ?? [];
  const txtStrings = (txtRes ?? []).map((chunks) => chunks.join(""));
  const dmarcStrings = (dmarcRes ?? []).map((chunks) => chunks.join(""));

  const hasSpf = txtStrings.some((t) => /^v=spf1\b/i.test(t.trim()));
  const hasDmarc = dmarcStrings.some((t) => /^v=dmarc1\b/i.test(t.trim()));

  if (a.length === 0 && aaaa.length === 0 && mx.length === 0 && ns.length === 0) {
    return { ok: false, error: `No public DNS records returned for ${registrableDomain}` };
  }

  return {
    ok: true,
    data: { a, aaaa, mx, ns, hasSpf, hasDmarc },
  };
}

export function evaluateDnsEvidence(summary: DnsSummary, checkedAt: string): Evidence[] {
  const parts: string[] = [];
  if (summary.a.length) parts.push(`A: ${summary.a.slice(0, 3).join(", ")}`);
  if (summary.aaaa.length) parts.push(`AAAA: ${summary.aaaa.slice(0, 2).join(", ")}`);
  if (summary.mx.length) parts.push(`MX: ${summary.mx.slice(0, 2).join(", ")}`);
  if (summary.ns.length) parts.push(`NS: ${summary.ns.slice(0, 2).join(", ")}`);
  parts.push(`SPF: ${summary.hasSpf ? "present" : "none"}`);
  parts.push(`DMARC: ${summary.hasDmarc ? "present" : "none"}`);

  return [
    {
      id: "dns_context",
      title: "DNS & email-authentication records observed",
      explanation:
        "DNS, SPF and DMARC records provide technical context only and are never proof that a website is safe.",
      points: 0,
      matchedText: [parts.join(" · ")],
      source: "DNS",
      checkedAt,
    },
  ];
}
