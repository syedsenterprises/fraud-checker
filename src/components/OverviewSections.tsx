import Link from "next/link";
import { SCAM_GUIDES } from "@/lib/guides";
import { LANGUAGE_OPTIONS } from "@/lib/i18n";
import { FaqSection } from "./FaqSection";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

const STEPS = [
  {
    num: "1",
    title: "Paste or upload",
    body: "Drop in a suspicious message, link, UPI ID, QR image, app link, call summary, or screenshot.",
  },
  {
    num: "2",
    title: "Rules decide",
    body: "Our deterministic rule engine checks known scam patterns, brand look-alikes, permissions, and safety signals to produce STOP, CAUTION, or LOOKS OK.",
  },
  {
    num: "3",
    title: "Act with clarity",
    body: "Read plain-language evidence (with optional Gemini explanation in your language) and follow immediate next steps including 1930 reporting.",
  },
];

const CHECKERS = [
  { name: "Message / Social", note: "On-device English & Hinglish scam rules with negation awareness." },
  { name: "Website", note: "SSRF-hardened server inspection: redirects, TLS, RDAP domain age, DNS, forms." },
  { name: "App", note: "Store domain checks, package parsing, brand impersonation, permission combos." },
  { name: "Call", note: "Guided hard-STOP rules, message-engine notes, Indian number format context." },
  { name: "UPI / QR", note: "On-device jsQR decode, pa/pn/am/tn preview, refund-trap & mismatch alerts." },
  { name: "Screenshot", note: "Consent-gated Gemini text extraction (never stored) + manual paste fallback." },
  { name: "Privacy Shield", note: "Incident mode, email/HIBP adapter, k-anonymity password check, ID safety guides." },
];

const PROMISES = [
  "Rules decide, Gemini explains — AI never changes the verdict or invents evidence.",
  "Never claims anything is guaranteed safe and marks unavailable external lookups as 'not checked'.",
  "No full Aadhaar, PAN, passport, voter ID, or driving licence input exists anywhere.",
  "Messages, passwords, screenshots, and checked URLs are never stored.",
];

export function OverviewSections() {
  return (
    <div className="mt-14 space-y-10 border-t border-zinc-800 pt-10">
      <section aria-labelledby="how-it-works-heading">
        <h2 id="how-it-works-heading" className="text-lg font-bold text-zinc-100">
          How it works in 3 steps
        </h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.num} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-300">
                {s.num}
              </span>
              <h3 className="mt-2 font-semibold text-zinc-100">{s.title}</h3>
              <p className="mt-1 text-sm text-zinc-400">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="checkers-heading">
        <h2 id="checkers-heading" className="text-lg font-bold text-zinc-100">
          7 checkers in one place
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CHECKERS.map((c) => (
            <li key={c.name} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <h3 className="font-semibold text-emerald-300">{c.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{c.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="languages-heading">
        <h2 id="languages-heading" className="text-lg font-bold text-zinc-100">
          14 languages (including Urdu RTL)
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Core UI, verdicts, share summaries, read-aloud tags, and optional Gemini explanations work across 14
          options. Evidence rule titles remain English with localised guidance.
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {LANGUAGE_OPTIONS.map((l) => (
            <li
              key={l.id}
              className="rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
            >
              {l.nativeLabel}
              {l.nativeLabel !== l.englishLabel ? (
                <span className="text-zinc-500"> · {l.englishLabel}</span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="promises-heading">
        <h2 id="promises-heading" className="text-lg font-bold text-zinc-100">
          Honesty and privacy promises
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 ps-5 text-sm text-zinc-300">
          {PROMISES.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="guides-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="guides-heading" className="text-lg font-bold text-zinc-100">
            India scam safety guides
          </h2>
          <Link href="/about" className={`text-xs font-semibold text-emerald-300 underline hover:text-emerald-200 ${focusRing}`}>
            Methodology &amp; honest limits →
          </Link>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {SCAM_GUIDES.map((g) => (
            <li key={g.slug} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <Link
                href={`/guides/${g.slug}`}
                className={`font-semibold text-emerald-300 underline hover:text-emerald-200 ${focusRing}`}
              >
                {g.shortTitle}
              </Link>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">{g.directAnswer}</p>
            </li>
          ))}
        </ul>
      </section>

      <FaqSection id="home-faq-heading" />

      <section
        aria-labelledby="report-now-heading"
        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
      >
        <h2 id="report-now-heading" className="text-lg font-bold text-zinc-100">
          Already targeted or lost money?
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Act quickly. Reporting in the first hours improves the chance of freezing stolen funds.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="tel:1930"
            className={`inline-flex min-h-12 items-center rounded-xl bg-red-500 px-5 text-sm font-bold text-white hover:bg-red-400 ${focusRing}`}
          >
            Call 1930
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-12 items-center rounded-xl border border-zinc-600 px-5 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 ${focusRing}`}
          >
            cybercrime.gov.in
          </a>
          <a
            href="https://sancharsaathi.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-12 items-center rounded-xl border border-zinc-700 px-5 text-sm font-semibold text-zinc-200 hover:bg-zinc-800 ${focusRing}`}
          >
            Sanchar Saathi (Chakshu)
          </a>
        </div>
      </section>
    </div>
  );
}
