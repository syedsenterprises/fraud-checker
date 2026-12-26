import { NextResponse } from "next/server";
import { checkEmailBreaches, isValidEmailFormat } from "@/lib/engine/checkers/privacy/hibp";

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
  return req.headers.get("x-real-ip")?.trim() || "local";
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

export async function GET() {
  const configured = Boolean(process.env.HIBP_API_KEY?.trim());
  return NextResponse.json(
    { hibpConfigured: configured },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many email checks in a short time. Please wait a moment and try again.",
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
      { error: "Content-Type must be application/json.", code: "INVALID_EMAIL" },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 4_096) {
      return NextResponse.json(
        { error: "Request body is too large.", code: "INVALID_EMAIL" },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid request body. Send JSON with an email field.", code: "INVALID_EMAIL" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email =
    body && typeof body === "object" && "email" in body && typeof (body as { email: unknown }).email === "string"
      ? (body as { email: string }).email.trim()
      : "";

  if (!isValidEmailFormat(email)) {
    return NextResponse.json(
      { error: "Enter a valid email address first.", code: "INVALID_EMAIL" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Email is never stored or logged.
  const result = await checkEmailBreaches(email);
  if (!result.ok) {
    const status =
      result.code === "NOT_CONFIGURED"
        ? 503
        : result.code === "RATE_LIMITED"
          ? 429
          : result.code === "INVALID_EMAIL"
            ? 400
            : 502;
    return NextResponse.json(
      { error: result.message, code: result.code, source: result.source },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
