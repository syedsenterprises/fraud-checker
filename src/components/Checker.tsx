"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { analyze, detectInputKind, type CheckerKind, type RiskReport } from "@/lib/engine";
import { MAX_URL_LENGTH } from "@/lib/engine/checkers/website/urlChecks";
import {
  I18N,
  LANGUAGE_OPTIONS,
  getElderModeClasses,
  getLanguageDirection,
  type Language,
} from "@/lib/i18n";
import { MODES } from "@/lib/modes";
import {
  PRIVACY_SUMMARY_BY_LANG,
  getClientElderSnapshot,
  getClientLanguageSnapshot,
  getServerElderSnapshot,
  getServerLanguageSnapshot,
  subscribePreferences,
  writeLocalElderMode,
  writeLocalLanguage,
} from "@/lib/preferences";
import { SAMPLE_CASES, WEBSITE_SAMPLES } from "@/lib/samples";
import { AppPanel } from "./AppPanel";
import { BackToTop } from "./BackToTop";
import { CallPanel } from "./CallPanel";
import { OverviewSections } from "./OverviewSections";
import { PrivacyPanel } from "./PrivacyPanel";
import { PwaControls } from "./PwaControls";
import { ResultView } from "./ResultView";
import { ScreenshotPanel } from "./ScreenshotPanel";
import { SiteFooter } from "./SiteFooter";
import { UpiPanel } from "./UpiPanel";

const MAX_CHARS = 10000;
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

export function Checker() {
  const [activeKind, setActiveKind] = useState<CheckerKind>("message");
  const language = useSyncExternalStore(
    subscribePreferences,
    getClientLanguageSnapshot,
    getServerLanguageSnapshot,
  );
  const elderMode = useSyncExternalStore(
    subscribePreferences,
    getClientElderSnapshot,
    getServerElderSnapshot,
  );
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  const [text, setText] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [seedCallPhone, setSeedCallPhone] = useState("");
  const [seedUpiInput, setSeedUpiInput] = useState("");
  const [panelSeedKey, setPanelSeedKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<RiskReport | null>(null);
  const [error, setError] = useState("");
  const [runId, setRunId] = useState(0);
  const resultRef = useRef<HTMLElement>(null);
  const tabListRef = useRef<HTMLDivElement>(null);

  const t = I18N[language];
  const privacySummary = PRIVACY_SUMMARY_BY_LANG[language];
  const langDir = getLanguageDirection(language);
  const elder = getElderModeClasses(elderMode);
  const detectedInMessage = activeKind === "message" ? detectInputKind(text) : "message";

  useEffect(() => {
    let active = true;
    fetch("/api/explain")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (active) setAiConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (active) setAiConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-scroll active tab into view when the mobile tab strip overflows horizontally
  useEffect(() => {
    const list = tabListRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const activeTab = document.getElementById(`tab-${activeKind}`);
    if (!activeTab) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    activeTab.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [activeKind]);

  function focusResult() {
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      resultRef.current?.focus({ preventScroll: true });
    });
  }

  function showReport(next: RiskReport) {
    setError("");
    setReport(next);
    setRunId((n) => n + 1);
    focusResult();
  }

  function runMessage(value: string) {
    if (!value.trim()) {
      setError("Paste a message, social post or link first.");
      setReport(null);
      return;
    }
    showReport(analyze({ kind: "message", text: value }));
  }

  async function runWebsite(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Enter a website URL or domain first.");
      setReport(null);
      return;
    }
    if (trimmed.length > MAX_URL_LENGTH) {
      setError(`URL is too long (maximum ${MAX_URL_LENGTH} characters).`);
      setReport(null);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/check-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as RiskReport | { error?: string } | null;
      if (!res.ok || !data || !("verdict" in data)) {
        const msg =
          data && "error" in data && typeof data.error === "string"
            ? data.error
            : `Website check failed (HTTP ${res.status}).`;
        setError(msg);
        setReport(null);
        return;
      }
      showReport(data);
    } catch {
      setError("Could not reach the Website checker service. Please try again.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  function switchTab(kind: CheckerKind) {
    if (kind === activeKind) return;
    setActiveKind(kind);
    setError("");
    setReport(null);
  }

  function jumpToWebsite(url: string) {
    setWebsiteUrl(url);
    setActiveKind("website");
    setError("");
    setReport(null);
    void runWebsite(url);
  }

  function clearResult() {
    setError("");
    setReport(null);
  }

  return (
    <div dir={langDir} className={`mx-auto w-full max-w-4xl px-4 pb-20 pt-4 sm:px-6 sm:pb-16 sm:pt-10 ${elder.wrapper}`}>
      <header className="flex flex-col gap-3 sm:gap-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex items-center gap-3">
            <svg aria-hidden="true" viewBox="0 0 32 32" className="size-9 shrink-0 sm:size-10">
              <path
                d="M16 3l11 4.4v7.7c0 7-4.7 12.5-11 14.4C9.7 27.6 5 22.1 5 15.1V7.4z"
                fill="rgb(16 185 129 / 0.12)"
                stroke="#10b981"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M11 16l3.5 3.5L21 13"
                fill="none"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight sm:text-3xl">{t.appName}</h1>
              <p className="text-xs text-zinc-400 sm:text-sm">{t.byline}</p>
            </div>
          </div>

          {/* Language picker (14 options, native scripts) & Elder Mode toggle (local state only) */}
          <div className="flex w-full flex-nowrap items-center gap-2 sm:w-auto sm:flex-wrap">
            <label htmlFor="language-select" className="sr-only">
              {t.languageLabel}
            </label>
            <select
              id="language-select"
              value={language}
              onChange={(e) => {
                writeLocalLanguage(e.target.value as Language);
              }}
              aria-label={t.languageLabel}
              className={`min-h-11 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-zinc-100 focus:border-emerald-500 sm:flex-none sm:max-w-full ${focusRing}`}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.nativeLabel === opt.englishLabel
                    ? opt.nativeLabel
                    : `${opt.nativeLabel} · ${opt.englishLabel}`}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={elderMode}
              title={t.elderModeHint}
              onClick={() => writeLocalElderMode(!elderMode)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition-colors sm:px-3.5 ${focusRing} ${
                elderMode
                  ? "border-amber-300 bg-amber-300 text-zinc-950"
                  : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-500"
              }`}
            >
              {t.elderMode}: {elderMode ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        <p className={`${elderMode ? "text-lg sm:text-2xl" : "text-base sm:text-xl"} font-medium text-zinc-200`}>
          {t.taglinePrefix} <span className="font-extrabold text-red-400">{t.taglineStop}</span>.
        </p>
        <PwaControls />
      </header>

      <section
        aria-label="Scam checker"
        className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 shadow-2xl shadow-black/40 sm:mt-6 sm:p-6"
      >
        <div
          ref={tabListRef}
          role="tablist"
          aria-label="What do you want to check?"
          onKeyDown={(e) => {
            const available = MODES.filter((m) => m.available).map((m) => m.kind);
            const idx = available.indexOf(activeKind);
            if (idx === -1) return;
            let next: CheckerKind | undefined;
            if (e.key === "Home") {
              next = available[0];
            } else if (e.key === "End") {
              next = available[available.length - 1];
            } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              const forward = langDir === "rtl" ? e.key === "ArrowLeft" : e.key === "ArrowRight";
              next = available[(idx + (forward ? 1 : -1) + available.length) % available.length];
            } else {
              return;
            }
            e.preventDefault();
            switchTab(next);
            document.getElementById(`tab-${next}`)?.focus();
          }}
          className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0 lg:grid-cols-7"
        >
          {MODES.map((m) => {
            const isSelected = m.kind === activeKind;
            return (
              <button
                key={m.kind}
                type="button"
                role="tab"
                id={`tab-${m.kind}`}
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={m.available ? "checker-panel" : undefined}
                disabled={!m.available}
                onClick={() => {
                  if (m.available) {
                    switchTab(m.kind);
                  }
                }}
                className={`${elder.touchTarget} shrink-0 snap-start whitespace-nowrap rounded-xl border px-3 py-2 text-start text-sm transition-colors sm:whitespace-normal ${focusRing} ${
                  !m.available
                    ? "cursor-not-allowed border-zinc-800 bg-zinc-950/50 text-zinc-400"
                    : isSelected
                      ? "border-emerald-500/70 bg-emerald-500/15 font-semibold text-emerald-300"
                      : "border-zinc-700 bg-zinc-950/80 text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800/80"
                }`}
              >
                <span className="block">{t.tabs[m.kind]}</span>
                {!m.available && <span className="block text-[11px] leading-tight text-zinc-500">{t.comingSoon}</span>}
              </button>
            );
          })}
        </div>

        <div
          id="checker-panel"
          role="tabpanel"
          aria-labelledby={`tab-${activeKind}`}
          aria-busy={loading}
          className="mt-5"
        >
          {activeKind === "message" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runMessage(text);
              }}
            >
              <label htmlFor="suspicious-text" className="text-sm font-semibold text-zinc-200">
                {t.messages.messageLabel}
              </label>
              <textarea
                id="suspicious-text"
                value={text}
                maxLength={MAX_CHARS}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    runMessage(text);
                  }
                }}
                rows={7}
                placeholder="e.g. “Your SBI account will be blocked today. Update KYC at…”"
                aria-describedby="privacy-note input-error"
                className={`mt-2 block w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 p-4 ${elder.bodyText} text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
              />
              <div id="privacy-note" className="mt-2 space-y-2 text-sm text-zinc-400">
                <p>{t.messages.messagePrivacy}</p>

                {detectedInMessage === "website" && (
                  <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-amber-200">
                    Suggestion: this looks like a website link.{" "}
                    <button
                      type="button"
                      onClick={() => jumpToWebsite(text.trim())}
                      className={`font-semibold underline hover:text-amber-100 ${focusRing}`}
                    >
                      Open in {t.tabs.website} tab
                    </button>{" "}
                    or keep checking it here as a message.
                  </p>
                )}
                {detectedInMessage === "upi" && (
                  <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-amber-200">
                    Suggestion: this looks like a UPI ID or payment link.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setSeedUpiInput(text.trim());
                        setPanelSeedKey((k) => k + 1);
                        switchTab("upi");
                      }}
                      className={`font-semibold underline hover:text-amber-100 ${focusRing}`}
                    >
                      Open in {t.tabs.upi} tab
                    </button>{" "}
                    or keep checking it here as a message.
                  </p>
                )}
                {detectedInMessage === "call" && (
                  <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-amber-200">
                    Suggestion: this looks like a phone number.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setSeedCallPhone(text.trim());
                        setPanelSeedKey((k) => k + 1);
                        switchTab("call");
                      }}
                      className={`font-semibold underline hover:text-amber-100 ${focusRing}`}
                    >
                      Open in {t.tabs.call} tab
                    </button>{" "}
                    or keep checking it here as a message.
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  className={`${elderMode ? "min-h-16 px-10 text-xl" : "min-h-14 px-8 text-lg"} rounded-xl bg-emerald-500 font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-[0.98] ${focusRing}`}
                >
                  {t.buttons.checkNow}
                </button>
                {text && (
                  <button
                    type="button"
                    onClick={() => {
                      setText("");
                      clearResult();
                    }}
                    className={`${elder.touchTarget} rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 ${focusRing}`}
                  >
                    {t.buttons.clear}
                  </button>
                )}
                <span className="hidden text-xs text-zinc-500 sm:inline">Tip: Ctrl + Enter</span>
              </div>
            </form>
          )}

          {activeKind === "website" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runWebsite(websiteUrl);
              }}
            >
              <label htmlFor="website-url" className="text-sm font-semibold text-zinc-200">
                {t.messages.websiteLabel}
              </label>
              <input
                id="website-url"
                type="text"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={websiteUrl}
                maxLength={MAX_URL_LENGTH}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="e.g. https://onlinesbi.sbi or sbi-kyc-update.xyz"
                aria-describedby="privacy-note input-error"
                className={`mt-2 block min-h-14 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 ${elder.bodyText} text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
              />
              <div id="privacy-note" className="mt-2 space-y-1 text-sm text-zinc-400">
                <p>{t.messages.websitePrivacy}</p>
                <p className="text-xs text-zinc-500">
                  Missing <code className="text-zinc-400">https://</code> is added automatically. Only http and https
                  links are allowed.
                </p>
              </div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  disabled={loading}
                  className={`${elderMode ? "min-h-16 px-10 text-xl" : "min-h-14 px-8 text-lg"} rounded-xl bg-emerald-500 font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 ${focusRing}`}
                >
                  {loading ? t.buttons.inspecting : t.buttons.inspectWebsite}
                </button>
                {websiteUrl && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setWebsiteUrl("");
                      clearResult();
                    }}
                    className={`${elder.touchTarget} rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 ${focusRing}`}
                  >
                    {t.buttons.clear}
                  </button>
                )}
              </div>
            </form>
          )}

          {activeKind === "app" && (
            <AppPanel onReport={showReport} onError={setError} onClear={clearResult} />
          )}

          {activeKind === "call" && (
            <CallPanel
              key={`call-${panelSeedKey}`}
              initialPhone={seedCallPhone}
              onReport={showReport}
              onError={setError}
              onClear={clearResult}
            />
          )}

          {activeKind === "upi" && (
            <UpiPanel
              key={`upi-${panelSeedKey}`}
              initialInput={seedUpiInput}
              onInspectWebsite={jumpToWebsite}
              onReport={showReport}
              onError={setError}
              onClear={clearResult}
            />
          )}

          {activeKind === "screenshot" && (
            <ScreenshotPanel onReport={showReport} onError={setError} onClear={clearResult} />
          )}

          {activeKind === "privacy" && <PrivacyPanel />}

          <p id="input-error" role="alert" className="mt-3 min-h-5 text-sm font-medium text-red-400">
            {error}
          </p>
        </div>

        {(activeKind === "message" || activeKind === "website") && (
          <div className="mt-5 border-t border-zinc-800 pt-5">
            <h2 className="text-sm font-semibold text-zinc-300">
              {activeKind === "website" ? t.headings.trySafeSite : t.headings.tryExample}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {(activeKind === "website" ? WEBSITE_SAMPLES : SAMPLE_CASES).map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      if (activeKind === "website") {
                        setWebsiteUrl(s.text);
                        void runWebsite(s.text);
                      } else {
                        setText(s.text);
                        runMessage(s.text);
                      }
                    }}
                    className={`${elder.touchTarget} rounded-full border border-zinc-700 bg-zinc-950 px-4 text-sm text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 disabled:opacity-50 ${focusRing}`}
                  >
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-4 border-t border-zinc-800/80 pt-3 text-xs leading-relaxed text-zinc-400">
          {privacySummary.summary}{" "}
          <Link href="/privacy" className={`font-medium text-emerald-300 underline hover:text-emerald-200 ${focusRing}`}>
            {privacySummary.privacyLabel}
          </Link>{" "}
          ·{" "}
          <Link
            href="/data-rights"
            className={`font-medium text-zinc-300 underline hover:text-emerald-200 ${focusRing}`}
          >
            {privacySummary.dataRightsLabel}
          </Link>
        </p>
      </section>

      <section ref={resultRef} tabIndex={-1} aria-label="Check result" className="scroll-mt-4 outline-none">
        {report && (
          <ResultView
            key={`${runId}-${language}`}
            report={report}
            language={language}
            elderMode={elderMode}
            aiConfigured={aiConfigured}
          />
        )}
      </section>

      <OverviewSections />

      <SiteFooter disclaimerText={t.messages.footerDisclaimer} />
      <BackToTop label={t.buttons.backToTop} />
    </div>
  );
}
