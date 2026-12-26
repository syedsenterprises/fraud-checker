import Link from "next/link";
import { FOUNDER_NAME, LOCATION_LABEL, ORG_NAME } from "@/lib/seo";
import { SiteFooter } from "./SiteFooter";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

interface PageShellProps {
  title: string;
  lead: string;
  lastUpdated?: string;
  showAuthor?: boolean;
  jsonLd?: Record<string, unknown>;
  children: React.ReactNode;
}

export function PageShell({
  title,
  lead,
  lastUpdated,
  showAuthor = false,
  jsonLd,
  children,
}: PageShellProps) {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <Link href="/" className={`flex items-center gap-2.5 rounded-xl py-1 pr-2 ${focusRing}`}>
          <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8 shrink-0">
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
          <div>
            <span className="block text-base font-bold text-zinc-100">Fraud Checker</span>
            <span className="block text-xs text-zinc-400">by {ORG_NAME}</span>
          </div>
        </Link>

        <Link
          href="/"
          className={`inline-flex min-h-10 items-center rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 ${focusRing}`}
        >
          ← Back to Checker
        </Link>
      </header>

      <main className="mt-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100 sm:text-4xl">{title}</h1>
          <p className="text-base leading-relaxed text-zinc-300 sm:text-lg">{lead}</p>
          {(lastUpdated || showAuthor) && (
            <p className="text-xs text-zinc-400">
              {showAuthor && (
                <span>
                  By <strong className="text-zinc-200">{FOUNDER_NAME}</strong>, Founder, {ORG_NAME} ({LOCATION_LABEL})
                </span>
              )}
              {showAuthor && lastUpdated ? " · " : ""}
              {lastUpdated && <span>Last updated: {lastUpdated}</span>}
            </p>
          )}
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-zinc-300 sm:text-base">{children}</div>
      </main>

      <SiteFooter />
    </div>
  );
}
