import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import type { TLSSocket } from "node:tls";
import zlib from "node:zlib";
import type { WebsiteFetchErrorCode } from "../../types";
import { defaultResolveHost, resolveAndValidateHost, type HostResolveFn, type ResolvedAddress } from "./ssrf";
import { isIpHost, stripIpv6Brackets } from "./urlChecks";

export const MAX_REDIRECTS = 5;
export const MAX_RESPONSE_BYTES = 512 * 1024;
export const HONEST_USER_AGENT = "FraudChecker/1.0 (Syeds Enterprises Scam Shield)";

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const TLS_CERT_ERROR_CODES = new Set([
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

export interface TlsFacts {
  issuer: string | null;
  validTo: string | null;
  daysRemaining: number | null;
  tlsError: string | null;
}

export interface HopResponse {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  truncated: boolean;
  tls: TlsFacts | null;
  unsupportedContentType?: string;
}

export type HopRequester = (
  url: URL,
  resolved: ResolvedAddress,
  timeoutMs: number,
) => Promise<HopResponse>;

export interface FetchPageSuccess {
  ok: true;
  finalUrl: string;
  httpStatus: number;
  redirectChain: string[];
  resolvedIps: string[];
  html: string;
  truncated: boolean;
  tls: TlsFacts | null;
}

export interface FetchPageFailure {
  ok: false;
  code: WebsiteFetchErrorCode;
  message: string;
  finalUrl: string;
  redirectChain: string[];
  resolvedIps: string[];
  tls: TlsFacts | null;
}

export type FetchPageResult = FetchPageSuccess | FetchPageFailure;

function isAllowedContentType(contentTypeHeader: string | undefined): boolean {
  if (!contentTypeHeader) return true;
  const mime = contentTypeHeader.split(";")[0].trim().toLowerCase();
  if (!mime) return true;
  return mime === "text/html" || mime === "application/xhtml+xml" || mime === "text/plain" || mime.startsWith("text/");
}

function formatIssuer(issuer: Record<string, string | string[] | undefined> | undefined): string | null {
  if (!issuer) return null;
  const org = Array.isArray(issuer.O) ? issuer.O[0] : issuer.O;
  const cn = Array.isArray(issuer.CN) ? issuer.CN[0] : issuer.CN;
  return (org || cn || "").trim() || null;
}

function extractTlsFacts(socket: TLSSocket): TlsFacts {
  try {
    const cert = socket.getPeerCertificate();
    if (!cert || Object.keys(cert).length === 0) {
      return { issuer: null, validTo: null, daysRemaining: null, tlsError: null };
    }
    const issuer = formatIssuer(cert.issuer as unknown as Record<string, string | string[] | undefined>);
    let validTo: string | null = null;
    let daysRemaining: number | null = null;
    if (cert.valid_to) {
      const parsed = new Date(cert.valid_to);
      if (!Number.isNaN(parsed.getTime())) {
        validTo = parsed.toISOString();
        daysRemaining = Math.floor((parsed.getTime() - Date.now()) / 86_400_000);
      }
    }
    return { issuer, validTo, daysRemaining, tlsError: null };
  } catch {
    return { issuer: null, validTo: null, daysRemaining: null, tlsError: null };
  }
}

function createPinnedLookup(resolved: ResolvedAddress): LookupFunction {
  return ((_hostname, options, callback) => {
    const cb = typeof options === "function" ? options : callback;
    const wantAll = typeof options === "object" && options !== null && options.all === true;
    if (wantAll) {
      (cb as (err: NodeJS.ErrnoException | null, addresses: Array<{ address: string; family: number }>) => void)(null, [
        { address: resolved.address, family: resolved.family },
      ]);
      return;
    }
    (cb as (err: NodeJS.ErrnoException | null, address: string, family: number) => void)(
      null,
      resolved.address,
      resolved.family,
    );
  }) as LookupFunction;
}

export function defaultRequestHop(url: URL, resolved: ResolvedAddress, timeoutMs: number): Promise<HopResponse> {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === "https:";
    const host = stripIpv6Brackets(url.hostname);
    const client = isHttps ? https : http;

    const req = client.request(
      {
        protocol: url.protocol,
        hostname: host,
        port: url.port ? Number(url.port) : isHttps ? 443 : 80,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        lookup: createPinnedLookup(resolved),
        ...(isHttps && !isIpHost(host) ? { servername: host } : {}),
        headers: {
          "User-Agent": HONEST_USER_AGENT,
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
          "Accept-Encoding": "gzip, deflate, br",
          Connection: "close",
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        const headers = res.headers;
        const tls = isHttps ? extractTlsFacts(res.socket as TLSSocket) : null;

        if (REDIRECT_STATUSES.has(statusCode) && headers.location) {
          res.resume();
          resolve({ statusCode, headers, body: "", truncated: false, tls });
          return;
        }

        const ctRaw = Array.isArray(headers["content-type"]) ? headers["content-type"][0] : headers["content-type"];
        if (!isAllowedContentType(ctRaw)) {
          res.destroy();
          resolve({
            statusCode,
            headers,
            body: "",
            truncated: false,
            tls,
            unsupportedContentType: ctRaw,
          });
          return;
        }

        const encRaw = Array.isArray(headers["content-encoding"])
          ? headers["content-encoding"][0]
          : headers["content-encoding"];
        const encoding = encRaw?.split(",")[0].trim().toLowerCase();

        let decompressor: (NodeJS.ReadWriteStream & { destroy: () => void }) | null = null;
        let stream: NodeJS.ReadableStream = res;
        if (encoding === "gzip") {
          decompressor = zlib.createGunzip();
          stream = res.pipe(decompressor);
        } else if (encoding === "deflate") {
          decompressor = zlib.createInflate();
          stream = res.pipe(decompressor);
        } else if (encoding === "br") {
          decompressor = zlib.createBrotliDecompress();
          stream = res.pipe(decompressor);
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;
        let truncated = false;
        let finished = false;

        const destroyStreams = () => {
          decompressor?.destroy();
          res.destroy();
        };

        const finish = () => {
          if (finished) return;
          finished = true;
          const body = Buffer.concat(chunks).toString("utf8");
          resolve({ statusCode, headers, body, truncated, tls });
        };

        res.on("error", () => {
          destroyStreams();
          finish();
        });

        stream.on("data", (chunk: Buffer | string) => {
          if (finished) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (totalBytes + buf.length > MAX_RESPONSE_BYTES) {
            const remaining = MAX_RESPONSE_BYTES - totalBytes;
            if (remaining > 0) chunks.push(buf.subarray(0, remaining));
            truncated = true;
            destroyStreams();
            finish();
            return;
          }
          totalBytes += buf.length;
          chunks.push(buf);
        });

        stream.on("end", finish);
        stream.on("error", () => {
          destroyStreams();
          finish();
        });
      },
    );

    req.setTimeout(timeoutMs, () => {
      const err = Object.assign(new Error("Request timed out"), { code: "ETIMEDOUT" });
      req.destroy(err);
    });

    req.on("error", (err: NodeJS.ErrnoException) => {
      reject(err);
    });

    req.end();
  });
}

export async function fetchPageSafely(
  initialUrl: URL,
  options: {
    timeoutBudgetMs?: number;
    maxRedirects?: number;
    resolveHost?: HostResolveFn;
    requestHop?: HopRequester;
  } = {},
): Promise<FetchPageResult> {
  const timeoutBudgetMs = options.timeoutBudgetMs ?? 6000;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;
  const resolveHost = options.resolveHost ?? defaultResolveHost;
  const requestHop = options.requestHop ?? defaultRequestHop;

  const deadline = Date.now() + timeoutBudgetMs;
  let currentUrl = initialUrl;
  const redirectChain: string[] = [initialUrl.toString()];
  const resolvedIps: string[] = [];
  let lastTls: TlsFacts | null = null;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (currentUrl.protocol !== "http:" && currentUrl.protocol !== "https:") {
      return {
        ok: false,
        code: "BLOCKED_ADDRESS",
        message: `Blocked redirect to unsupported scheme (${currentUrl.protocol}).`,
        finalUrl: currentUrl.toString(),
        redirectChain,
        resolvedIps,
        tls: lastTls,
      };
    }

    const remainingMs = deadline - Date.now();
    if (remainingMs <= 100) {
      return {
        ok: false,
        code: "TIMEOUT",
        message: "Website inspection timed out before receiving a full response.",
        finalUrl: currentUrl.toString(),
        redirectChain,
        resolvedIps,
        tls: lastTls,
      };
    }

    const hostCheck = await resolveAndValidateHost(currentUrl.hostname, resolveHost);
    if (!hostCheck.ok) {
      return {
        ok: false,
        code: hostCheck.code,
        message: hostCheck.message,
        finalUrl: currentUrl.toString(),
        redirectChain,
        resolvedIps,
        tls: lastTls,
      };
    }

    for (const addr of hostCheck.addresses) {
      if (!resolvedIps.includes(addr.address)) resolvedIps.push(addr.address);
    }

    let hopRes: HopResponse;
    try {
      hopRes = await requestHop(currentUrl, hostCheck.addresses[0], remainingMs);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code ?? "";
      const msg = err instanceof Error ? err.message : "Network error";
      if (code === "ETIMEDOUT" || code === "ESOCKETTIMEDOUT") {
        return {
          ok: false,
          code: "TIMEOUT",
          message: `Timed out connecting to ${currentUrl.hostname}.`,
          finalUrl: currentUrl.toString(),
          redirectChain,
          resolvedIps,
          tls: lastTls,
        };
      }
      if (TLS_CERT_ERROR_CODES.has(code)) {
        return {
          ok: false,
          code: "UNREACHABLE",
          message: `TLS certificate check failed (${code}): ${msg}`,
          finalUrl: currentUrl.toString(),
          redirectChain,
          resolvedIps,
          tls: { issuer: null, validTo: null, daysRemaining: null, tlsError: `${code}: ${msg}` },
        };
      }
      return {
        ok: false,
        code: "UNREACHABLE",
        message: `Could not connect to ${currentUrl.hostname} (${code || msg}).`,
        finalUrl: currentUrl.toString(),
        redirectChain,
        resolvedIps,
        tls: lastTls,
      };
    }

    if (hopRes.tls) lastTls = hopRes.tls;

    const locationHeader = Array.isArray(hopRes.headers.location)
      ? hopRes.headers.location[0]
      : hopRes.headers.location;

    if (REDIRECT_STATUSES.has(hopRes.statusCode) && locationHeader) {
      if (hop >= maxRedirects) {
        return {
          ok: false,
          code: "TOO_MANY_REDIRECTS",
          message: `Stopped after more than ${maxRedirects} redirects.`,
          finalUrl: currentUrl.toString(),
          redirectChain,
          resolvedIps,
          tls: lastTls,
        };
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(locationHeader, currentUrl);
      } catch {
        return {
          ok: false,
          code: "UNREACHABLE",
          message: "Server returned an invalid redirect location.",
          finalUrl: currentUrl.toString(),
          redirectChain,
          resolvedIps,
          tls: lastTls,
        };
      }
      currentUrl = nextUrl;
      redirectChain.push(nextUrl.toString());
      continue;
    }

    if (hopRes.unsupportedContentType) {
      return {
        ok: false,
        code: "UNSUPPORTED_CONTENT",
        message: `Returned non-webpage content (${hopRes.unsupportedContentType}).`,
        finalUrl: currentUrl.toString(),
        redirectChain,
        resolvedIps,
        tls: lastTls,
      };
    }

    return {
      ok: true,
      finalUrl: currentUrl.toString(),
      httpStatus: hopRes.statusCode,
      redirectChain,
      resolvedIps,
      html: hopRes.body,
      truncated: hopRes.truncated,
      tls: lastTls,
    };
  }

  return {
    ok: false,
    code: "TOO_MANY_REDIRECTS",
    message: `Stopped after more than ${maxRedirects} redirects.`,
    finalUrl: currentUrl.toString(),
    redirectChain,
    resolvedIps,
    tls: lastTls,
  };
}
