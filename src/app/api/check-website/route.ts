import { NextResponse } from "next/server";
import { analyzeWebsiteServer } from "@/lib/engine/checkers/website/server";
import { MAX_URL_LENGTH } from "@/lib/engine/checkers/website/urlChecks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function checkRateLimit(ip: string): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const now = Date.now();
  if (rateBuckets.size > 1000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const entry = rateBuckets.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true };
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many website checks in a short time. Please wait a moment and try again.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json.", code: "INVALID_URL" },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 8_192) {
      return NextResponse.json(
        { error: "Request body is too large.", code: "INVALID_URL" },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid request body. Send JSON with a url field.", code: "INVALID_URL" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const rawUrl =
    body && typeof body === "object" && "url" in body && typeof (body as { url: unknown }).url === "string"
      ? (body as { url: string }).url
      : "";

  if (!rawUrl.trim()) {
    return NextResponse.json(
      { error: "Enter a website URL or domain first.", code: "INVALID_URL" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (rawUrl.trim().length > MAX_URL_LENGTH) {
    return NextResponse.json(
      { error: `URL is too long (maximum ${MAX_URL_LENGTH} characters).`, code: "INVALID_URL" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await analyzeWebsiteServer(rawUrl);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(result.report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
