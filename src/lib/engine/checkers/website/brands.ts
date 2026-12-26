import type { Evidence } from "../../types";
import { getRegistrableDomain, getSubdomainPrefix, isIpHost, stripIpv6Brackets } from "./urlChecks";

export interface BrandDefinition {
  id: string;
  name: string;
  officialDomains: string[];
  /** Tokens matched cleanly on word/hyphen boundaries in domain/subdomain or page content. */
  strictTokens: string[];
  /** Distinctive brand substrings that rarely appear inside unrelated words. */
  distinctiveTerms: string[];
  /** Phrases used when scanning visible page title/text. */
  pagePhrases: RegExp[];
}

export const OFFICIAL_BRANDS: BrandDefinition[] = [
  {
    id: "sbi",
    name: "SBI (State Bank of India)",
    officialDomains: ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in", "yonosbi.com", "sbicard.com"],
    strictTokens: ["sbi"],
    distinctiveTerms: ["onlinesbi", "yonosbi", "sbicard", "statebankofindia"],
    pagePhrases: [/\bstate\s+bank\s+of\s+india\b/i, /\bonlinesbi\b/i, /\byono\s*sbi\b/i, /\bsbi\s+(?:bank|kyc|card|yono|net\s*banking|account)\b/i],
  },
  {
    id: "hdfc",
    name: "HDFC Bank",
    officialDomains: ["hdfcbank.com", "hdfc.com", "hdfcbank.bank.in"],
    strictTokens: ["hdfc"],
    distinctiveTerms: ["hdfcbank", "hdfc"],
    pagePhrases: [/\bhdfc\s+bank\b/i, /\bhdfcbank\b/i, /\bhdfc\s+(?:net\s*banking|kyc|credit\s+card|account)\b/i],
  },
  {
    id: "icici",
    name: "ICICI Bank",
    officialDomains: ["icicibank.com", "icici.com", "icicibank.bank.in"],
    strictTokens: ["icici"],
    distinctiveTerms: ["icicibank", "icici"],
    pagePhrases: [/\bicici\s+bank\b/i, /\bicicibank\b/i, /\bicici\s+(?:net\s*banking|kyc|imobile|account)\b/i],
  },
  {
    id: "axis",
    name: "Axis Bank",
    officialDomains: ["axisbank.com", "axis.bank.in"],
    strictTokens: ["axisbank"],
    distinctiveTerms: ["axisbank"],
    pagePhrases: [/\baxis\s+bank\b/i, /\baxisbank\b/i],
  },
  {
    id: "kotak",
    name: "Kotak Mahindra Bank",
    officialDomains: ["kotak.com", "kotakbank.com", "kotak.bank.in"],
    strictTokens: ["kotak"],
    distinctiveTerms: ["kotak", "kotakbank", "kotakmahindra"],
    pagePhrases: [/\bkotak\s+mahindra\b/i, /\bkotak\s+bank\b/i, /\bkotak\s*811\b/i],
  },
  {
    id: "pnb",
    name: "Punjab National Bank (PNB)",
    officialDomains: ["pnbindia.in", "netpnb.com", "pnb.bank.in"],
    strictTokens: ["pnb"],
    distinctiveTerms: ["pnbindia", "netpnb", "punjabnationalbank"],
    pagePhrases: [/\bpunjab\s+national\s+bank\b/i, /\bpnb\s+(?:bank|kyc|net\s*banking|one)\b/i],
  },
  {
    id: "bob",
    name: "Bank of Baroda",
    officialDomains: ["bankofbaroda.in", "bankofbaroda.co.in", "bobibanking.com", "bankofbaroda.bank.in"],
    strictTokens: ["bob"],
    distinctiveTerms: ["bankofbaroda", "bobibanking", "bobworld"],
    pagePhrases: [/\bbank\s+of\s+baroda\b/i, /\bbob\s*world\b/i, /\bbobibanking\b/i],
  },
  {
    id: "paytm",
    name: "Paytm",
    officialDomains: ["paytm.com", "paytmbank.com", "paytm.in"],
    strictTokens: ["paytm"],
    distinctiveTerms: ["paytm", "paytmbank"],
    pagePhrases: [/\bpaytm\b/i],
  },
  {
    id: "phonepe",
    name: "PhonePe",
    officialDomains: ["phonepe.com"],
    strictTokens: ["phonepe"],
    distinctiveTerms: ["phonepe"],
    pagePhrases: [/\bphonepe\b/i, /\bphone\s*pe\b/i],
  },
  {
    id: "gpay",
    name: "Google Pay",
    officialDomains: ["pay.google.com", "gpay.app.goo.gl"],
    strictTokens: ["gpay", "googlepay"],
    distinctiveTerms: ["googlepay", "gpay"],
    pagePhrases: [/\bgoogle\s+pay\b/i, /\bgpay\b/i],
  },
  {
    id: "bhim",
    name: "BHIM UPI",
    officialDomains: ["bhimupi.org.in"],
    strictTokens: ["bhim", "bhimupi"],
    distinctiveTerms: ["bhimupi"],
    pagePhrases: [/\bbhim\s+upi\b/i, /\bbhim\s+app\b/i],
  },
  {
    id: "uidai",
    name: "UIDAI / Aadhaar",
    officialDomains: ["uidai.gov.in"],
    strictTokens: ["uidai", "aadhaar", "aadhar"],
    distinctiveTerms: ["uidai", "aadhaar", "aadhar", "myaadhaar"],
    pagePhrases: [/\buidai\b/i, /\bmy\s*aadhaar\b/i, /\baadhaa?r\s+(?:update|portal|card|verification|kyc)\b/i],
  },
  {
    id: "incometax",
    name: "Income Tax India",
    officialDomains: ["incometax.gov.in", "incometaxindia.gov.in"],
    strictTokens: ["incometax"],
    distinctiveTerms: ["incometax", "incometaxindia"],
    pagePhrases: [/\bincome\s+tax\s+(?:department|india|e-?filing|refund)\b/i],
  },
  {
    id: "irctc",
    name: "IRCTC",
    officialDomains: ["irctc.co.in", "irctc.com"],
    strictTokens: ["irctc"],
    distinctiveTerms: ["irctc"],
    pagePhrases: [/\birctc\b/i],
  },
  {
    id: "epfo",
    name: "EPFO",
    officialDomains: ["epfindia.gov.in"],
    strictTokens: ["epfo", "epfindia"],
    distinctiveTerms: ["epfo", "epfindia"],
    pagePhrases: [/\bepfo\b/i, /\bemployees'?\s+provident\s+fund\b/i],
  },
  {
    id: "rbi",
    name: "Reserve Bank of India (RBI)",
    officialDomains: ["rbi.org.in"],
    strictTokens: ["rbi"],
    distinctiveTerms: ["reservebankofindia"],
    pagePhrases: [/\breserve\s+bank\s+of\s+india\b/i, /\brbi\s+(?:verification|portal|account|notice|guidelines)\b/i],
  },
  {
    id: "npci",
    name: "NPCI",
    officialDomains: ["npci.org.in"],
    strictTokens: ["npci"],
    distinctiveTerms: ["npci"],
    pagePhrases: [/\bnpci\b/i, /\bnational\s+payments\s+corporation\b/i],
  },
  {
    id: "cybercrime",
    name: "National Cyber Crime Portal",
    officialDomains: ["cybercrime.gov.in"],
    strictTokens: ["cybercrime"],
    distinctiveTerms: ["cybercrime"],
    pagePhrases: [/\bcybercrime\.gov\.in\b/i, /\bnational\s+cyber\s*crime\b/i],
  },
];

export function findOfficialBrand(hostname: string): BrandDefinition | null {
  const host = stripIpv6Brackets(hostname).toLowerCase().replace(/\.+$/, "");
  if (!host || isIpHost(host)) return null;
  for (const brand of OFFICIAL_BRANDS) {
    for (const official of brand.officialDomains) {
      if (host === official || host.endsWith(`.${official}`)) {
        return brand;
      }
    }
  }
  return null;
}

function tokenizeLabel(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[.-]+/)
    .filter(Boolean);
}

function matchesBrandInText(labelText: string, brand: BrandDefinition): boolean {
  const tokens = tokenizeLabel(labelText);
  const compact = labelText.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const tok of brand.strictTokens) {
    if (tokens.includes(tok)) return true;
    // Also match token joined directly with digits, e.g. sbi24, rbi1930
    if (tokens.some((t) => new RegExp(`^${tok}\\d+$|^\\d+${tok}$`).test(t))) return true;
  }
  for (const term of brand.distinctiveTerms) {
    if (compact.includes(term)) return true;
  }
  return false;
}

function normalizeHomoglyphs(s: string): string {
  return s
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/rn/g, "m")
    .replace(/vv/g, "w");
}

/** Optimal string alignment (restricted Damerau-Levenshtein) edit distance. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function findTyposquatMatch(
  registrable: string,
): { brand: BrandDefinition; officialDomain: string; distance: number } | null {
  if (!registrable) return null;
  const candidateSld = registrable.split(".")[0] ?? "";
  const normRegistrable = normalizeHomoglyphs(registrable);
  const normSld = normalizeHomoglyphs(candidateSld);

  for (const brand of OFFICIAL_BRANDS) {
    for (const official of brand.officialDomains) {
      if (registrable === official) continue;
      const officialSld = official.split(".")[0] ?? "";

      // Full registrable domain edit distance (catches hdfcbnak.com, sb1.co.in, paytm.cm, uidai.gov.cm)
      const rawFullDist = editDistance(registrable, official);
      const normFullDist = editDistance(normRegistrable, official);
      const fullDist = Math.min(rawFullDist, normFullDist);
      const fullThreshold = officialSld.length >= 6 ? 2 : 1;
      if (rawFullDist > 0 && fullDist <= fullThreshold) {
        return { brand, officialDomain: official, distance: Math.max(1, fullDist) };
      }

      // SLD edit distance for distinctive >= 5-char brand names (catches paytm -> paytrn, hdfcbank -> hdfcbnak.xyz)
      if (officialSld.length >= 5 && candidateSld !== officialSld) {
        const sldDist = Math.min(editDistance(candidateSld, officialSld), editDistance(normSld, officialSld));
        const sldThreshold = officialSld.length >= 8 ? 2 : 1;
        if (sldDist <= sldThreshold) {
          return { brand, officialDomain: official, distance: Math.max(1, sldDist) };
        }
      }
    }
  }
  return null;
}

export interface BrandCheckResult {
  officialBrand: BrandDefinition | null;
  evidence: Evidence[];
}

export function checkBrandImpersonation(hostname: string, checkedAt?: string): BrandCheckResult {
  const host = stripIpv6Brackets(hostname).toLowerCase().replace(/\.+$/, "");
  const officialBrand = findOfficialBrand(host);
  const evidence: Evidence[] = [];
  const source = "Brand registry";

  if (officialBrand) {
    evidence.push({
      id: "official_domain",
      title: `Matches verified official domain for ${officialBrand.name}`,
      explanation:
        "This hostname belongs to the official domain list. Other checks (HTTPS, redirects, page forms) still ran.",
      points: 0,
      matchedText: [host],
      source,
      checkedAt,
    });
    return { officialBrand, evidence };
  }

  if (!host || isIpHost(host)) {
    return { officialBrand: null, evidence };
  }

  const registrable = getRegistrableDomain(host);
  const subdomain = getSubdomainPrefix(host, registrable);

  // 1. Brand or official domain placed inside the subdomain of an unrelated domain
  if (subdomain) {
    const matchedSubBrand = OFFICIAL_BRANDS.find(
      (b) =>
        matchesBrandInText(subdomain, b) ||
        b.officialDomains.some((d) => subdomain === d || subdomain.includes(d)),
    );
    if (matchedSubBrand) {
      evidence.push({
        id: "brand_in_subdomain",
        title: `Uses ${matchedSubBrand.name} in a subdomain of an unrelated site (${registrable})`,
        explanation:
          "Scammers put a trusted bank or government name in the subdomain (left side) while hosting the site on an unrelated domain.",
        points: 40,
        matchedText: [host],
        category: "impersonation",
        source,
        checkedAt,
      });
    }
  }

  // 2. Typosquatting by edit distance / look-alike substitution (check before substring brand match)
  const typo = findTyposquatMatch(registrable);
  if (typo) {
    evidence.push({
      id: "brand_typosquat",
      title: `Look-alike (typosquat) of ${typo.brand.name}'s official domain (${typo.officialDomain})`,
      explanation:
        "The domain spelling is within 1-2 character edits or look-alike substitutions of an official domain.",
      points: 40,
      matchedText: [`${registrable} ≈ ${typo.officialDomain}`],
      category: "impersonation",
      source,
      checkedAt,
    });
  } else {
    // 3. Brand name embedded inside a non-official registrable domain
    const domainBrand = OFFICIAL_BRANDS.find((b) => matchesBrandInText(registrable, b));
    if (domainBrand) {
      evidence.push({
        id: "brand_in_domain",
        title: `Domain borrows ${domainBrand.name} name but is not an official domain`,
        explanation: `This domain is not in our verified list for ${domainBrand.name} (${domainBrand.officialDomains.join(", ")}).`,
        points: 35,
        matchedText: [registrable],
        category: "impersonation",
        source,
        checkedAt,
      });
    }
  }

  return { officialBrand: null, evidence };
}

export function checkPageBrandImpersonation(
  title: string,
  visibleText: string,
  finalHostname: string,
  checkedAt?: string,
): Evidence[] {
  if (findOfficialBrand(finalHostname)) return [];

  const sampleText = visibleText.slice(0, 8000);
  const matchedBrands: { brand: BrandDefinition; hits: string[] }[] = [];

  for (const brand of OFFICIAL_BRANDS) {
    const titleHits: string[] = [];
    const bodyHits: string[] = [];
    for (const re of brand.pagePhrases) {
      const tm = title.match(re);
      if (tm) titleHits.push(tm[0]);
      const bm = sampleText.match(new RegExp(re.source, "gi"));
      if (bm) bodyHits.push(...bm);
    }
    // Flag when brand appears in the page <title> OR appears multiple times in the page text.
    if (titleHits.length > 0 || bodyHits.length >= 2) {
      matchedBrands.push({
        brand,
        hits: [...new Set([...titleHits, ...bodyHits])].slice(0, 4),
      });
    }
  }

  if (matchedBrands.length === 0) return [];

  const primary = matchedBrands[0];
  return [
    {
      id: "page_brand_impersonation",
      title: `Page presents itself as ${primary.brand.name} on an unofficial domain`,
      explanation: `The page title or content prominently references ${primary.brand.name}, but the site (${finalHostname}) is not an official ${primary.brand.name} domain.`,
      points: 35,
      matchedText: primary.hits,
      category: "impersonation",
      source: "Page inspection",
      checkedAt,
    },
  ];
}
