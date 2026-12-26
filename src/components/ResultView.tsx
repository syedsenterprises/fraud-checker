"use client";

import { useEffect, useState } from "react";
import type { ExtractedEntities, RiskReport, SourceStatus, Verdict } from "@/lib/engine";
import { I18N, getElderModeClasses, getLanguageMeta, type Language } from "@/lib/i18n";
import { buildShareSummary } from "@/lib/summary";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

const STYLE: Record<Verdict, { text: string; ring: string; bar: string }> = {
  STOP: {
    text: "text-red-400",
    ring: "border-red-500/50 bg-red-500/10",
    bar: "bg-red-500",
  },
  CAUTION: {
    text: "text-amber-300",
    ring: "border-amber-400/50 bg-amber-400/10",
    bar: "bg-amber-400",
  },
  LOOKS_OK: {
    text: "text-emerald-400",
    ring: "border-emerald-500/50 bg-emerald-500/10",
    bar: "bg-emerald-500",
  },
};

const SOURCE_BADGE: Record<SourceStatus["status"], { label: string; cls: string }> = {
  checked: { label: "Checked", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  not_checked: { label: "Not checked", cls: "border-zinc-700 bg-zinc-800/80 text-zinc-300" },
  failed: { label: "Unavailable", cls: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
};

const ENTITY_LABELS: [keyof ExtractedEntities, string][] = [
  ["urls", "Links"],
  ["phones", "Phone numbers"],
  ["upiIds", "UPI IDs"],
  ["emails", "Emails"],
  ["amounts", "Amounts"],
  ["deadlines", "Deadlines"],
];

function formatCheckedTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

interface ResultViewProps {
  report: RiskReport;
  language?: Language;
  elderMode?: boolean;
  aiConfigured?: boolean | null;
}

export function ResultView({
  report: r,
  language = "en",
  elderMode = false,
  aiConfigured = null,
}: ResultViewProps) {
  const [copied, setCopied] = useState("");
  const [aiText, setAiText] = useState("");
  const [aiMeta, setAiMeta] = useState<{ model?: string; latencyMs?: number } | null>(null);
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechSupported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );

  const t = I18N[language];
  const elder = getElderModeClasses(elderMode);
  const s = STYLE[r.verdict];
  const summary = buildShareSummary(r, language);
  const rawTotal = r.evidence.reduce((n, e) => n + e.points, 0);
  const riskRuleCount = r.evidence.filter((e) => e.points > 0 || e.forcesStop).length;
  const entities = ENTITY_LABELS.filter(([k]) => r.entities[k].length > 0);
  const facts = r.siteFacts;
  const visibleSteps = elderMode ? r.nextSteps.slice(0, 3) : r.nextSteps;
  const verdictSub = elderMode ? t.elderVerdictSub[r.verdict] : t.verdictSub[r.verdict];
  const speechLang = getLanguageMeta(language).speechLang;
  const [hasVoiceForLang, setHasVoiceForLang] = useState<boolean>(true);

  useEffect(() => {
    if (!speechSupported) return;
    const checkVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length === 0) {
        // Voices haven't populated yet in some browsers; keep enabled until loaded.
        setHasVoiceForLang(true);
        return;
      }
      const prefix = speechLang.split("-")[0].toLowerCase();
      setHasVoiceForLang(voices.some((v) => v.lang.toLowerCase().startsWith(prefix)));
    };
    checkVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", checkVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", checkVoices);
    };
  }, [speechSupported, speechLang]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [r, language]);

  async function requestAiExplanation() {
    if (aiConfigured === false) {
      setAiError(t.messages.aiUnavailableNoKey);
      return;
    }
    setAiLoading(true);
    setAiError("");
    setAiText("");
    setAiMeta(null);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report: r, language }),
      });
      const data = (await res.json().catch(() => null)) as
        | { explanation?: string; model?: string; latencyMs?: number; error?: string }
        | null;
      if (!res.ok || !data?.explanation) {
        setAiError(data?.error ?? t.messages.aiUnavailableError);
        return;
      }
      setAiText(data.explanation);
      setAiMeta({ model: data.model, latencyMs: data.latencyMs });
    } catch {
      setAiError(t.messages.aiUnavailableError);
    } finally {
      setAiLoading(false);
    }
  }

  function handleReadAloud() {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    const parts = [
      `${t.headings.verdict}: ${t.verdictLabel[r.verdict]}.`,
      `${t.headings.riskScore}: ${r.score} / 100.`,
      verdictSub,
      aiText || r.scammerGoal,
      `${t.headings.nextSteps}:`,
      ...visibleSteps,
    ];
    const utter = new SpeechSynthesisUtterance(parts.join(" "));
    utter.lang = speechLang;
    utter.rate = elderMode ? 0.9 : 1;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  function handleStopReading() {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(t.messages.copied);
    } catch {
      setCopied(t.messages.copyFailed);
    }
  }

  return (
    <div className="animate-rise mt-8 space-y-4">
      <section className={`rounded-2xl border-2 p-5 sm:p-7 ${s.ring}`} aria-labelledby="verdict-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-full">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
              {t.headings.verdict}
            </p>
            <h2
              id="verdict-heading"
              className={`mt-1 ${elder.verdictHeading} break-words font-black tracking-tight ${s.text}`}
            >
              {t.verdictLabel[r.verdict]}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {speechSupported && hasVoiceForLang ? (
              speaking ? (
                <button
                  type="button"
                  onClick={handleStopReading}
                  className={`${elder.touchTarget} rounded-xl border border-amber-400/70 bg-amber-400/15 px-4 text-sm font-semibold text-amber-200 hover:bg-amber-400/25 ${focusRing}`}
                >
                  {t.buttons.stopReading}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleReadAloud}
                  className={`${elder.touchTarget} rounded-xl border border-zinc-600 bg-zinc-950/70 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 ${focusRing}`}
                >
                  {t.buttons.readAloud}
                </button>
              )
            ) : (
              <span className="inline-flex min-h-10 items-center rounded-xl border border-zinc-800 px-3 text-xs text-zinc-400">
                {t.messages.readAloudUnavailable}
              </span>
            )}
          </div>
        </div>

        <p className={`mt-2 ${elderMode ? "text-lg sm:text-xl" : "text-base sm:text-lg"} text-zinc-200`}>
          {verdictSub}
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="flex flex-wrap items-center gap-2 text-zinc-400">
                {t.headings.riskScore}
                {r.forcedStopBy.length > 0 && (
                  <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-red-200">
                    {t.headings.hardRuleStop}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-mono text-2xl font-bold text-zinc-100">
                {r.score}
                <span className="text-sm text-zinc-500">/100</span>
              </span>
            </div>
            <div
              className="mt-2 h-3 w-full overflow-hidden rounded-full bg-zinc-800"
              role="meter"
              aria-label={t.headings.riskScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={r.score}
            >
              <div className={`h-full origin-left rounded-full ${s.bar}`} style={{ width: `${Math.max(r.score, 2)}%` }} />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-1">
            <div>
              <dt className="text-zinc-400">{t.headings.confidence}</dt>
              <dd className="font-semibold capitalize text-zinc-100">{r.confidence}</dd>
            </div>
            <div>
              <dt className="text-zinc-400">{t.headings.scamType}</dt>
              <dd className="font-semibold text-zinc-100">{r.categoryLabel}</dd>
            </div>
          </dl>
        </div>

        {r.forcedStopBy.length > 0 && (
          <p className="mt-4 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-200">
            {t.headings.hardRuleStop} (90/100 floor):{" "}
            {r.evidence
              .filter((e) => e.forcesStop)
              .map((e) => e.title)
              .join("; ")}
            .
          </p>
        )}
      </section>

      {/* AI explanation layer — strictly separate from deterministic verdict */}
      <Card title={t.headings.aiExplanation}>
        {aiText ? (
          <div className="space-y-2">
            <p className={`whitespace-pre-line ${elder.bodyText} text-zinc-100`}>{aiText}</p>
            {aiMeta?.model && (
              <p className="text-xs text-zinc-500">
                Model: {aiMeta.model}
                {typeof aiMeta.latencyMs === "number" ? ` · ${aiMeta.latencyMs} ms` : ""}
              </p>
            )}
          </div>
        ) : aiConfigured === false ? (
          <p className="text-sm text-amber-200">{t.messages.aiUnavailableNoKey}</p>
        ) : (
          <div className="space-y-2">
            {aiError && <p className="text-sm text-amber-200">{aiError}</p>}
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void requestAiExplanation()}
              className={`${elder.touchTarget} rounded-xl border border-emerald-500/60 bg-emerald-500/10 px-4 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60 ${focusRing}`}
            >
              {aiLoading ? t.buttons.explaining : t.buttons.explainWithAi}
            </button>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t.headings.scammerGoal}>
          <p className={`${elder.bodyText} text-zinc-200`}>{r.scammerGoal}</p>
        </Card>
        <Card title={t.headings.nextSteps}>
          <ol className={`list-decimal space-y-2 ps-5 ${elder.bodyText} text-zinc-200 marker:text-zinc-500`}>
            {visibleSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {elderMode && r.nextSteps.length > 3 && (
            <p className="mt-2 text-xs text-zinc-400">{t.messages.elderSimpleStepsNote}</p>
          )}
        </Card>
      </div>

      {facts && (
        <Card title="Site facts">
          {facts.fetchError && (
            <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200">
              <p className="font-semibold">Fetch status: {facts.fetchError.code.replace(/_/g, " ")}</p>
              <p className="mt-0.5 text-amber-100/90">{facts.fetchError.message}</p>
            </div>
          )}
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-zinc-500">Final URL</dt>
              <dd className="mt-1 break-all font-mono text-xs text-zinc-200">
                {facts.finalUrl ?? facts.submittedUrl}
                {facts.httpStatus !== null && (
                  <span className="ms-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-300">
                    HTTP {facts.httpStatus}
                  </span>
                )}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-zinc-500">Page title</dt>
              <dd className="mt-1 break-words text-zinc-200">{facts.pageTitle || "Unavailable"}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-zinc-500">Domain age &amp; registrar</dt>
              <dd className="mt-1 text-zinc-200">
                {facts.domainAgeDays !== null
                  ? `${facts.domainAgeDays} days (registered ${facts.registeredAt?.slice(0, 10) ?? "unknown"})`
                  : "Unavailable"}
                {facts.registrar ? ` · ${facts.registrar}` : ""}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-zinc-500">TLS certificate</dt>
              <dd className="mt-1 break-words text-zinc-200">
                {facts.tlsIssuer || facts.tlsValidTo
                  ? `${facts.tlsIssuer ?? "Unknown issuer"}${
                      facts.tlsDaysRemaining !== null ? ` · ${facts.tlsDaysRemaining} days remaining` : ""
                    }${facts.tlsValidTo ? ` (until ${facts.tlsValidTo.slice(0, 10)})` : ""}`
                  : "Not HTTPS or unavailable"}
              </dd>
            </div>
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs text-zinc-500">Redirect chain ({facts.redirectChain.length || 1} hop)</dt>
              <dd className="mt-1">
                {facts.redirectChain.length <= 1 ? (
                  <span className="text-zinc-300">No redirects</span>
                ) : (
                  <ol className="space-y-1">
                    {facts.redirectChain.map((hop, idx) => (
                      <li key={`${idx}-${hop}`} className="break-all font-mono text-xs text-zinc-300">
                        {idx + 1}. {hop}
                      </li>
                    ))}
                  </ol>
                )}
              </dd>
            </div>
            {facts.dnsRecords && (
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-xs text-zinc-500">DNS context</dt>
                <dd className="mt-1 break-words text-xs text-zinc-300">
                  A: {facts.dnsRecords.a.length} · AAAA: {facts.dnsRecords.aaaa.length} · MX:{" "}
                  {facts.dnsRecords.mx.length} · NS: {facts.dnsRecords.ns.length} · SPF:{" "}
                  {facts.dnsRecords.hasSpf ? "yes" : "no"} · DMARC: {facts.dnsRecords.hasDmarc ? "yes" : "no"}
                </dd>
              </div>
            )}
          </dl>
        </Card>
      )}

      {r.sources && r.sources.length > 0 && (
        <Card title={t.headings.sourcesChecked}>
          <ul className="space-y-2.5 text-sm">
            {r.sources.map((src) => {
              const badge = SOURCE_BADGE[src.status];
              const timeStr = formatCheckedTime(src.checkedAt);
              return (
                <li
                  key={src.name}
                  className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-100">{src.name}</p>
                    {(src.detail || timeStr) && (
                      <p className="break-words text-xs text-zinc-400">
                        {src.detail}
                        {src.detail && timeStr ? " · " : ""}
                        {timeStr}
                      </p>
                    )}
                  </div>
                  <span className={`w-fit shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                    {badge.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title={`${t.headings.scoreBreakdown} · ${riskRuleCount}`}>
        {r.evidence.length === 0 ? (
          <p className="text-zinc-300">{t.messages.noRulesMatched}</p>
        ) : (
          <>
            <ul className="space-y-4">
              {r.evidence.map((e) => {
                const timeStr = formatCheckedTime(e.checkedAt);
                const isContext = e.points === 0 && !e.forcesStop;
                return (
                  <li key={e.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="min-w-0 break-words font-semibold text-zinc-100">
                        {e.title}
                        {e.forcesStop && (
                          <span className="ms-2 inline-block rounded bg-red-500/20 px-1.5 py-0.5 align-middle text-[11px] font-bold uppercase text-red-300">
                            {t.headings.hardRuleStop}
                          </span>
                        )}
                      </h4>
                      <span
                        className={`shrink-0 font-mono text-lg font-bold ${
                          isContext ? "text-xs uppercase tracking-wider text-emerald-300" : "text-zinc-100"
                        }`}
                      >
                        {isContext ? "Context (0)" : `+${e.points}`}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-400">{e.explanation}</p>
                    {(e.source || timeStr) && (
                      <p className="mt-1.5 text-xs text-zinc-500">
                        Source: {e.source ?? "Engine"}
                        {timeStr ? ` · Checked ${timeStr}` : ""}
                      </p>
                    )}
                    {e.matchedText.length > 0 && (
                      <>
                        <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                          {r.checker === "message" ? "Found in your text" : "Observed evidence"}
                        </p>
                        <ul className="mt-1 flex flex-wrap gap-2">
                          {e.matchedText.map((m) => (
                            <li
                              key={m}
                              dir="auto"
                              className="max-w-full break-all rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs text-zinc-200"
                            >
                              “{m}”
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-end text-sm text-zinc-400">
              Total {rawTotal} point{rawTotal === 1 ? "" : "s"}
              {r.forcedStopBy.length > 0 && rawTotal < r.score
                ? ` → floored at ${r.score} (${t.headings.hardRuleStop})`
                : rawTotal > 100
                  ? " → capped at 100"
                  : ""}
            </p>
          </>
        )}
      </Card>

      {entities.length > 0 && (
        <Card title={t.headings.detailsSpotted}>
          <dl className="grid gap-3 sm:grid-cols-2">
            {entities.map(([k, label]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-zinc-500">{label}</dt>
                <dd className="mt-1 flex flex-wrap gap-2">
                  {r.entities[k].map((v) => (
                    <span
                      key={v}
                      className="max-w-full break-all rounded-md bg-zinc-800 px-2 py-1 font-mono text-xs text-zinc-200"
                    >
                      {v}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      <Card title={t.headings.reportAndShare}>
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href="tel:1930"
            className={`flex min-h-14 items-center justify-center rounded-xl bg-red-500 px-4 text-center font-bold text-white hover:bg-red-400 ${focusRing}`}
          >
            {t.buttons.call1930}
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className={`flex min-h-14 items-center justify-center rounded-xl border border-zinc-600 px-4 text-center font-semibold text-zinc-100 hover:bg-zinc-800 ${focusRing}`}
          >
            {t.buttons.reportCybercrime}
          </a>
          <button
            type="button"
            onClick={copy}
            className={`${elder.touchTarget} rounded-xl border border-zinc-700 px-4 font-medium text-zinc-200 hover:bg-zinc-800 ${focusRing}`}
          >
            {t.buttons.copySummary}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(summary)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex ${elder.touchTarget} items-center justify-center rounded-xl border border-emerald-600/60 px-4 font-medium text-emerald-300 hover:bg-emerald-500/10 ${focusRing}`}
          >
            {t.buttons.shareWhatsApp}
          </a>
        </div>
        <p className="mt-3 text-xs text-zinc-500" aria-live="polite">
          {copied || `${t.messages.shareWithheld} ${r.checker}.`}
        </p>
      </Card>
    </div>
  );
}
