import Link from "next/link";
import { DataRightsControl } from "@/components/DataRightsControl";
import { PageShell } from "@/components/PageShell";
import { CONTACT_EMAIL, LAST_UPDATED_DISPLAY, ORG_NAME, buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Data Rights & One-Click Clear Data",
  description:
    "Inspect and erase Fraud Checker's local browser preferences (language, Elder Mode, offline shell cache) in one click, and learn how to submit a DPDP Act 2023 data request.",
  path: "/data-rights",
});

export default function DataRightsPage() {
  return (
    <PageShell
      title="Data Rights & Local Data Management"
      lead="Manage everything stored in your browser in one click, and review how Data Principal rights work when an app stores no accounts or user inputs."
      lastUpdated={LAST_UPDATED_DISPLAY}
    >
      <DataRightsControl />

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Why there is no account or server profile to delete</h2>
        <p className="mt-2">
          Fraud Checker has <strong>no sign-up, no user accounts, and no database of checked inputs</strong>. Messages,
          phone numbers, UPI IDs, QR images, passwords, emails, screenshots, and checked URLs are never saved to a user
          profile on our servers.
        </p>
        <p className="mt-2">
          The only persistent items Fraud Checker writes are optional browser-local UI settings on your own device:
        </p>
        <ul className="mt-2 list-disc space-y-1.5 ps-5">
          <li>
            <code>fc_lang</code> — remembers your chosen UI language (only set when you switch away from English).
          </li>
          <li>
            <code>fc_elder</code> — remembers whether Elder Mode is switched on (<code>1</code> when active).
          </li>
          <li>
            <code>fraud-checker-shell-*</code> — browser Cache Storage holding static app-shell assets for fast loads
            and honest offline notices.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">No mailing list or newsletter</h2>
        <p className="mt-2">
          Fraud Checker currently operates <strong>no newsletter, marketing list, or promotional SMS/email list</strong>.
          We do not display a fake &quot;unsubscribe&quot; form because we hold no subscriber list to unsubscribe you
          from.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Email route for DPDP Act 2023 requests</h2>
        <p className="mt-2">
          If you have previously emailed {ORG_NAME} and wish to request access, correction, or erasure of that email
          correspondence — or if you want written confirmation of our zero-storage architecture under India&apos;s
          Digital Personal Data Protection Act, 2023 — write to{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=DPDP%20Data%20Request%20-%20Fraud%20Checker`}
            className="text-emerald-300 underline"
          >
            {CONTACT_EMAIL}
          </a>
          . For unresolved concerns, see <Link href="/grievance" className="text-emerald-300 underline">/grievance</Link>{" "}
          and <Link href="/privacy" className="text-emerald-300 underline">/privacy</Link>.
        </p>
      </section>
    </PageShell>
  );
}
