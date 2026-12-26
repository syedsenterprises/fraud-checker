import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { SCAM_GUIDES, buildGuideJsonLd, getGuideBySlug } from "./guides";
import { LANGUAGE_OPTIONS } from "./i18n";
import {
  PRIVACY_SUMMARY_BY_LANG,
  clearAllLocalData,
  listStoredLocalData,
  readLocalPreferences,
  writeLocalElderMode,
  writeLocalLanguage,
} from "./preferences";
import {
  CONTACT_EMAIL,
  CORE_FAQS,
  LOCATION_LABEL,
  ORG_NAME,
  SITE_URL,
  buildAboutJsonLd,
  buildHomeJsonLd,
  buildPageMetadata,
} from "./seo";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

describe("SEO: sitemap, robots, metadata, and llms.txt", () => {
  it("lists all 13 public routes on https://fraud.syedsenterprises.org without duplicates or /api/ routes", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.length).toBe(13);
    expect(new Set(urls).size).toBe(13);

    const expectedPaths = [
      "",
      "/about",
      "/privacy",
      "/terms",
      "/disclaimer",
      "/contact",
      "/grievance",
      "/data-rights",
      "/refund",
      "/guides/digital-arrest-scam",
      "/guides/upi-refund-scam",
      "/guides/fake-kyc-scam",
      "/guides/otp-scam",
    ];

    for (const p of expectedPaths) {
      expect(urls).toContain(`${SITE_URL}${p}`);
    }
    expect(urls.some((u) => u.includes("/api/"))).toBe(false);
  });

  it("configures robots.txt allowing /, disallowing /api/, and pointing to canonical sitemap.xml", () => {
    const cfg = robots();
    expect(cfg.sitemap).toBe("https://fraud.syedsenterprises.org/sitemap.xml");
    const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
    expect(rules[0]?.allow).toBe("/");
    expect(rules[0]?.disallow).toContain("/api/");
  });

  it("builds unique canonical, Open Graph, and Twitter metadata per page", () => {
    const meta = buildPageMetadata({
      title: "Privacy Notice",
      description: "DPDP aligned notice",
      path: "/privacy",
    });
    expect(meta.title).toContain("Privacy Notice");
    expect(meta.alternates?.canonical).toBe("/privacy");
    expect(meta.openGraph && "url" in meta.openGraph ? meta.openGraph.url : "").toBe(
      "https://fraud.syedsenterprises.org/privacy",
    );
  });

  it("ships a complete public/llms.txt covering all trust and guide URLs", () => {
    const llmsPath = join(process.cwd(), "public", "llms.txt");
    expect(existsSync(llmsPath)).toBe(true);
    const content = readFileSync(llmsPath, "utf8");
    expect(content).toContain(SITE_URL);
    expect(content).toContain(CONTACT_EMAIL);
    expect(content).toContain(LOCATION_LABEL);
    expect(content).toContain(ORG_NAME);
    for (const g of SCAM_GUIDES) {
      expect(content).toContain(`${SITE_URL}/guides/${g.slug}`);
    }
    for (const route of ["/about", "/privacy", "/terms", "/disclaimer", "/contact", "/grievance", "/data-rights", "/refund"]) {
      expect(content).toContain(`${SITE_URL}${route}`);
    }
  });
});

describe("AEO / GEO: JSON-LD structured data validity and honesty", () => {
  it("serialises and parses Home JSON-LD with Organization, WebSite, WebApplication, and exact FAQPage match", () => {
    const raw = JSON.stringify(buildHomeJsonLd());
    const parsed = JSON.parse(raw) as { "@context": string; "@graph": Array<Record<string, unknown>> };

    expect(parsed["@context"]).toBe("https://schema.org");
    const types = parsed["@graph"].map((node) => node["@type"]);
    expect(types).toEqual(["Organization", "WebSite", "WebApplication", "FAQPage"]);

    // No invented ratings, reviews, awards, or user metrics
    expect(raw).not.toContain("aggregateRating");
    expect(raw).not.toContain('"review"');
    expect(raw).not.toContain('"award"');
    expect(raw).not.toContain("interactionStatistic");

    const faqNode = parsed["@graph"].find((n) => n["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    expect(faqNode.mainEntity.length).toBe(CORE_FAQS.length);
    CORE_FAQS.forEach((faq, idx) => {
      expect(faqNode.mainEntity[idx]?.name).toBe(faq.question);
      expect(faqNode.mainEntity[idx]?.acceptedAnswer.text).toBe(faq.answer);
    });
  });

  it("serialises and parses About JSON-LD and all 4 Scam Guide Article JSON-LD blocks cleanly", () => {
    const aboutParsed = JSON.parse(JSON.stringify(buildAboutJsonLd())) as {
      "@graph": Array<Record<string, unknown>>;
    };
    expect(aboutParsed["@graph"].map((n) => n["@type"])).toEqual(["Organization", "FAQPage"]);

    expect(SCAM_GUIDES.length).toBe(4);
    for (const guide of SCAM_GUIDES) {
      expect(getGuideBySlug(guide.slug)?.title).toBe(guide.title);
      const raw = JSON.stringify(buildGuideJsonLd(guide));
      const article = JSON.parse(raw) as Record<string, unknown>;
      expect(article["@type"]).toBe("Article");
      expect(article.mainEntityOfPage).toBe(`${SITE_URL}/guides/${guide.slug}`);
      expect(raw).not.toContain("aggregateRating");
      // Every guide must put 1930 in its immediate action steps
      expect(guide.whatToDoNow.join(" ")).toContain("1930");
    }
  });
});

describe("Consent & Data Rights: local preferences and one-click clear", () => {
  it("reads defaults, writes fc_lang and fc_elder, and clears all fc_* keys to zero", async () => {
    const store = new MemoryStorage();
    store.setItem("unrelated_key", "keep");

    expect(readLocalPreferences(store)).toEqual({ language: "en", elderMode: false });
    expect(listStoredLocalData(store)).toEqual([]);

    writeLocalLanguage("te", store);
    writeLocalElderMode(true, store);

    expect(readLocalPreferences(store)).toEqual({ language: "te", elderMode: true });
    expect(listStoredLocalData(store)).toEqual([
      { key: "fc_elder", value: "1" },
      { key: "fc_lang", value: "te" },
    ]);

    const cleared = await clearAllLocalData(store);
    expect(cleared.clearedKeys.sort()).toEqual(["fc_elder", "fc_lang"]);
    expect(cleared.remainingKeys).toEqual([]);
    expect(listStoredLocalData(store)).toEqual([]);
    expect(store.getItem("unrelated_key")).toBe("keep");
  });

  it("provides localised privacy & data-rights summary copy across all 14 languages", () => {
    for (const opt of LANGUAGE_OPTIONS) {
      const entry = PRIVACY_SUMMARY_BY_LANG[opt.id];
      expect(entry.summary.trim().length).toBeGreaterThan(10);
      expect(entry.privacyLabel.trim().length).toBeGreaterThan(2);
      expect(entry.dataRightsLabel.trim().length).toBeGreaterThan(2);
    }
  });
});

describe("Honesty, Brand Spelling, and Scope Boundary Sweep", () => {
  const filesToCheck = [
    "LICENSE",
    "SECURITY.md",
    "CONTRIBUTING.md",
    "CODE_OF_CONDUCT.md",
    "README.md",
    "public/llms.txt",
    "docs/PRIVACY_ARCHITECTURE.md",
    "docs/DEMO_SCRIPT.md",
    "docs/SUBMISSION.md",
    "src/lib/seo.ts",
    "src/lib/guides.ts",
    "src/components/OverviewSections.tsx",
    "src/components/SiteFooter.tsx",
    "src/app/about/page.tsx",
    "src/app/privacy/page.tsx",
    "src/app/terms/page.tsx",
    "src/app/disclaimer/page.tsx",
    "src/app/contact/page.tsx",
    "src/app/grievance/page.tsx",
    "src/app/data-rights/page.tsx",
    "src/app/refund/page.tsx",
    "src/app/guides/[slug]/page.tsx",
  ];

  it("contains zero forbidden product names, zero 'India\\'s first' or '100% safe' claims, and consistent Syeds Enterprises spelling", () => {
    for (const rel of filesToCheck) {
      const full = join(process.cwd(), rel);
      expect(existsSync(full), `Missing expected file: ${rel}`).toBe(true);
      const text = readFileSync(full, "utf8");
      const lower = text.toLowerCase();

      expect(lower, `Forbidden separate-product mention in ${rel}`).not.toContain("web3user");
      expect(lower, `Forbidden 'india's first' claim in ${rel}`).not.toContain("india's first");
      expect(lower, `Forbidden '100% safe' phrase in ${rel}`).not.toContain("100% safe");
      expect(text, `Misspelled brand 'Syed\\'s Enterprises' in ${rel}`).not.toContain("Syed's Enterprises");
      expect(text, `Misspelled brand 'Syed Enterprises' in ${rel}`).not.toContain("Syed Enterprises");
    }
  });

  it("includes real PNG screenshots referenced by README.md in docs/screenshots/", () => {
    for (const file of ["docs/screenshots/desktop-checker.png", "docs/screenshots/mobile-verdict.png"]) {
      const full = join(process.cwd(), file);
      expect(existsSync(full), `Missing screenshot: ${file}`).toBe(true);
      const buf = readFileSync(full);
      expect(buf.byteLength).toBeGreaterThan(20_000);
      // PNG magic bytes: 89 50 4E 47
      expect(buf[0]).toBe(0x89);
      expect(buf[1]).toBe(0x50);
      expect(buf[2]).toBe(0x4e);
      expect(buf[3]).toBe(0x47);
    }
  });
});
