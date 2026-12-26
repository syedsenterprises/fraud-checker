import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import {
  CONTACT_EMAIL,
  LAST_UPDATED_DISPLAY,
  LOCATION_LABEL,
  ORG_NAME,
  SITE_URL,
  buildPageMetadata,
} from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Terms of Use",
  description:
    "Terms of Use for Fraud Checker by Syeds Enterprises: informational guidance only, acceptable use, MIT code vs brand reservation, emergency 1930 reporting, and Indian governing law.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <PageShell
      title="Terms of Use"
      lead="Clear, fair terms for using the hosted Fraud Checker service at fraud.syedsenterprises.org."
      lastUpdated={LAST_UPDATED_DISPLAY}
    >
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">1. Informational guidance, not a guarantee</h2>
        <p className="mt-2">
          Fraud Checker provides automated, rules-based risk indicators (<code>STOP</code>, <code>CAUTION</code>,{" "}
          <code>LOOKS OK</code>) and optional AI-generated plain-language explanations to help you spot common scam
          patterns. Results are <strong>informational guidance only</strong> — never legal, financial, or law-enforcement
          advice, and never a guarantee that any message, link, app, phone number, or UPI ID is safe or unsafe.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">2. Emergency reporting</h2>
        <p className="mt-2">
          {ORG_NAME} is an independent software provider and cannot freeze bank accounts, reverse UPI transactions, or
          investigate crimes. If you lost money or shared sensitive credentials, immediately call the National Cyber
          Crime Helpline <a href="tel:1930" className="font-semibold text-red-300 underline">1930</a>, contact your
          bank&apos;s official fraud helpline, and file a complaint at{" "}
          <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline">
            cybercrime.gov.in
          </a>
          .
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">3. Acceptable use</h2>
        <ul className="mt-2 list-disc space-y-1.5 ps-5">
          <li>Do not use the Website checker or API routes to probe internal networks, abuse third-party servers, or bypass rate limits.</li>
          <li>Do not upload unlawful content or intentionally submit other people&apos;s sensitive personal IDs or credentials.</li>
          <li>Do not misrepresent Fraud Checker verdicts as an official government, RBI, or bank certification.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">4. Open-source code (MIT) vs brand &amp; hosted service</h2>
        <p className="mt-2">
          The Fraud Checker source code is released under the <strong>MIT License</strong>. However, the names{" "}
          <strong>&quot;Fraud Checker by Syeds Enterprises&quot;</strong> and <strong>&quot;{ORG_NAME}&quot;</strong>,
          our shield mark/logo, and the hosted service at <code>{SITE_URL}</code> remain the exclusive property of{" "}
          {ORG_NAME}. Forks and self-hosted deployments must remove {ORG_NAME} branding and must not imply endorsement.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">5. Limitation of liability</h2>
        <p className="mt-2">
          To the maximum extent permitted by applicable law, Fraud Checker is provided <em>&quot;as is&quot;</em>{" "}
          without warranties of any kind. {ORG_NAME} and its founder shall not be liable for any financial loss, missed
          scam detection, false positive, service interruption, or decision taken in reliance on the tool. Always verify
          independently with the official bank, agency, or person on a known number.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">6. Governing law &amp; updates</h2>
        <p className="mt-2">
          These terms are governed by the laws of India, with exclusive jurisdiction in the courts at {LOCATION_LABEL}.
          We may update these terms as features evolve; the &quot;Last updated&quot; date at the top of this page
          reflects the latest revision. Questions may be sent to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">{CONTACT_EMAIL}</a> (see also{" "}
          <Link href="/disclaimer" className="text-emerald-300 underline">/disclaimer</Link> and{" "}
          <Link href="/privacy" className="text-emerald-300 underline">/privacy</Link>).
        </p>
      </section>
    </PageShell>
  );
}
