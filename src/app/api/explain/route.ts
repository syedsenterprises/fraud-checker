import { NextResponse } from "next/server";
import { explainReportWithGemini, getGeminiConfig } from "@/lib/ai/gemini";
import type { RiskReport } from "@/lib/engine/types";
import { LANGUAGE_OPTIONS, type Language } from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const VALID_LANGS = new Set<Language>(LANGUAGE_OPTIONS.map((l) => l.id));
const VALID_VERDICTS = new Set(["STOP", "CAUTION", "LOOKS_OK"]);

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
  const cfg = getGeminiConfig();
  return NextResponse.json(
    { configured: cfg.isConfigured, model: cfg.model },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many explanation requests in a short time. Please wait a moment and try again.",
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
      { error: "Content-Type must be application/json.", code: "INVALID_REQUEST" },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 32_000) {
      return NextResponse.json(
        { error: "Request body is too large.", code: "INVALID_REQUEST" },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body.", code: "INVALID_REQUEST" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const report =
    body && typeof body === "object" && "report" in body
      ? ((body as { report: unknown }).report as Partial<RiskReport>)
      : null;
  const langRaw =
    body && typeof body === "object" && "language" in body
      ? String((body as { language: unknown }).language)
      : "en";
  const language: Language = VALID_LANGS.has(langRaw as Language) ? (langRaw as Language) : "en";

  if (
    !report ||
    typeof report !== "object" ||
    !VALID_VERDICTS.has(String(report.verdict)) ||
    typeof report.score !== "number" ||
    !Number.isFinite(report.score) ||
    report.score < 0 ||
    report.score > 100 ||
    !Array.isArray(report.evidence) ||
    !Array.isArray(report.nextSteps)
  ) {
    return NextResponse.json(
      { error: "Invalid RiskReport payload.", code: "INVALID_REQUEST" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await explainReportWithGemini(report as RiskReport, language);
  if (!result.ok) {
    const status =
      result.code === "NOT_CONFIGURED"
        ? 503
        : result.code === "TIMEOUT"
          ? 504
          : 502;
    return NextResponse.json(
      { error: result.message, code: result.code, model: result.model },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      explanation: result.explanation,
      model: result.model,
      latencyMs: result.latencyMs,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
