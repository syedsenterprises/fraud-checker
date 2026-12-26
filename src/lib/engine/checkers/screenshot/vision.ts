import { extractTextWithGeminiVision } from "../../../ai/gemini";

export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export interface VisionImageInput {
  mimeType: string;
  base64Data: string;
  byteLength: number;
}

export type VisionExtractResult =
  | { ok: true; text: string; provider: string }
  | {
      ok: false;
      code: "VISION_NOT_CONFIGURED" | "CONSENT_REQUIRED" | "INVALID_IMAGE" | "PROVIDER_ERROR";
      message: string;
    };

export interface VisionAdapter {
  readonly isConfigured: boolean;
  readonly providerName: string;
  extractText(image: VisionImageInput): Promise<VisionExtractResult>;
}

export function hasValidImageMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  const norm = mimeType.trim().toLowerCase();
  if (norm === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (norm === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (norm === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50 // P
    );
  }
  return false;
}

export function validateScreenshotMeta(meta: {
  mimeType: string;
  byteLength: number;
}): { ok: true } | { ok: false; message: string } {
  const normalizedType = meta.mimeType.trim().toLowerCase();
  if (!ALLOWED_SCREENSHOT_TYPES.includes(normalizedType as (typeof ALLOWED_SCREENSHOT_TYPES)[number])) {
    return {
      ok: false,
      message: "Unsupported image type. Upload a PNG, JPEG or WebP screenshot.",
    };
  }
  if (!Number.isFinite(meta.byteLength) || meta.byteLength <= 0) {
    return { ok: false, message: "The uploaded image appears to be empty." };
  }
  if (meta.byteLength > MAX_SCREENSHOT_BYTES) {
    return {
      ok: false,
      message: "Screenshot is too large (maximum 5 MB).",
    };
  }
  return { ok: true };
}

export type VisionTransport = (image: VisionImageInput, apiKey: string) => Promise<string>;

/**
 * Vision adapter wired to Gemini server-side text extraction (no image storage).
 * Accepts an optional injectable transport for offline unit testing.
 */
export function createGeminiVisionAdapter(
  apiKey: string | undefined = process.env.GEMINI_API_KEY,
  transport?: VisionTransport,
): VisionAdapter {
  const trimmedKey = apiKey?.trim() ?? "";
  const isConfigured = trimmedKey.length > 0;

  return {
    isConfigured,
    providerName: "gemini-vision",
    async extractText(image: VisionImageInput): Promise<VisionExtractResult> {
      if (!isConfigured) {
        return {
          ok: false,
          code: "VISION_NOT_CONFIGURED",
          message:
            "AI text extraction is not configured yet (no GEMINI_API_KEY on the server). Paste the text from your screenshot below to check it with the same engine.",
        };
      }

      const valid = validateScreenshotMeta(image);
      if (!valid.ok) {
        return { ok: false, code: "INVALID_IMAGE", message: valid.message };
      }

      try {
        const text = transport
          ? await transport(image, trimmedKey)
          : await extractTextWithGeminiVision(image, trimmedKey);
        return { ok: true, text: text.trim(), provider: "gemini-vision" };
      } catch (err) {
        const raw = err instanceof Error ? err.message : "Text extraction failed.";
        const safeMsg = trimmedKey ? raw.split(trimmedKey).join("[REDACTED]") : raw;
        return {
          ok: false,
          code: "PROVIDER_ERROR",
          message: `Text extraction failed: ${safeMsg}`,
        };
      }
    },
  };
}
