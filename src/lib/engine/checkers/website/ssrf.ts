import dns from "node:dns/promises";
import { stripIpv6Brackets } from "./urlChecks";

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export type HostResolveFn = (hostname: string) => Promise<ResolvedAddress[]>;

export function parseIpv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    result = (result << 8) | n;
  }
  return result >>> 0;
}

/**
 * Parses decimal (2130706433), hex (0x7f000001), octal (0177.0.0.1),
 * and shorthand (127.1, 0) IPv4 literals using inet_aton rules.
 * Returns null if the input is not a numeric IPv4 literal.
 */
export function parseFlexibleIpv4ToInt(raw: string): number | null {
  const parts = raw.split(".");
  if (parts.length < 1 || parts.length > 4) return null;

  const parsePart = (part: string): number | null => {
    if (!part) return null;
    if (/^0x[0-9a-f]+$/i.test(part)) return parseInt(part, 16);
    if (/^0[0-7]+$/.test(part)) return parseInt(part, 8);
    if (/^\d+$/.test(part)) return parseInt(part, 10);
    return null;
  };

  const nums: number[] = [];
  for (const part of parts) {
    const n = parsePart(part);
    if (n === null || !Number.isFinite(n) || n < 0) return null;
    nums.push(n);
  }

  const last = nums[nums.length - 1];
  if (nums.length === 1) {
    return last <= 0xffffffff ? last >>> 0 : null;
  }
  for (let i = 0; i < nums.length - 1; i++) {
    if (nums[i] > 255) return null;
  }
  const maxLast = nums.length === 2 ? 0xffffff : nums.length === 3 ? 0xffff : 0xff;
  if (last > maxLast) return null;

  if (nums.length === 2) return (((nums[0] << 24) >>> 0) + last) >>> 0;
  if (nums.length === 3) return (((nums[0] << 24) >>> 0) + (nums[1] << 16) + last) >>> 0;
  return (((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + last) >>> 0;
}

function ipv4Cidr(base: string, prefixBits: number): [number, number] {
  const ip = parseIpv4ToInt(base)!;
  const mask = prefixBits === 0 ? 0 : (~0 << (32 - prefixBits)) >>> 0;
  return [(ip & mask) >>> 0, mask];
}

const BLOCKED_IPV4_RANGES: [number, number, string][] = [
  [...ipv4Cidr("0.0.0.0", 8), "unspecified / current network"],
  [...ipv4Cidr("10.0.0.0", 8), "private network (RFC 1918)"],
  [...ipv4Cidr("100.64.0.0", 10), "carrier-grade NAT (RFC 6598)"],
  [...ipv4Cidr("127.0.0.0", 8), "loopback"],
  [...ipv4Cidr("169.254.0.0", 16), "link-local / cloud metadata"],
  [...ipv4Cidr("172.16.0.0", 12), "private network (RFC 1918)"],
  [...ipv4Cidr("192.0.0.0", 24), "IETF protocol assignments"],
  [...ipv4Cidr("192.0.2.0", 24), "documentation (TEST-NET-1)"],
  [...ipv4Cidr("192.88.99.0", 24), "deprecated 6to4 relay"],
  [...ipv4Cidr("192.168.0.0", 16), "private network (RFC 1918)"],
  [...ipv4Cidr("198.18.0.0", 15), "benchmarking"],
  [...ipv4Cidr("198.51.100.0", 24), "documentation (TEST-NET-2)"],
  [...ipv4Cidr("203.0.113.0", 24), "documentation (TEST-NET-3)"],
  [...ipv4Cidr("224.0.0.0", 4), "multicast"],
  [...ipv4Cidr("240.0.0.0", 4), "reserved / broadcast"],
];

export function isBlockedIpv4Int(ipInt: number): string | null {
  for (const [network, mask, reason] of BLOCKED_IPV4_RANGES) {
    if (((ipInt & mask) >>> 0) === network) return reason;
  }
  return null;
}

export function isBlockedIpv4(ip: string): string | null {
  const ipInt = parseIpv4ToInt(ip);
  if (ipInt === null) return "invalid IPv4 address";
  return isBlockedIpv4Int(ipInt);
}

export function parseIpv6ToBigInt(rawIp: string): bigint | null {
  const ip = stripIpv6Brackets(rawIp).trim().toLowerCase();
  if (!ip || ip.includes("%")) return null;

  let working = ip;
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.slice(lastColon + 1).includes(".")) {
    const v4Int = parseIpv4ToInt(working.slice(lastColon + 1));
    if (v4Int === null) return null;
    const hi = ((v4Int >>> 16) & 0xffff).toString(16);
    const lo = (v4Int & 0xffff).toString(16);
    working = `${working.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const doubleColonParts = working.split("::");
  if (doubleColonParts.length > 2) return null;

  let hextets: string[];
  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ? doubleColonParts[0].split(":") : [];
    const right = doubleColonParts[1] ? doubleColonParts[1].split(":") : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    hextets = [...left, ...new Array<string>(missing).fill("0"), ...right];
  } else {
    hextets = working.split(":");
  }

  if (hextets.length !== 8) return null;
  let value = 0n;
  for (const h of hextets) {
    if (!/^[0-9a-f]{1,4}$/.test(h)) return null;
    value = (value << 16n) | BigInt(parseInt(h, 16));
  }
  return value;
}

function ipv6InCidr(value: bigint, prefixHex: bigint, prefixBits: number): boolean {
  const shift = BigInt(128 - prefixBits);
  return (value >> shift) === (prefixHex >> shift);
}

export function isBlockedIpv6(rawIp: string): string | null {
  const clean = stripIpv6Brackets(rawIp).trim();
  if (clean.includes("%")) return "zone-scoped link-local IPv6";
  const value = parseIpv6ToBigInt(clean);
  if (value === null) return "invalid IPv6 address";

  if (value === 0n) return "unspecified IPv6 (::)";
  if (value === 1n) return "loopback IPv6 (::1)";

  // IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96)
  if (ipv6InCidr(value, 0x0000_0000_0000_0000_0000_ffff_0000_0000n, 96)) {
    const embeddedV4 = Number(value & 0xffff_ffffn);
    return isBlockedIpv4Int(embeddedV4) ? `IPv4-mapped ${isBlockedIpv4Int(embeddedV4)}` : null;
  }
  if (ipv6InCidr(value, 0n, 96)) {
    return "IPv4-compatible / reserved ::/96";
  }
  // NAT64 local-use (64:ff9b:1::/48) and well-known (64:ff9b::/96)
  if (ipv6InCidr(value, 0x0064_ff9b_0001_0000_0000_0000_0000_0000n, 48)) {
    return "private NAT64 (64:ff9b:1::/48)";
  }
  if (ipv6InCidr(value, 0x0064_ff9b_0000_0000_0000_0000_0000_0000n, 96)) {
    const embeddedV4 = Number(value & 0xffff_ffffn);
    return isBlockedIpv4Int(embeddedV4) ? `NAT64 ${isBlockedIpv4Int(embeddedV4)}` : null;
  }
  if (ipv6InCidr(value, 0x0100_0000_0000_0000_0000_0000_0000_0000n, 64)) return "discard-only IPv6";
  if (ipv6InCidr(value, 0x2001_0000_0000_0000_0000_0000_0000_0000n, 32)) return "Teredo tunneling";
  if (ipv6InCidr(value, 0x2001_0002_0000_0000_0000_0000_0000_0000n, 48)) return "benchmarking IPv6";
  if (ipv6InCidr(value, 0x2001_0db8_0000_0000_0000_0000_0000_0000n, 32)) return "documentation IPv6";
  if (ipv6InCidr(value, 0x2002_0000_0000_0000_0000_0000_0000_0000n, 16)) {
    const embeddedV4 = Number((value >> 80n) & 0xffff_ffffn);
    return isBlockedIpv4Int(embeddedV4) ? `6to4 ${isBlockedIpv4Int(embeddedV4)}` : "6to4 tunneling";
  }
  if (ipv6InCidr(value, 0xfc00_0000_0000_0000_0000_0000_0000_0000n, 7)) return "unique local IPv6 (fc00::/7)";
  if (ipv6InCidr(value, 0xfe80_0000_0000_0000_0000_0000_0000_0000n, 10)) return "link-local IPv6 (fe80::/10)";
  if (ipv6InCidr(value, 0xfec0_0000_0000_0000_0000_0000_0000_0000n, 10)) return "deprecated site-local IPv6";
  if (ipv6InCidr(value, 0xff00_0000_0000_0000_0000_0000_0000_0000n, 8)) return "multicast IPv6 (ff00::/8)";

  return null;
}

/** Returns a block reason string if the IP is loopback, private, link-local, multicast or reserved; null if public. */
export function isBlockedIp(rawIp: string): string | null {
  const clean = stripIpv6Brackets(rawIp).trim();
  if (!clean) return "empty IP";
  if (clean.includes(":")) return isBlockedIpv6(clean);
  return isBlockedIpv4(clean);
}

export async function defaultResolveHost(hostname: string): Promise<ResolvedAddress[]> {
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  return records
    .filter((r): r is { address: string; family: 4 | 6 } => r.family === 4 || r.family === 6)
    .map((r) => ({ address: r.address, family: r.family }));
}

export type ValidateHostResult =
  | { ok: true; addresses: ResolvedAddress[] }
  | { ok: false; code: "BLOCKED_ADDRESS" | "DNS_FAILURE"; message: string };

/**
 * Resolves a hostname (or inspects a literal IP) and verifies that ALL resolved IPs are public.
 * Any loopback, private, link-local, multicast or reserved address causes rejection.
 */
export async function resolveAndValidateHost(
  hostname: string,
  resolveFn: HostResolveFn = defaultResolveHost,
): Promise<ValidateHostResult> {
  const clean = stripIpv6Brackets(hostname).toLowerCase().replace(/\.+$/, "");
  if (!clean) {
    return { ok: false, code: "DNS_FAILURE", message: "Empty hostname." };
  }

  // Literal IPv4 (canonical or decimal/hex/octal/shorthand) or IPv6
  const flexIpv4 = !clean.includes(":") ? parseFlexibleIpv4ToInt(clean) : null;
  if (flexIpv4 !== null) {
    const blocked = isBlockedIpv4Int(flexIpv4);
    const canonical = [
      (flexIpv4 >>> 24) & 255,
      (flexIpv4 >>> 16) & 255,
      (flexIpv4 >>> 8) & 255,
      flexIpv4 & 255,
    ].join(".");
    if (blocked) {
      return {
        ok: false,
        code: "BLOCKED_ADDRESS",
        message: `Blocked destination IP (${canonical}: ${blocked}).`,
      };
    }
    return {
      ok: true,
      addresses: [{ address: canonical, family: 4 }],
    };
  }

  if (clean.includes(":")) {
    const blocked = isBlockedIp(clean);
    if (blocked) {
      return {
        ok: false,
        code: "BLOCKED_ADDRESS",
        message: `Blocked destination IP (${clean}: ${blocked}).`,
      };
    }
    return {
      ok: true,
      addresses: [{ address: clean, family: 6 }],
    };
  }

  // Explicitly block localhost aliases even before DNS lookup
  if (clean === "localhost" || clean.endsWith(".localhost") || clean.endsWith(".local") || clean.endsWith(".internal")) {
    return {
      ok: false,
      code: "BLOCKED_ADDRESS",
      message: `Blocked internal hostname (${clean}).`,
    };
  }

  let addresses: ResolvedAddress[];
  try {
    addresses = await resolveFn(clean);
  } catch {
    return {
      ok: false,
      code: "DNS_FAILURE",
      message: `Could not resolve DNS for ${clean}.`,
    };
  }

  if (!addresses || addresses.length === 0) {
    return {
      ok: false,
      code: "DNS_FAILURE",
      message: `No DNS A/AAAA records found for ${clean}.`,
    };
  }

  for (const entry of addresses) {
    const blocked = isBlockedIp(entry.address);
    if (blocked) {
      return {
        ok: false,
        code: "BLOCKED_ADDRESS",
        message: `Blocked resolved IP ${entry.address} for ${clean} (${blocked}).`,
      };
    }
  }

  return { ok: true, addresses };
}
