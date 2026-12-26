import { NextResponse } from "next/server";
import { getGeminiConfig } from "@/lib/ai/gemini";
import { ENGINE_VERSION } from "@/lib/engine";
import { LANGUAGE_OPTIONS } from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const gemini = getGeminiConfig();
  return NextResponse.json(
    {
      ok: true,
      service: "fraud-checker",
      engineVersion: ENGINE_VERSION,
      checkers: 7,
      languages: LANGUAGE_OPTIONS.length,
      integrations: {
        gemini: gemini.isConfigured,
        geminiModel: gemini.model,
        safeBrowsing: Boolean(process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim()),
        hibp: Boolean(process.env.HIBP_API_KEY?.trim()),
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
