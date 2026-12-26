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
  title: "Grievance Redressal (DPDP & IT Rules)",
  description:
    "Grievance Officer contact (Syed Shahed, Syeds Enterprises, Hyderabad), acknowledgement and resolution timelines, complaint categories, and escalation to the Data Protection Board of India.",
  path: "/grievance",
});

export default function GrievancePage() {
  return (
    <PageShell
      title="Grievance Redressal"
      lead="Formal grievance route for privacy/DPDP requests, domain false-positive disputes, or compliance concerns regarding Fraud Checker."
      lastUpdated={LAST_UPDATED_DISPLAY}
    >
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Grievance Officer</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-400">Name &amp; Designation</dt>
            <dd className="mt-1 text-sm font-semibold text-zinc-100">
              {FOUNDER_NAME} — Founder &amp; Grievance Officer, {ORG_NAME}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-400">Email</dt>
            <dd className="mt-1 font-mono text-sm">
              <a href={`mailto:${CONTACT_EMAIL}?subject=Grievance%20-%20Fraud%20Checker`} className="text-emerald-300 underline">
                {CONTACT_EMAIL}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-400">Location</dt>
            <dd className="mt-1 text-sm text-zinc-200">{LOCATION_LABEL}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-400">Timelines</dt>
            <dd className="mt-1 text-sm text-zinc-200">
              Acknowledgement within <strong>48 hours</strong> · Resolution within <strong>15 days</strong>
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Complaint categories we handle</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5">
          <li>
            <strong>DPDP Act 2023 Data Principal grievances:</strong> Questions or complaints regarding personal data
            handling, consent, access, or erasure (note: you can also clear local browser data immediately at{" "}
            <Link href="/data-rights" className="text-emerald-300 underline">/data-rights</Link>).
          </li>
          <li>
            <strong>Domain or brand false-positive review:</strong> If you own a legitimate website or app that our
            deterministic heuristic rules flag inaccurately, send us the URL/package ID and proof of ownership so we
            can review the rule calibration.
          </li>
          <li>
            <strong>IT Rules / content &amp; intellectual-property notices:</strong> Concerns about published guide text
            or trademark attribution on <code>fraud.syedsenterprises.org</code>. (Note: Fraud Checker hosts zero
            user-generated public posts.)
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">How to submit &amp; escalate</h2>
        <ol className="mt-3 list-decimal space-y-2 ps-5">
          <li>
            Email <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">{CONTACT_EMAIL}</a> with{" "}
            <strong>&quot;Grievance&quot;</strong> in the subject line and a clear description of the issue (never
            attach unmasked Aadhaar/PAN copies, OTPs, or passwords).
          </li>
          <li>
            We will reply with an acknowledgement and reference within 48 hours and work to resolve the issue within 15
            days (and within statutory limits under Indian law).
          </li>
          <li>
            <strong>Escalation:</strong> If a personal-data grievance is not resolved within the statutory timeline or
            you are dissatisfied with our response, you have the right under India&apos;s Digital Personal Data
            Protection Act, 2023 to escalate the matter to the <strong>Data Protection Board of India</strong> once its
            public filing portal/mechanism is notified and operational, or to other competent statutory authorities.
          </li>
        </ol>
      </section>
    </PageShell>
  );
}
