"use client";

import jsQR from "jsqr";
import { useMemo, useRef, useState } from "react";
import {
  UPI_PIN_WARNING,
  analyzeUpi,
  classifyQrPayload,
  parseUpiIntent,
  type RiskReport,
  type UpiContext,
} from "@/lib/engine";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

interface UpiPanelProps {
  initialInput?: string;
  onInspectWebsite: (url: string) => void;
  onReport: (report: RiskReport) => void;
  onError: (msg: string) => void;
  onClear: () => void;
}

export function UpiPanel({
  initialInput = "",
  onInspectWebsite,
  onReport,
  onError,
  onClear,
}: UpiPanelProps) {
  const [input, setInput] = useState(initialInput);
  const [amount, setAmount] = useState("");
  const [context, setContext] = useState<UpiContext>("unknown");
  const [qrStatus, setQrStatus] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const parsedIntent = useMemo(() => parseUpiIntent(input), [input]);
  const qrClass = useMemo(() => (input.trim() ? classifyQrPayload(input) : null), [input]);

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setQrStatus("Please select an image file (PNG, JPEG or WebP) containing a QR code.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setQrStatus("QR image is too large (maximum 5 MB).");
      return;
    }

    setQrStatus("Decoding QR on this device…");
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = objectUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not read image."));
      });

      const canvas = document.createElement("canvas");
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable in this browser.");

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "attemptBoth",
      });

      if (!decoded?.data) {
        setQrStatus("No readable QR code found in that image. Try a clearer crop or paste the UPI ID.");
        return;
      }

      setInput(decoded.data);
      const classified = classifyQrPayload(decoded.data);
      if (classified.kind === "website") {
        setQrStatus("QR decoded on-device: this contains a website link, not a UPI payment.");
      } else if (classified.kind === "upi") {
        setQrStatus("QR decoded on-device. Review the extracted payment fields below before checking.");
      } else {
        setQrStatus("QR decoded on-device as plain text.");
      }
      onError("");
    } catch {
      setQrStatus("Failed to decode that QR image in the browser.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) {
      onError("Enter a UPI ID, payment link/text, or upload a QR code first.");
      return;
    }
    onError("");
    onReport(analyzeUpi({ input, amount, context }));
  }

  function reset() {
    setInput("");
    setAmount("");
    setContext("unknown");
    setQrStatus("");
    onClear();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-100">
        <strong className="font-bold text-amber-200">Standing rule:</strong> {UPI_PIN_WARNING}
      </div>

      <div>
        <label htmlFor="upi-input" className="text-sm font-semibold text-zinc-200">
          UPI ID, payment text, or <code className="text-zinc-300">upi://pay</code> link
        </label>
        <textarea
          id="upi-input"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. ramesh.kumar@okaxis or upi://pay?pa=shop@okicici&pn=Shop&am=500&tn=Order"
          className={`mt-1.5 block w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 p-3.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
        />
      </div>

      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 p-3.5">
        <label htmlFor="upi-qr-file" className="block text-sm font-semibold text-zinc-200">
          Or upload a QR code image (decoded on this device)
        </label>
        <p className="mt-0.5 text-xs text-zinc-400">
          No image leaves your device — decoding runs locally in your browser using canvas.
        </p>
        <input
          ref={fileRef}
          id="upi-qr-file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => void handleQrUpload(e)}
          className={`mt-2 block w-full text-sm text-zinc-300 file:me-3 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-zinc-800 file:px-4 file:text-sm file:font-semibold file:text-zinc-100 hover:file:bg-zinc-700 ${focusRing}`}
        />
        {qrStatus && <p className="mt-2 text-xs text-amber-200">{qrStatus}</p>}
      </div>

      {parsedIntent && (
        <div className="rounded-xl border border-emerald-500/40 bg-zinc-950 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Decoded UPI payment fields (review before verdict)
          </h3>
          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-zinc-500">Payee address (pa)</dt>
              <dd className="break-all font-mono text-zinc-100">{parsedIntent.pa || "Missing"}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Payee name (pn)</dt>
              <dd className="break-words text-zinc-100">{parsedIntent.pn || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Amount (am)</dt>
              <dd className="font-mono text-zinc-100">
                {parsedIntent.am ? `₹${parsedIntent.am}` : "Not fixed (you enter amount)"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Note (tn)</dt>
              <dd className="break-words text-zinc-100">{parsedIntent.tn || "None"}</dd>
            </div>
          </dl>
        </div>
      )}

      {qrClass?.kind === "website" && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3.5 text-sm text-amber-100">
          <p className="font-semibold">This contains a website link instead of a UPI payment:</p>
          <p className="mt-1 break-all font-mono text-xs text-amber-200">{qrClass.normalizedUrl}</p>
          <button
            type="button"
            onClick={() => onInspectWebsite(qrClass.normalizedUrl)}
            className={`mt-2.5 min-h-10 rounded-lg border border-amber-300/60 bg-amber-400/20 px-4 text-sm font-semibold text-amber-100 hover:bg-amber-400/30 ${focusRing}`}
          >
            Inspect in Website checker
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="upi-amount" className="text-sm font-semibold text-zinc-200">
            Expected amount in ₹ (optional)
          </label>
          <input
            id="upi-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 500"
            className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
        </div>
        <div>
          <label htmlFor="upi-context" className="text-sm font-semibold text-zinc-200">
            Why are you using this UPI / QR?
          </label>
          <select
            id="upi-context"
            value={context}
            onChange={(e) => setContext(e.target.value as UpiContext)}
            className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-base text-zinc-100 focus:border-emerald-500 ${focusRing}`}
          >
            <option value="unknown">Not sure / bare UPI ID</option>
            <option value="paying">Paying someone or a shop</option>
            <option value="refund">Refund / cashback promised</option>
            <option value="prize">Prize / lottery / reward</option>
            <option value="job">Job / task offer</option>
            <option value="loan">Loan approval / processing</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
        <button
          type="submit"
          className={`min-h-14 rounded-xl bg-emerald-500 px-8 text-lg font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-[0.98] ${focusRing}`}
        >
          Check UPI / QR
        </button>
        {(input || amount || context !== "unknown") && (
          <button
            type="button"
            onClick={reset}
            className={`min-h-12 rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 ${focusRing}`}
          >
            Clear
          </button>
        )}
      </div>
    </form>
  );
}
