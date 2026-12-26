import Link from "next/link";
import { SCAM_GUIDES } from "@/lib/guides";
import { CONTACT_EMAIL, LOCATION_LABEL, ORG_NAME } from "@/lib/seo";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

const TRUST_LINKS = [
  { href: "/about", label: "About & Methodology" },
  { href: "/privacy", label: "Privacy Notice" },
  { href: "/terms", label: "Terms of Use" },
  { href: "/disclaimer", label: "Disclaimer" },
  { href: "/data-rights", label: "Data Rights & Clear Data" },
  { href: "/grievance", label: "Grievance Officer" },
  { href: "/contact", label: "Contact" },
  { href: "/refund", label: "Pricing & Refund Policy" },
] as const;

interface SiteFooterProps {
  disclaimerText?: string;
}

export function SiteFooter({ disclaimerText }: SiteFooterProps) {
  return (
    <footer className="mt-14 border-t border-zinc-800 pt-8 text-xs leading-relaxed text-zinc-400">
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <p className="font-semibold text-zinc-200">Fraud Checker by {ORG_NAME}</p>
          <p className="mt-1 text-zinc-400">
            {disclaimerText ??
              "Rules-based risk assessment, not a guarantee. Results explain which warning signs were found. When in doubt, verify through official channels."}
          </p>
          <p className="mt-2 text-zinc-500">
            {LOCATION_LABEL} ·{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={`text-zinc-300 underline ${focusRing}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>

        <nav aria-label="Scam safety guides">
          <p className="font-semibold text-zinc-200">Scam Guides</p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link href="/" className={`text-zinc-300 hover:text-emerald-300 hover:underline ${focusRing}`}>
                Open Fraud Checker (7 tools)
              </Link>
            </li>
            {SCAM_GUIDES.map((g) => (
              <li key={g.slug}>
                <Link
                  href={`/guides/${g.slug}`}
                  className={`text-zinc-300 hover:text-emerald-300 hover:underline ${focusRing}`}
                >
                  {g.shortTitle}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Trust, privacy and compliance">
          <p className="font-semibold text-zinc-200">Trust &amp; Compliance</p>
          <ul className="mt-2 grid grid-cols-1 gap-1.5">
            {TRUST_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`text-zinc-300 hover:text-emerald-300 hover:underline ${focusRing}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-4 text-zinc-500">
        <p>
          Emergency cyber fraud helpline:{" "}
          <a className={`font-semibold text-red-300 underline ${focusRing}`} href="tel:1930">
            1930
          </a>{" "}
          ·{" "}
          <a
            className={`text-zinc-300 underline ${focusRing}`}
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
          >
            cybercrime.gov.in
          </a>{" "}
          ·{" "}
          <a
            className={`text-zinc-300 underline ${focusRing}`}
            href="https://sancharsaathi.gov.in"
            target="_blank"
            rel="noopener noreferrer"
          >
            Sanchar Saathi (Chakshu)
          </a>
        </p>
        <p>Code: MIT License · Brand &amp; logo © {ORG_NAME}</p>
      </div>
    </footer>
  );
}
