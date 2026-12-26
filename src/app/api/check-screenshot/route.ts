import { NextResponse } from "next/server";
import { processScreenshotUpload } from "@/lib/engine/checkers/screenshot";
import {
  createGeminiVisionAdapter,
  hasValidImageMagicBytes,
  MAX_SCREENSHOT_BYTES,
} from "@/lib/engine/checkers/screenshot/vision";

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
  const adapter = createGeminiVisionAdapter();
  return NextResponse.json(
    { visionConfigured: adapter.isConfigured },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many screenshot checks in a short time. Please wait a moment and try again.",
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
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Content-Type must be multipart/form-data.", code: "INVALID_IMAGE" },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_SCREENSHOT_BYTES + 262_144) {
    return NextResponse.json(
      { error: "Upload payload is too large (maximum 5 MB image).", code: "INVALID_IMAGE" },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Send a multipart/form-data upload with image and consent fields.", code: "INVALID_IMAGE" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const consentRaw = formData.get("consent");
  const consent = consentRaw === "true" || consentRaw === "1";
  const file = formData.get("image");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Select a screenshot image (PNG, JPEG or WebP) first.", code: "INVALID_IMAGE" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (file.size > MAX_SCREENSHOT_BYTES) {
    return NextResponse.json(
      { error: "Screenshot is too large (maximum 5 MB).", code: "INVALID_IMAGE" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Image stays strictly in memory for extraction only; never written to disk or logged.
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageMagicBytes(buffer, file.type)) {
    return NextResponse.json(
      { error: "File content does not match a valid PNG, JPEG or WebP image.", code: "INVALID_IMAGE" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  const adapter = createGeminiVisionAdapter();
  const result = await processScreenshotUpload(
    {
      consent,
      image: {
        mimeType: file.type,
        base64Data: buffer.toString("base64"),
        byteLength: buffer.byteLength,
      },
    },
    adapter,
  );

  if (!result.ok) {
    const status =
      result.code === "VISION_NOT_CONFIGURED"
        ? 503
        : result.code === "PROVIDER_ERROR"
          ? 502
          : 400;
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { extractedText: result.extractedText, report: result.report },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
