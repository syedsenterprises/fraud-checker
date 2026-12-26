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
  title: "Contact",
  description:
    "Contact Syeds Enterprises (Hyderabad, India) regarding Fraud Checker bug reports, false positives, partnerships, press, or security disclosures — plus immediate 1930 redirect for active scams.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <PageShell
      title="Contact Us"
      lead="Reach the founder directly for product feedback, false-positive reports, partnerships, press enquiries, or security disclosures."
      lastUpdated={LAST_UPDATED_DISPLAY}
    >
      <section className="rounded-2xl border border-red-500/40 bg-red-500/5 p-5">
        <h2 className="text-lg font-bold text-red-300">Reporting an active scam or lost money?</h2>
        <p className="mt-2 text-zinc-200">
          <strong>{ORG_NAME} cannot freeze bank transfers, block scammers, or recover lost funds.</strong> If money
          moved or you shared an OTP/PIN/password, act immediately:
        </p>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-zinc-200">
          <li>
            Call the National Cyber Crime Helpline:{" "}
            <a href="tel:1930" className="font-bold text-red-300 underline">1930</a>
          </li>
          <li>
            Report online at{" "}
            <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline">
              cybercrime.gov.in
            </a>
          </li>
          <li>
            Report fraud calls/SMS without financial loss at{" "}
            <a href="https://sancharsaathi.gov.in" target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline">
              Sanchar Saathi (Chakshu)
            </a>
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Direct contact</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-400">Email</dt>
            <dd className="mt-1 font-mono text-sm">
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">
                {CONTACT_EMAIL}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-400">Operator &amp; Location</dt>
            <dd className="mt-1 text-sm text-zinc-200">
              {FOUNDER_NAME}, Founder · {ORG_NAME} ({LOCATION_LABEL})
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-400">
          Response expectation: we are a small operator and typically reply within <strong>2–5 business days</strong>{" "}
          (grievance and security disclosures follow the faster timelines on{" "}
          <Link href="/grievance" className="text-emerald-300 underline">/grievance</Link>).
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">What to write to us about</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5">
          <li>
            <strong>False positives or missed scam patterns:</strong> Share the redacted message template or domain name
            (please remove real OTPs, passwords, bank account numbers, or government ID numbers before emailing).
          </li>
          <li>
            <strong>Bug reports &amp; translation improvements:</strong> Let us know if any of our 14 Indian language
            strings can be phrased more naturally.
          </li>
          <li>
            <strong>Security vulnerabilities:</strong> Email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">{CONTACT_EMAIL}</a> with{" "}
            <em>&quot;SECURITY&quot;</em> in the subject line.
          </li>
          <li>
            <strong>Partnerships, NGOs, educators &amp; press:</strong> Collaborations on digital-literacy workshops or
            regional awareness campaigns.
          </li>
        </ul>
      </section>
    </PageShell>
  );
}
