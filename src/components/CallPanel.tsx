"use client";

import { useState } from "react";
import { analyzeCall, type ClaimedAuthority, type RiskReport } from "@/lib/engine";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

interface CallPanelProps {
  initialPhone?: string;
  onReport: (report: RiskReport) => void;
  onError: (msg: string) => void;
  onClear: () => void;
}

const CALL_QUESTIONS = [
  { key: "askedForOtpPinCvv", label: "Asked for OTP, PIN or CVV?" },
  { key: "askedToInstallOrShareScreen", label: "Asked to install an app or share your screen?" },
  { key: "threatenedArrestOrLegal", label: "Threatened arrest, account closure or legal action?" },
  { key: "toldToStayOnCallOrSecret", label: "Told you to stay on the call and not tell anyone?" },
  { key: "askedSafeAccountOrFee", label: 'Asked to transfer money to a "safe account" or pay a fee?' },
] as const;

type BoolKey = (typeof CALL_QUESTIONS)[number]["key"];

export function CallPanel({ initialPhone = "", onReport, onError, onClear }: CallPanelProps) {
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [transcript, setTranscript] = useState("");
  const [answers, setAnswers] = useState<Record<BoolKey, boolean>>({
    askedForOtpPinCvv: false,
    askedToInstallOrShareScreen: false,
    threatenedArrestOrLegal: false,
    toldToStayOnCallOrSecret: false,
    askedSafeAccountOrFee: false,
  });
  const [claimedAuthority, setClaimedAuthority] = useState<ClaimedAuthority>("");

  function toggleAnswer(key: BoolKey, val: boolean) {
    setAnswers((prev) => ({ ...prev, [key]: val }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const anyAnswer = Object.values(answers).some(Boolean) || Boolean(claimedAuthority);
    if (!phoneNumber.trim() && !transcript.trim() && !anyAnswer) {
      onError("Enter the caller number, what they said, or answer at least one question.");
      return;
    }
    onError("");
    onReport(
      analyzeCall({
        phoneNumber,
        transcript,
        ...answers,
        claimedAuthority,
      }),
    );
  }

  function reset() {
    setPhoneNumber("");
    setTranscript("");
    setAnswers({
      askedForOtpPinCvv: false,
      askedToInstallOrShareScreen: false,
      threatenedArrestOrLegal: false,
      toldToStayOnCallOrSecret: false,
      askedSafeAccountOrFee: false,
    });
    setClaimedAuthority("");
    onClear();
  }

  const hasContent = Boolean(
    phoneNumber || transcript || claimedAuthority || Object.values(answers).some(Boolean),
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-zinc-300">
        <span className="font-semibold text-zinc-100">Privacy &amp; limits:</span> checked entirely on this device.
        Number format is context only — we do not access Truecaller or any private caller database.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="call-number" className="text-sm font-semibold text-zinc-200">
            Caller number (optional)
          </label>
          <input
            id="call-number"
            type="tel"
            inputMode="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="e.g. +91 98765 43210 or 140..."
            className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
        </div>
        <div>
          <label htmlFor="call-authority" className="text-sm font-semibold text-zinc-200">
            Who did they claim to be?
          </label>
          <select
            id="call-authority"
            value={claimedAuthority}
            onChange={(e) => setClaimedAuthority(e.target.value as ClaimedAuthority)}
            className={`mt-1.5 block min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-base text-zinc-100 focus:border-emerald-500 ${focusRing}`}
          >
            <option value="">None / not sure</option>
            <option value="bank">Bank / UPI support</option>
            <option value="police">Police / CBI / ED / Court</option>
            <option value="courier">Courier / Customs</option>
            <option value="telecom">Telecom / TRAI</option>
            <option value="family_emergency">Family emergency</option>
            <option value="other">Other organisation</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="call-transcript" className="text-sm font-semibold text-zinc-200">
          What did the caller say? (optional — checked with the message engine)
        </label>
        <textarea
          id="call-transcript"
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="e.g. “Your FedEx parcel has illegal items, stay on the video call…”"
          className={`mt-1.5 block w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 p-3.5 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-zinc-200">Quick yes / no check</legend>
        {CALL_QUESTIONS.map((q) => (
          <div
            key={q.key}
            className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="text-sm text-zinc-200">{q.label}</span>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                aria-pressed={answers[q.key]}
                onClick={() => toggleAnswer(q.key, true)}
                className={`min-h-10 min-w-16 rounded-lg border px-3 text-sm font-semibold transition-colors ${focusRing} ${
                  answers[q.key]
                    ? "border-red-500/70 bg-red-500/20 text-red-200"
                    : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                aria-pressed={!answers[q.key]}
                onClick={() => toggleAnswer(q.key, false)}
                className={`min-h-10 min-w-16 rounded-lg border px-3 text-sm font-semibold transition-colors ${focusRing} ${
                  !answers[q.key]
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                    : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                }`}
              >
                No
              </button>
            </div>
          </div>
        ))}
      </fieldset>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
        <button
          type="submit"
          className={`min-h-14 rounded-xl bg-emerald-500 px-8 text-lg font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-[0.98] ${focusRing}`}
        >
          Check call
        </button>
        {hasContent && (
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
