"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EMAIL_SAFETY_GUIDANCE,
  GOV_ID_GUIDES,
  INCIDENT_PLANS,
  PHONE_GUIDANCE_CARDS,
  SOCIAL_PRIVACY_GUIDES,
  analyzePhoneFormat,
  buildFootprintLinks,
  checkEmailDomain,
  checkPasswordKAnonymity,
  evaluatePasswordStrength,
  type GovIdType,
  type HibpBreach,
  type IncidentType,
  type PasswordPwnedResult,
  type SourceStatus,
} from "@/lib/engine";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

function formatTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function StatusPill({ source }: { source: SourceStatus }) {
  const cls =
    source.status === "checked"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : source.status === "failed"
        ? "border-amber-400/40 bg-amber-400/10 text-amber-200"
        : "border-zinc-700 bg-zinc-800/80 text-zinc-300";
  const label =
    source.status === "checked" ? "Checked" : source.status === "failed" ? "Unavailable" : "Not checked";
  const t = formatTime(source.checkedAt);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-xs">
      <div className="min-w-0 text-zinc-400">
        <span className="font-semibold text-zinc-200">{source.name}</span>
        {source.detail && <span> · {source.detail}</span>}
        {t && <span> · {t}</span>}
      </div>
      <span className={`shrink-0 rounded-full border px-2 py-0.5 font-semibold ${cls}`}>{label}</span>
    </div>
  );
}

const STRENGTH_STYLE = {
  weak: { label: "Weak", bar: "bg-red-500 w-1/4", text: "text-red-400" },
  fair: { label: "Fair", bar: "bg-amber-400 w-2/4", text: "text-amber-300" },
  strong: { label: "Strong", bar: "bg-emerald-400 w-3/4", text: "text-emerald-300" },
  very_strong: { label: "Very strong", bar: "bg-emerald-500 w-full", text: "text-emerald-400" },
} as const;

export function PrivacyPanel() {
  // 1. Incident mode
  const [selectedIncident, setSelectedIncident] = useState<IncidentType>("sent_money");
  const activeIncident = INCIDENT_PLANS.find((p) => p.id === selectedIncident) ?? INCIDENT_PLANS[0];

  // 2. Email exposure
  const [email, setEmail] = useState("");
  const [hibpConfigured, setHibpConfigured] = useState<boolean | null>(null);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailResult, setEmailResult] = useState<{
    message: string;
    breaches?: HibpBreach[];
    checked?: boolean;
    breached?: boolean;
    source: SourceStatus;
  } | null>(null);
  const emailLocal = useMemo(() => (email.trim() ? checkEmailDomain(email) : null), [email]);

  // 3. Password exposure (k-anonymity)
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwResult, setPwResult] = useState<PasswordPwnedResult | null>(null);
  const pwStrength = useMemo(() => (password ? evaluatePasswordStrength(password) : null), [password]);

  // 4. Phone exposure
  const [phone, setPhone] = useState("");
  const phoneFormat = useMemo(() => (phone.trim() ? analyzePhoneFormat(phone) : null), [phone]);

  // 5. Government ID safety (selector only — zero number input!)
  const [selectedGovId, setSelectedGovId] = useState<GovIdType>("aadhaar");
  const activeGovId = GOV_ID_GUIDES.find((g) => g.id === selectedGovId) ?? GOV_ID_GUIDES[0];

  // 6. Digital footprint checklist
  const [fpName, setFpName] = useState("");
  const [fpEmail, setFpEmail] = useState("");
  const [fpPhone, setFpPhone] = useState("");
  const footprintLinks = useMemo(
    () => buildFootprintLinks({ name: fpName, email: fpEmail, phone: fpPhone }),
    [fpName, fpEmail, fpPhone],
  );

  useEffect(() => {
    let active = true;
    fetch("/api/check-email-exposure")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { hibpConfigured?: boolean } | null) => {
        if (active) setHibpConfigured(Boolean(data?.hibpConfigured));
      })
      .catch(() => {
        if (active) setHibpConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleEmailCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !emailLocal?.valid) {
      setEmailResult({
        message: "Enter a valid email address first.",
        source: { name: "Have I Been Pwned (HIBP)", status: "not_checked", detail: "Invalid email format" },
      });
      return;
    }

    setEmailLoading(true);
    try {
      const res = await fetch("/api/check-email-exposure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: true; breached?: boolean; breaches?: HibpBreach[]; source?: SourceStatus; error?: string }
        | null;

      if (!res.ok || !data?.ok) {
        setEmailResult({
          message:
            data?.error ??
            "Breach lookup not checked. Do not assume this email is clean — follow the safety guidance below.",
          source: data?.source ?? {
            name: "Have I Been Pwned (HIBP)",
            status: res.status === 503 ? "not_checked" : "failed",
            checkedAt: new Date().toISOString(),
            detail: res.status === 503 ? "HIBP_API_KEY not configured" : `HTTP ${res.status}`,
          },
        });
        return;
      }

      setEmailResult({
        checked: true,
        breached: Boolean(data.breached),
        breaches: data.breaches ?? [],
        message: data.breached
          ? `Found in ${data.breaches?.length ?? 0} known data breach(es).`
          : "0 known breaches returned by Have I Been Pwned (not a guarantee against private or unreported leaks).",
        source: data.source ?? {
          name: "Have I Been Pwned (HIBP)",
          status: "checked",
          checkedAt: new Date().toISOString(),
        },
      });
    } catch {
      setEmailResult({
        message: "Could not reach the email breach lookup service. Do not treat this as clean.",
        source: {
          name: "Have I Been Pwned (HIBP)",
          status: "failed",
          checkedAt: new Date().toISOString(),
          detail: "Network error",
        },
      });
    } finally {
      setEmailLoading(false);
    }
  }

  async function handlePasswordCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setPwLoading(true);
    setPwResult(null);
    const res = await checkPasswordKAnonymity(password);
    setPwResult(res);
    setPwLoading(false);
  }

  return (
    <div className="space-y-6">
      {/* Honesty banner */}
      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 px-4 py-3 text-sm text-zinc-200">
        <p className="font-semibold text-emerald-300">Privacy Shield honesty pledge</p>
        <p className="mt-1 text-zinc-300">
          We never ask for or store a full Aadhaar, PAN, passport, voter ID or driving licence number. Emails,
          passwords and phone numbers entered here are never stored. No public tool can list everywhere an ID or phone
          number has leaked — we point you strictly to official checks.
        </p>
      </div>

      {/* Quick jump nav */}
      <nav aria-label="Privacy Shield sections" className="flex flex-wrap gap-2">
        {[
          ["#ps-incident", "Already shared / paid?"],
          ["#ps-email", "Email"],
          ["#ps-password", "Password"],
          ["#ps-phone", "Phone"],
          ["#ps-govid", "Government ID"],
          ["#ps-footprint", "Digital footprint"],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className={`min-h-10 inline-flex items-center rounded-full border border-zinc-700 bg-zinc-950 px-3.5 text-xs font-semibold text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300 ${focusRing}`}
          >
            {label}
          </a>
        ))}
      </nav>

      {/* 5. Incident mode — most urgent, placed first */}
      <section
        id="ps-incident"
        aria-labelledby="ps-incident-title"
        className="scroll-mt-4 rounded-2xl border border-red-500/40 bg-red-500/5 p-4 sm:p-5"
      >
        <h2 id="ps-incident-title" className="text-lg font-bold text-red-300">
          I already shared / clicked / paid
        </h2>
        <p className="mt-1 text-sm text-zinc-300">
          Pick what happened for an immediate, ordered action plan.{" "}
          <span className="text-zinc-400">Leaves device: nothing.</span>
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {INCIDENT_PLANS.map((plan) => {
            const active = plan.id === selectedIncident;
            return (
              <button
                key={plan.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedIncident(plan.id)}
                className={`min-h-12 rounded-xl border px-3.5 py-2 text-start text-sm font-semibold transition-colors ${focusRing} ${
                  active
                    ? "border-red-400/80 bg-red-500/20 text-red-100"
                    : "border-zinc-800 bg-zinc-950/80 text-zinc-200 hover:border-zinc-600"
                }`}
              >
                {plan.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                activeIncident.urgency === "critical"
                  ? "bg-red-500/20 text-red-300"
                  : "bg-amber-400/20 text-amber-200"
              }`}
            >
              {activeIncident.urgency === "critical" ? "Act immediately" : "High priority"}
            </span>
            <h3 className="font-bold text-zinc-100">{activeIncident.label}</h3>
          </div>
          <p className="mt-1.5 text-sm text-zinc-300">{activeIncident.summary}</p>
          <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm text-zinc-100 marker:font-bold marker:text-emerald-400">
            {activeIncident.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href="tel:1930"
              className={`inline-flex min-h-11 items-center rounded-xl bg-red-500 px-4 text-sm font-bold text-white hover:bg-red-400 ${focusRing}`}
            >
              Call 1930 now
            </a>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex min-h-11 items-center rounded-xl border border-zinc-600 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 ${focusRing}`}
            >
              cybercrime.gov.in
            </a>
          </div>
        </div>
      </section>

      {/* 1. Email exposure */}
      <section
        id="ps-email"
        aria-labelledby="ps-email-title"
        className="scroll-mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:p-5"
      >
        <h2 id="ps-email-title" className="text-lg font-bold text-zinc-100">
          1. Email exposure
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          What leaves your device: format &amp; disposable checks run locally. Your email is sent to our server only if
          breach lookup (<code className="text-zinc-300">HIBP_API_KEY</code>) is configured and you click Check. Never
          stored.
        </p>

        <form onSubmit={(e) => void handleEmailCheck(e)} className="mt-3 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="ps-email-input" className="sr-only">
              Email address
            </label>
            <input
              id="ps-email-input"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailResult(null);
              }}
              placeholder="you@example.com"
              className={`min-h-12 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
            />
            <button
              type="submit"
              disabled={emailLoading}
              className={`min-h-12 rounded-xl bg-emerald-500 px-5 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60 ${focusRing}`}
            >
              {emailLoading ? "Checking…" : "Check email"}
            </button>
          </div>

          {emailLocal && (
            <div className="text-sm">
              {!emailLocal.valid ? (
                <p className="text-amber-300">Email format looks invalid.</p>
              ) : emailLocal.isDisposable ? (
                <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-amber-200">
                  Disposable / temporary domain detected (<code>{emailLocal.domain}</code>). Avoid using temporary
                  inboxes for banking, Aadhaar or recovery.
                </p>
              ) : (
                <p className="text-emerald-300">
                  Valid email format (<code>{emailLocal.domain}</code>) — not on the disposable domain list.
                </p>
              )}
            </div>
          )}

          {hibpConfigured === false && !emailResult && (
            <StatusPill
              source={{
                name: "Have I Been Pwned (HIBP)",
                status: "not_checked",
                detail: "Breach lookup not checked (HIBP_API_KEY not configured on server)",
              }}
            />
          )}

          {emailResult && (
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 text-sm">
              <p
                className={
                  emailResult.breached
                    ? "font-semibold text-red-300"
                    : emailResult.checked
                      ? "font-semibold text-emerald-300"
                      : "text-amber-200"
                }
              >
                {emailResult.message}
              </p>
              {emailResult.breaches && emailResult.breaches.length > 0 && (
                <ul className="space-y-1.5 text-xs text-zinc-300">
                  {emailResult.breaches.map((b) => (
                    <li key={`${b.name}-${b.breachDate}`} className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5">
                      <span className="font-semibold text-zinc-100">{b.name}</span> · {b.breachDate}
                      {b.dataClasses.length > 0 && (
                        <span className="block text-zinc-400">Exposed: {b.dataClasses.join(", ")}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <StatusPill source={emailResult.source} />
            </div>
          )}
        </form>

        <div className="mt-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Recommended steps</p>
          <ul className="mt-1.5 list-disc space-y-1 ps-5 text-sm text-zinc-300">
            {EMAIL_SAFETY_GUIDANCE.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. Password exposure (k-anonymity) */}
      <section
        id="ps-password"
        aria-labelledby="ps-password-title"
        className="scroll-mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:p-5"
      >
        <h2 id="ps-password-title" className="text-lg font-bold text-zinc-100">
          2. Password exposure (k-anonymity)
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          What leaves your device: <strong className="text-zinc-200">only the first 5 characters</strong> of the SHA-1
          hash are sent to Pwned Passwords. Your full password and full hash never leave your browser and are never
          stored.
        </p>

        <form onSubmit={(e) => void handlePasswordCheck(e)} className="mt-3 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="ps-password-input" className="sr-only">
              Password to check locally
            </label>
            <input
              id="ps-password-input"
              type={showPassword ? "text" : "password"}
              autoComplete="off"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPwResult(null);
              }}
              placeholder="Enter a password to test"
              className={`min-h-12 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className={`min-h-12 rounded-xl border border-zinc-700 px-4 text-sm text-zinc-300 hover:bg-zinc-800 ${focusRing}`}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
            <button
              type="submit"
              disabled={!password || pwLoading}
              className={`min-h-12 rounded-xl bg-emerald-500 px-5 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 ${focusRing}`}
            >
              {pwLoading ? "Checking…" : "Check breaches"}
            </button>
          </div>

          {pwStrength && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Local strength</span>
                <span className={`font-bold ${STRENGTH_STYLE[pwStrength.label].text}`}>
                  {STRENGTH_STYLE[pwStrength.label].label}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div className={`h-full rounded-full transition-all ${STRENGTH_STYLE[pwStrength.label].bar}`} />
              </div>
              <ul className="mt-2 list-disc space-y-0.5 ps-5 text-xs text-zinc-300">
                {pwStrength.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
                {pwStrength.suggestions.map((s) => (
                  <li key={s} className="text-amber-200">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pwResult && (
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 text-sm">
              {pwResult.ok ? (
                <p className={pwResult.count > 0 ? "font-semibold text-red-300" : "font-semibold text-emerald-300"}>
                  {pwResult.count > 0
                    ? `This password appeared ${pwResult.count.toLocaleString("en-IN")} time(s) in known breaches. Change it everywhere you use it.`
                    : "Not found in the Pwned Passwords dataset (only hash prefix matched locally)."}
                </p>
              ) : (
                <p className="text-amber-200">{pwResult.message}</p>
              )}
              <StatusPill source={pwResult.source} />
            </div>
          )}
        </form>
      </section>

      {/* 3. Phone exposure */}
      <section
        id="ps-phone"
        aria-labelledby="ps-phone-title"
        className="scroll-mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:p-5"
      >
        <h2 id="ps-phone-title" className="text-lg font-bold text-zinc-100">
          3. Phone exposure &amp; SIM safety
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          What leaves your device: <strong className="text-zinc-200">nothing</strong>. Format check only — no caller or
          phone-leak database exists here.
        </p>

        <div className="mt-3">
          <label htmlFor="ps-phone-input" className="sr-only">
            Phone number
          </label>
          <input
            id="ps-phone-input"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Optional: +91 98765 43210"
            className={`min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 sm:max-w-sm ${focusRing}`}
          />
          {phoneFormat && (
            <div className="mt-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-sm">
              <p className="font-semibold text-zinc-100">{phoneFormat.label}</p>
              <p className="mt-0.5 text-xs text-zinc-400">{phoneFormat.note}</p>
            </div>
          )}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {PHONE_GUIDANCE_CARDS.map((card) => (
            <article key={card.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 text-sm">
              <h3 className="font-semibold text-zinc-100">{card.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-300">{card.body}</p>
              {card.url && (
                <a
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-2 inline-block text-xs font-semibold text-emerald-300 underline hover:text-emerald-200 ${focusRing}`}
                >
                  {card.linkLabel}
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 4. Government ID safety — strictly NO number input! */}
      <section
        id="ps-govid"
        aria-labelledby="ps-govid-title"
        className="scroll-mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:p-5"
      >
        <h2 id="ps-govid-title" className="text-lg font-bold text-zinc-100">
          4. Government ID safety
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          What leaves your device: <strong className="text-zinc-200">nothing — there is no ID number input here</strong>.
          Pick an ID type for official protection and reporting steps.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {GOV_ID_GUIDES.map((guide) => {
            const active = guide.id === selectedGovId;
            return (
              <button
                key={guide.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedGovId(guide.id)}
                className={`min-h-11 rounded-xl border px-4 text-sm font-semibold transition-colors ${focusRing} ${
                  active
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-300"
                    : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-500"
                }`}
              >
                {guide.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm">
          <p className="rounded-lg border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            {activeGovId.disclaimer}
          </p>
          <ul className="mt-3 list-disc space-y-1.5 ps-5 text-zinc-200">
            {activeGovId.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          <a
            href={activeGovId.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 inline-flex min-h-10 items-center rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 ${focusRing}`}
          >
            Official portal: {activeGovId.officialLabel}
          </a>
        </div>
      </section>

      {/* 6. Digital footprint checklist */}
      <section
        id="ps-footprint"
        aria-labelledby="ps-footprint-title"
        className="scroll-mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:p-5"
      >
        <h2 id="ps-footprint-title" className="text-lg font-bold text-zinc-100">
          5. Digital footprint checklist
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          What leaves your device: <strong className="text-zinc-200">nothing automatically</strong>. Links are generated
          locally so you can open them yourself if you choose.
        </p>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          <input
            aria-label="Full name for local search links"
            type="text"
            value={fpName}
            onChange={(e) => setFpName(e.target.value)}
            placeholder="Your name (optional)"
            className={`min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
          <input
            aria-label="Email for local search links"
            type="email"
            value={fpEmail}
            onChange={(e) => setFpEmail(e.target.value)}
            placeholder="Your email (optional)"
            className={`min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
          <input
            aria-label="Phone for local search links"
            type="tel"
            value={fpPhone}
            onChange={(e) => setFpPhone(e.target.value)}
            placeholder="Your phone (optional)"
            className={`min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 ${focusRing}`}
          />
        </div>

        {footprintLinks.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {footprintLinks.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex min-h-10 max-w-full items-center break-all rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-emerald-300 hover:border-emerald-500/60 hover:bg-zinc-800 ${focusRing}`}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {SOCIAL_PRIVACY_GUIDES.map((item) => (
            <article key={item.platform} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 text-sm">
              <h3 className="font-semibold text-zinc-100">{item.platform}</h3>
              <ul className="mt-1.5 list-disc space-y-1 ps-5 text-xs text-zinc-300">
                {item.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
