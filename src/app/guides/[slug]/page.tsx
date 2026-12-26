import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import {
  LAST_UPDATED_DISPLAY,
  SCAM_GUIDES,
  buildGuideJsonLd,
  getGuideBySlug,
} from "@/lib/guides";
import { buildPageMetadata } from "@/lib/seo";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

export const dynamicParams = false;

export function generateStaticParams() {
  return SCAM_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    return buildPageMetadata({
      title: "Scam Guide",
      description: "Plain-language scam awareness guide from Fraud Checker by Syeds Enterprises.",
      path: "/about",
    });
  }
  return buildPageMetadata({
    title: guide.title,
    description: guide.description,
    path: `/guides/${guide.slug}`,
  });
}

export default async function ScamGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const relatedGuides = SCAM_GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <PageShell
      title={guide.title}
      lead={guide.description}
      lastUpdated={LAST_UPDATED_DISPLAY}
      showAuthor
      jsonLd={buildGuideJsonLd(guide)}
    >
      <section
        aria-label="Direct answer"
        className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-zinc-100"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">Direct Answer</p>
        <p className="mt-1.5 text-base font-medium leading-relaxed">{guide.directAnswer}</p>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">What this scam is</h2>
        <div className="mt-2 space-y-2.5">
          {guide.whatItIs.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-amber-400/35 bg-amber-400/5 p-5">
        <h2 className="text-lg font-bold text-amber-200">Red flags to spot immediately</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5 text-zinc-200">
          {guide.redFlags.map((flag) => (
            <li key={flag}>{flag}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-red-500/40 bg-red-500/5 p-5">
        <h2 className="text-lg font-bold text-red-300">What to do right now (1930 first if money moved)</h2>
        <ol className="mt-3 list-decimal space-y-2 ps-5 text-zinc-100">
          {guide.whatToDoNow.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="tel:1930"
            className={`inline-flex min-h-11 items-center rounded-xl bg-red-500 px-4 text-sm font-bold text-white hover:bg-red-400 ${focusRing}`}
          >
            Call 1930 Helpline
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-11 items-center rounded-xl border border-zinc-600 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 ${focusRing}`}
          >
            Report on cybercrime.gov.in
          </a>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">How to check with Fraud Checker</h2>
        <p className="mt-2">
          Recommended tool: <strong className="text-emerald-300">{guide.howToCheck.tabLabel}</strong>.{" "}
          {guide.howToCheck.instructions}
        </p>
        <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Example scam input</p>
          <p className="mt-1 break-words font-mono text-xs text-zinc-200">{guide.howToCheck.samplePrompt}</p>
        </div>
        <div className="mt-4">
          <Link
            href="/"
            className={`inline-flex min-h-11 items-center rounded-xl bg-emerald-500 px-5 text-sm font-bold text-zinc-950 hover:bg-emerald-400 ${focusRing}`}
          >
            Open Fraud Checker →
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Official reporting &amp; awareness sources</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Fraud Checker is an independent tool. Always rely on official government and regulator channels below:
        </p>
        <ul className="mt-3 space-y-2.5">
          {guide.officialSources.map((src) => (
            <li key={src.url} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`font-semibold text-emerald-300 underline hover:text-emerald-200 ${focusRing}`}
              >
                {src.label}
              </a>
              <p className="mt-1 text-xs text-zinc-400">{src.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="text-lg font-bold text-zinc-100">Other scam guides</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {relatedGuides.map((g) => (
            <li key={g.slug} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <Link
                href={`/guides/${g.slug}`}
                className={`font-semibold text-emerald-300 underline hover:text-emerald-200 ${focusRing}`}
              >
                {g.shortTitle}
              </Link>
              <p className="mt-1 text-xs text-zinc-400">{g.directAnswer.slice(0, 110)}…</p>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
