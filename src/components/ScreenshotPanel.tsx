"use client";

import { useEffect, useRef, useState } from "react";
import {
  ALLOWED_SCREENSHOT_TYPES,
  MAX_SCREENSHOT_BYTES,
  analyzeScreenshotText,
  type RiskReport,
} from "@/lib/engine";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

interface ScreenshotPanelProps {
  onReport: (report: RiskReport) => void;
  onError: (msg: string) => void;
  onClear: () => void;
}

export function ScreenshotPanel({ onReport, onError, onClear }: ScreenshotPanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [visionConfigured, setVisionConfigured] = useState<boolean | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [fallbackText, setFallbackText] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/check-screenshot")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { visionConfigured?: boolean } | null) => {
        if (active) setVisionConfigured(Boolean(data?.visionConfigured));
      })
      .catch(() => {
        if (active) setVisionConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    setNotice("");
    onError("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    if (!picked) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }

    if (!ALLOWED_SCREENSHOT_TYPES.includes(picked.type as (typeof ALLOWED_SCREENSHOT_TYPES)[number])) {
      setFile(null);
      setPreviewUrl(null);
      onError("Unsupported file type. Upload a PNG, JPEG or WebP screenshot.");
      return;
    }

    if (picked.size > MAX_SCREENSHOT_BYTES) {
      setFile(null);
      setPreviewUrl(null);
      onError("Screenshot is too large (maximum 5 MB).");
      return;
    }

    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
  }

  async function handleExtract() {
    if (!file) {
      onError("Upload a screenshot image first.");
      return;
    }
    if (!consent) {
      onError("Tick the consent box before sending the screenshot for text extraction.");
      return;
    }

    onError("");
    setNotice("");
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("consent", "true");
      const res = await fetch("/api/check-screenshot", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as
        | { extractedText?: string; report?: RiskReport; error?: string }
        | null;

      if (!res.ok || !data?.report) {
        setNotice(data?.error ?? `Could not extract text (HTTP ${res.status}). Paste the text below instead.`);
        return;
      }

      if (data.extractedText) setFallbackText(data.extractedText);
      onReport(data.report);
    } catch {
      setNotice("Could not reach the screenshot extraction endpoint. Paste the text below instead.");
    } finally {
      setExtracting(false);
    }
  }

  function handlePasteCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!fallbackText.trim()) {
      onError("Paste the text visible in the screenshot first.");
      return;
    }
    onError("");
    setNotice("");
    onReport(analyzeScreenshotText(fallbackText, "manual_paste"));
  }

  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setConsent(false);
    setFallbackText("");
    setNotice("");
    if (fileRef.current) fileRef.current.value = "";
    onClear();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-zinc-300">
        <strong className="font-semibold text-zinc-100">Privacy notice:</strong> uploaded screenshots are{" "}
        <strong className="text-zinc-100">never stored</strong>. Previews stay in your browser. If AI text extraction
        is configured on the server, the image is sent only after you tick consent below, purely to extract text.
      </div>

      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 p-4">
        <label htmlFor="screenshot-file" className="block text-sm font-semibold text-zinc-200">
          Upload a screenshot (PNG, JPEG or WebP · max 5 MB)
        </label>
        <input
          ref={fileRef}
          id="screenshot-file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className={`mt-2 block w-full text-sm text-zinc-300 file:me-3 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-zinc-800 file:px-4 file:text-sm file:font-semibold file:text-zinc-100 hover:file:bg-zinc-700 ${focusRing}`}
        />

        {previewUrl && (
          <div className="mt-3 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 p-2">
            {/* Local object URL preview only — never uploaded unless consented */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Local screenshot preview"
              className="mx-auto max-h-64 w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        )}

        {visionConfigured === false && (
          <p className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            AI text extraction is not configured yet on this server. We never fake OCR — paste the text from your
            screenshot below to run the exact same message and URL checks locally.
          </p>
        )}

        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-emerald-500"
          />
          <span>
            I consent to sending this image to the server for text extraction only (never stored).
          </span>
        </label>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!file || !consent || extracting}
            onClick={() => void handleExtract()}
            className={`min-h-12 rounded-xl border border-emerald-500/60 bg-emerald-500/15 px-5 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
          >
            {extracting ? "Extracting text…" : "Extract text with AI"}
          </button>
          {(file || fallbackText) && (
            <button
              type="button"
              onClick={reset}
              className={`min-h-12 rounded-xl border border-zinc-700 px-4 text-sm font-medium text-zinc-300 hover:bg-zinc-800 ${focusRing}`}
            >
              Clear
            </button>
          )}
        </div>

        {notice && (
          <p role="status" className="mt-3 text-sm text-amber-200">
            {notice}
          </p>
        )}
      </div>

      <form onSubmit={handlePasteCheck} className="space-y-3 border-t border-zinc-800 pt-4">
        <label htmlFor="screenshot-paste-text" className="block text-sm font-semibold text-zinc-200">
          Or paste the text from the screenshot (runs locally through the same engine &amp; link rules)
        </label>
        <textarea
          id="screenshot-paste-text"
          rows={5}
          value={fallbackText}
          onChange={(e) => setFallbackText(e.target.value)}
          placeholder="Type or paste what the screenshot says, including any link or UPI ID…"
          className={`block w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 p-3.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
        />
        <button
          type="submit"
          className={`min-h-14 rounded-xl bg-emerald-500 px-8 text-lg font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-[0.98] ${focusRing}`}
        >
          Check screenshot text
        </button>
      </form>
    </div>
  );
}
