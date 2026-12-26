import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { CONTACT_EMAIL, LAST_UPDATED_DISPLAY, ORG_NAME, buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Pricing & Refund Policy",
  description:
    "Honest pricing and refund status for Fraud Checker by Syeds Enterprises: currently free for public use with no payments, subscriptions, or charges collected.",
  path: "/refund",
});

export default function RefundPage() {
  return (
    <PageShell
      title="Pricing & Refund Policy"
      lead="Fraud Checker is currently free to use. No payments, subscriptions, or card/UPI charges are collected on this site."
      lastUpdated={LAST_UPDATED_DISPLAY}
    >
      <section className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-5 text-zinc-200">
        <h2 className="text-lg font-bold text-emerald-300">Current version: free, zero payments</h2>
        <p className="mt-2">
          All seven checkers, 14 Indian language options, Elder Mode, and optional AI explanations on{" "}
          <strong>Fraud Checker by {ORG_NAME}</strong> are currently provided free of charge. Because we do not accept
          payments, sell subscriptions, or collect billing details in this release, no charges or refunds apply.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Warning: beware of impersonators asking for fees</h2>
        <p className="mt-2">
          {ORG_NAME} will never call, WhatsApp, or email you asking for a UPI transfer, QR scan, or fee to &quot;unlock
          a scam check&quot; or &quot;recover stolen money&quot;. Anyone asking you for money in the name of Fraud
          Checker is attempting a scam — report them on{" "}
          <a href="https://sancharsaathi.gov.in" target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline">
            Sanchar Saathi (Chakshu)
          </a>{" "}
          or <a href="tel:1930" className="font-semibold text-red-300 underline">1930</a>.
        </p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Future paid plans or voluntary sponsorship</h2>
        <p className="mt-2">
          If {ORG_NAME} introduces optional paid plans or enterprise subscriptions in a future release, clear pricing,
          billing terms, cancellation controls, and a fair refund policy will be published on this page{" "}
          <strong>before</strong> any payment is accepted.
        </p>
        <p className="mt-2 text-xs text-zinc-400">
          Questions? Contact{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-emerald-300 underline">
            {CONTACT_EMAIL}
          </a>{" "}
          or return to <Link href="/" className="text-emerald-300 underline">Fraud Checker</Link>.
        </p>
      </section>
    </PageShell>
  );
}
