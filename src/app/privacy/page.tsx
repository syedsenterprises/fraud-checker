import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import {
  CONTACT_EMAIL,
  FOUNDER_NAME,
  LAST_UPDATED_DISPLAY,
  LOCATION_LABEL,
  ORG_NAME,
  buildPageMetadata,
} from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Privacy Notice (DPDP Act 2023 Aligned)",
  description:
    "Plain-language privacy notice for Fraud Checker by Syeds Enterprises: per-checker data flow, zero input storage, third parties, local preferences, and DPDP Act 2023 Data Principal rights.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <PageShell
      title="Privacy Notice"
      lead="Plain-language explanation of what stays on your device, what touches our server only when you ask, what we never collect, and your rights under India's Digital Personal Data Protection (DPDP) Act, 2023."
      lastUpdated={LAST_UPDATED_DISPLAY}
    >
      <p className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-300">
        <strong>Note:</strong> This is a plain-language privacy notice describing how Fraud Checker actually operates in
        code, not legal advice. Data Fiduciary / Operator: <strong>{ORG_NAME}</strong> ({FOUNDER_NAME},{" "}
        {LOCATION_LABEL}, <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">{CONTACT_EMAIL}</a>
        ).
      </p>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">1. What is processed per checker</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5">
          <li>
            <strong>100% on your device (never sent to our server):</strong> Message / Social text checks, App link &amp;
            permission checks, Call questionnaire &amp; number-format checks, UPI ID / intent checks, QR image decoding
            (decoded locally via browser canvas + <code>jsQR</code>), local password strength checks, Government ID
            safety guides, Incident Mode plans, and Digital Footprint search-link generation.
          </li>
          <li>
            <strong>Password breach lookup (k-anonymity in browser):</strong> Your browser computes a SHA-1 hash of the
            password and sends <strong>only the first 5 hex characters</strong> directly to{" "}
            <code>api.pwnedpasswords.com/range/&lt;prefix&gt;</code>. Your password and full hash never leave your
            device.
          </li>
          <li>
            <strong>Website Intelligence (server action when you submit a URL):</strong> Sends the submitted URL to{" "}
            <code>POST /api/check-website</code> so our server can inspect redirects, TLS certificate details, DNS
            records, RDAP domain age, HTML forms, and (if configured) Google Safe Browsing. Neither the URL nor fetched
            HTML is stored.
          </li>
          <li>
            <strong>Screenshot Checker (explicit consent required):</strong> Previews stay in your browser. Only if you
            tick the explicit consent checkbox and click <em>Extract text with AI</em> is the image sent in memory to{" "}
            <code>POST /api/check-screenshot</code> → Google Gemini Vision purely to extract visible text, then
            discarded immediately without disk or database storage. You can always paste text manually instead.
          </li>
          <li>
            <strong>AI Explanation (optional user click):</strong> Clicking <em>Explain in plain words (AI)</em> sends
            only the structured rule-engine summary (verdict, score, rule titles, next steps — raw user text excluded)
            to <code>POST /api/explain</code> → Google Gemini.
          </li>
          <li>
            <strong>Email Breach Check (optional user click):</strong> If <code>HIBP_API_KEY</code> is configured on the
            server and you click <em>Check email</em> in Privacy Shield, the email address is queried transiently
            against Have I Been Pwned v3 and never stored.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">2. What we never collect or store</h2>
        <ul className="mt-3 list-disc space-y-1.5 ps-5">
          <li>
            <strong>No government ID numbers:</strong> There is no input field anywhere in Fraud Checker for Aadhaar,
            PAN, passport, voter ID, or driving licence numbers.
          </li>
          <li>
            <strong>No user accounts or profiles:</strong> No sign-up, login, mailing list, or user database exists in
            this version.
          </li>
          <li>
            <strong>No stored inputs:</strong> We do not write checked messages, URLs, screenshots, emails, phone
            numbers, or passwords to any database or application log.
          </li>
          <li>
            <strong>No tracking, analytics, or ad cookies:</strong> We load zero analytics scripts, ad networks, or
            cross-site tracking cookies, so we do not display deceptive cookie-consent banner theatre.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">3. Essential browser storage</h2>
        <p className="mt-2">
          If you change the UI language or enable Elder Mode, your browser saves up to two local preference keys in{" "}
          <code>localStorage</code>: <code>fc_lang</code> (language code) and <code>fc_elder</code> (<code>1</code> when
          enabled). Installing or visiting the PWA also caches static app-shell assets (icons, manifest, page shell) in
          your browser&apos;s Cache Storage. You can inspect and erase all of these in one click on{" "}
          <Link href="/data-rights" className="text-emerald-300 underline">/data-rights</Link>.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">4. Third-party processors &amp; infrastructure</h2>
        <ul className="mt-3 list-disc space-y-1.5 ps-5">
          <li>
            <strong>Vercel:</strong> Hosts the web application and executes serverless API routes; standard short-lived
            infrastructure request metadata (such as IP address used for per-minute rate limiting) is processed at the
            edge/runtime level.
          </li>
          <li>
            <strong>Google Gemini API:</strong> Processes structured rule-report summaries (for optional AI
            explanations) and consented screenshot images (for text extraction only) when invoked.
          </li>
          <li>
            <strong>Public registries &amp; optional security APIs:</strong> <code>rdap.org</code> / TLD RDAP servers
            and public DNS (for website domain checks), Google Safe Browsing v4 (when configured), Pwned Passwords range
            API (5-char SHA-1 prefix only), and Have I Been Pwned v3 (when configured).
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">5. Your rights under India&apos;s DPDP Act, 2023</h2>
        <p className="mt-2">
          As a Data Principal, you have the right to request confirmation and summary of personal data processed,
          correction/updating, erasure, withdrawal of consent, and grievance redressal:
        </p>
        <ul className="mt-2 list-disc space-y-1.5 ps-5">
          <li>
            <strong>Instant local erasure:</strong> Use the one-click clear tool on{" "}
            <Link href="/data-rights" className="text-emerald-300 underline">/data-rights</Link> to erase local browser
            preferences and cached shell files immediately.
          </li>
          <li>
            <strong>Email requests:</strong> Write to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">{CONTACT_EMAIL}</a> with the
            subject <em>&quot;DPDP Data Request&quot;</em>. Because we maintain no user accounts or stored input logs,
            we will confirm in writing whether any correspondence record exists and erase it upon request.
          </li>
          <li>
            <strong>Grievance redressal:</strong> See <Link href="/grievance" className="text-emerald-300 underline">/grievance</Link>{" "}
            for Grievance Officer details, timelines, and escalation to the Data Protection Board of India.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">6. Children&apos;s data &amp; breach notification</h2>
        <p className="mt-2">
          Fraud Checker does not offer user accounts, behavioural tracking, or targeted advertising to children or
          adults. Parents or guardians with any concern may contact{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">{CONTACT_EMAIL}</a>.
        </p>
        <p className="mt-2">
          Although Fraud Checker stores no database of user inputs, if we ever become aware of a security breach
          involving personal data under our control, we commit to notifying affected individuals and the Data Protection
          Board of India / CERT-In in accordance with applicable Indian law.
        </p>
      </section>
    </PageShell>
  );
}
