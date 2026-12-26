import Link from "next/link";
import { FaqSection } from "@/components/FaqSection";
import { PageShell } from "@/components/PageShell";
import { SCAM_GUIDES } from "@/lib/guides";
import {
  CONTACT_EMAIL,
  FOUNDER_NAME,
  LAST_UPDATED_DISPLAY,
  LOCATION_LABEL,
  ORG_NAME,
  SUITE_URL,
  buildAboutJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "About, Methodology & Honest Limits",
  description:
    "Who built Fraud Checker (Syed Shahed, Syeds Enterprises, Hyderabad), how our deterministic rule engine decides STOP/CAUTION/LOOKS OK, how Gemini is constrained, and what we cannot check.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <PageShell
      title="About Fraud Checker & Methodology"
      lead="A transparent, rules-based scam checker built in India so families can verify suspicious messages, links, apps, calls, UPI requests, and screenshots before acting."
      lastUpdated={LAST_UPDATED_DISPLAY}
      showAuthor
      jsonLd={buildAboutJsonLd()}
    >
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Who built this and why</h2>
        <p className="mt-2">
          <strong>Fraud Checker</strong> is built by <strong>{FOUNDER_NAME}</strong>, Founder of{" "}
          <strong>{ORG_NAME}</strong> ({LOCATION_LABEL}). Every week, people across India lose savings to digital-arrest
          video calls, fake bank KYC links, SMS-stealing APK files, and UPI refund PIN traps — often because warning
          signs were buried in panic, jargon, or English-only interfaces.
        </p>
        <p className="mt-2">
          Fraud Checker is designed around one strict principle: <strong>show concrete evidence in plain language</strong>{" "}
          across 14 Indian languages, without asking users to create accounts, hand over government ID numbers, or
          blindly trust an opaque AI score. It is part of the upcoming security tools initiative planned at{" "}
          <code className="text-zinc-200">{SUITE_URL}</code>.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">How verdicts work (Rules decide, Gemini explains)</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5">
          <li>
            <strong>Deterministic scoring (0–100):</strong> Every checker evaluates explicit rules and quotes the exact
            phrases, URLs, headers, or permission combinations that fired. Scores of <strong>60+</strong> produce{" "}
            <span className="font-semibold text-red-300">STOP</span>, <strong>25–59</strong> produce{" "}
            <span className="font-semibold text-amber-300">CAUTION</span>, and <strong>0–24</strong> produce{" "}
            <span className="font-semibold text-emerald-300">LOOKS OK</span>.
          </li>
          <li>
            <strong>Hard-rule STOP floor (90/100):</strong> Unmistakable high-danger signals — OTP/PIN requests,
            digital-arrest threats, remote-access app installs, fake app-store domains, APK files from strangers,
            safe-account transfers, and UPI refund/prize/job payment traps — force an immediate{" "}
            <code>Hard-rule STOP</code> floored at <strong>90/100</strong>.
          </li>
          <li>
            <strong>Calibration &amp; negation awareness:</strong> Genuine bank OTP alerts saying{" "}
            <em>&quot;Do not share this OTP&quot;</em> or Hinglish warnings like <em>&quot;OTP kisi ko mat batao&quot;</em>{" "}
            are recognised by negation rules and score <strong>0</strong>. A bare UPI ID with no context stays{" "}
            <strong>CAUTION (25/100)</strong>, and URL shorteners or failed RDAP domain lookups never receive a green{" "}
            <code>LOOKS OK</code> verdict.
          </li>
          <li>
            <strong>Bounded Gemini AI role:</strong> When configured on the server, Google Gemini (
            <code>gemini-3.5-flash-lite</code>) only writes a short plain-language explanation of the rule engine&apos;s
            evidence in your selected language, and extracts visible text from screenshots after explicit consent.
            System instructions and post-checks forbid changing the verdict, inventing facts, or claiming anything is
            guaranteed safe.
          </li>
          <li>
            <strong>Automated verification:</strong> Core rule logic, SSRF protections, k-anonymity hashing, i18n
            completeness across 14 languages, and API guardrails are continuously verified by our automated Vitest suite.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-amber-400/35 bg-amber-400/5 p-5">
        <h2 className="text-lg font-bold text-amber-200">Transparency: what Fraud Checker cannot do</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5 text-zinc-200">
          <li>
            <strong>Never a safety guarantee:</strong> <code>LOOKS OK</code> means none of our current rules matched —
            it never means a link, caller, or message is guaranteed safe.
          </li>
          <li>
            <strong>No APK binary scanning yet:</strong> The App checker inspects store domains, package IDs, brand
            impersonation, and declared permissions; it does not decompile or scan APK binaries.
          </li>
          <li>
            <strong>No Truecaller or private caller database:</strong> Phone checks analyse numbering format only (such
            as Indian mobile, STD landline, 140 telemarketing, 160 service, or international prefixes).
          </li>
          <li>
            <strong>No government-ID leak search:</strong> No public tool can list everywhere an Aadhaar, PAN, passport,
            voter ID, or driving licence has leaked. Privacy Shield has zero ID-number inputs and guides you strictly to
            official portals.
          </li>
          <li>
            <strong>No JavaScript execution on inspected websites:</strong> Website Intelligence strips scripts for
            safety, so heavily client-rendered pages or sites behind anti-bot walls may return incomplete text (
            <code>CAUTION</code>).
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Read our scam guides</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {SCAM_GUIDES.map((g) => (
            <li key={g.slug} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <Link href={`/guides/${g.slug}`} className="font-semibold text-emerald-300 underline hover:text-emerald-200">
                {g.shortTitle}
              </Link>
              <p className="mt-1 text-xs text-zinc-400">{g.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <FaqSection id="about-faq-heading" />

      <p className="text-xs text-zinc-400">
        Questions, false-positive reports, or feedback? Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">
          {CONTACT_EMAIL}
        </a>{" "}
        or visit <Link href="/contact" className="text-emerald-300 underline">/contact</Link>.
      </p>
    </PageShell>
  );
}
