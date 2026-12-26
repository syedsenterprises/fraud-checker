import { extractEntities } from "../../extract";
import { buildReport } from "../../report";
import type { AnalysisInput, Checker, Evidence, ExtractedEntities, RiskReport, SourceStatus } from "../../types";
import { OFFICIAL_BRANDS, type BrandDefinition } from "../website/brands";
import { getRegistrableDomain, normalizeWebsiteUrl, runUrlChecks, stripIpv6Brackets } from "../website/urlChecks";

export const APP_PERMISSIONS = [
  { id: "sms", label: "SMS" },
  { id: "accessibility", label: "Accessibility" },
  { id: "screen_overlay", label: "Screen overlay" },
  { id: "device_admin", label: "Device admin" },
  { id: "contacts", label: "Contacts" },
  { id: "call_logs", label: "Call logs" },
  { id: "install_unknown_apps", label: "Install unknown apps" },
  { id: "camera", label: "Camera" },
  { id: "microphone", label: "Microphone" },
  { id: "location", label: "Location" },
] as const;

export type AppPermission = (typeof APP_PERMISSIONS)[number]["id"];

export interface AppCheckInput {
  storeUrl?: string;
  appName?: string;
  developerName?: string;
  permissions?: AppPermission[];
  apkFromStranger?: boolean;
}

export interface ParsedStoreLink {
  store: "play_store" | "app_store" | "fake_store" | "unofficial_apk" | "other" | "invalid";
  host: string;
  packageId: string | null;
  appSlug: string | null;
}

const KNOWN_OFFICIAL_META: Record<string, { devs: string[]; pkgPrefixes: string[]; appleIds: string[] }> = {
  sbi: { devs: ["state bank of india", "sbi cards", "sbi general"], pkgPrefixes: ["com.sbi."], appleIds: ["986274945"] },
  hdfc: { devs: ["hdfc bank"], pkgPrefixes: ["com.snapwork.hdfc", "com.hdfc"], appleIds: ["515891771"] },
  icici: { devs: ["icici bank"], pkgPrefixes: ["com.csam.icici", "com.icici"], appleIds: ["375276006"] },
  axis: { devs: ["axis bank"], pkgPrefixes: ["com.axis.mobile", "com.axis."], appleIds: ["699582556"] },
  kotak: { devs: ["kotak mahindra"], pkgPrefixes: ["com.msf.kbank", "com.kotak"], appleIds: ["622363400"] },
  pnb: { devs: ["punjab national bank"], pkgPrefixes: ["com.version1", "com.pnb"], appleIds: ["1476444625"] },
  bob: { devs: ["bank of baroda"], pkgPrefixes: ["com.bankofbaroda"], appleIds: ["1564362706"] },
  paytm: { devs: ["one97 communications", "paytm"], pkgPrefixes: ["net.one97.paytm", "com.paytm"], appleIds: ["473941634"] },
  phonepe: { devs: ["phonepe"], pkgPrefixes: ["com.phonepe."], appleIds: ["1170055821"] },
  gpay: { devs: ["google llc"], pkgPrefixes: ["com.google.android.apps.nbu.paisa.user"], appleIds: ["1193357041"] },
  bhim: { devs: ["national payments corporation", "npci"], pkgPrefixes: ["in.org.npci.upiapp"], appleIds: ["1200315258"] },
  uidai: { devs: ["uidai", "unique identification authority"], pkgPrefixes: ["in.gov.uidai"], appleIds: ["1479619101"] },
  incometax: { devs: ["income tax department"], pkgPrefixes: ["in.gov.incometax"], appleIds: [] },
  irctc: { devs: ["irctc", "centre for railway information"], pkgPrefixes: ["cris.org.in.prs.ima"], appleIds: ["1386197253"] },
  epfo: { devs: ["epfo", "employees' provident fund"], pkgPrefixes: ["in.gov.epfo"], appleIds: [] },
  rbi: { devs: ["reserve bank of india"], pkgPrefixes: ["in.org.rbi"], appleIds: [] },
  npci: { devs: ["national payments corporation"], pkgPrefixes: ["in.org.npci"], appleIds: [] },
  cybercrime: { devs: ["i4c", "ministry of home affairs", "cyber crime"], pkgPrefixes: ["in.gov.cybercrime"], appleIds: [] },
};

const REMOTE_ACCESS_RE =
  /\b(?:any\s?desk|team\s?viewer|quick\s?support|rust\s?desk|air\s?droid|ammyy|ultra\s?viewer|rescue\s?assist|hop\s?to\s?desk|splashtop|screen\s?connect|zoho\s+assist)\b/i;
const LOAN_APP_RE =
  /\b(?:instant\s+loan|quick\s+loan|easy\s+loan|cash\s+loan|rupee\s+loan|fast\s+loan|personal\s+loan|micro\s+loan|loan\s+app|credit\s+cash|paise\s+loan|salary\s+advance)\b/i;
const UPFRONT_FEE_RE = /\b(?:upfront|processing|registration|advance|verification|release)\s+(?:fee|fees|charges?|deposit)\b/i;
const UNOFFICIAL_APK_HOSTS =
  /(?:apkpure|apkcombo|apkmirror|apkdone|happymod|modapk|apkdownload|uptodown|9apps|aptoide|mediafire|mega\.nz|drive\.google\.com)/i;
const FAKE_STORE_HOST_RE =
  /(?:play[-_.]?google|google[-_.]?play|playstore|app[-_.]?store|apps[-_.]?apple|apple[-_.]?app|itunes[-_.]?apple|android[-_.]?apk)/i;
const PLAY_PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)+$/;
const SUSPICIOUS_PKG_WORDS = /(?:kyc|update|verify|reward|cashback|challan|rto|loan|mod|hack|crack|apk)/i;

function safeDecodeUri(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function parseStoreLink(rawUrl: string): ParsedStoreLink | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const norm = normalizeWebsiteUrl(trimmed);
  if (!norm.ok) {
    return { store: "invalid", host: "", packageId: null, appSlug: null };
  }

  const host = stripIpv6Brackets(norm.url.hostname).toLowerCase().replace(/\.+$/, "");
  const path = norm.url.pathname;
  const full = `${host}${path}${norm.url.search}`;

  if (/\.(?:apk|xapk|apks|aab)(?:\b|$|\?|#)/i.test(path) || UNOFFICIAL_APK_HOSTS.test(host)) {
    return { store: "unofficial_apk", host, packageId: norm.url.searchParams.get("id"), appSlug: null };
  }

  if (host === "play.google.com" && path.startsWith("/store/apps")) {
    const idParam = norm.url.searchParams.get("id")?.trim() ?? null;
    const packageId = idParam && PLAY_PACKAGE_RE.test(idParam) ? idParam : null;
    return { store: "play_store", host, packageId, appSlug: null };
  }

  if ((host === "apps.apple.com" || host === "itunes.apple.com") && /\/id\d+/i.test(path)) {
    const idMatch = path.match(/\/id(\d+)/i);
    const slugMatch = path.match(/\/app\/([^/]+)\/id\d+/i);
    return {
      store: "app_store",
      host,
      packageId: idMatch ? `id${idMatch[1]}` : null,
      appSlug: slugMatch ? safeDecodeUri(slugMatch[1]).replace(/-/g, " ") : null,
    };
  }

  if (
    FAKE_STORE_HOST_RE.test(host) ||
    host.includes("play.google.com") ||
    host.includes("apps.apple.com")
  ) {
    const idParam = norm.url.searchParams.get("id")?.trim() ?? null;
    return { store: "fake_store", host, packageId: idParam, appSlug: null };
  }

  if (/\/store\/apps\/details/i.test(full)) {
    return { store: "fake_store", host, packageId: norm.url.searchParams.get("id"), appSlug: null };
  }

  return { store: "other", host, packageId: null, appSlug: null };
}

const AMBIGUOUS_TOKENS = new Set(["bob"]);

function findBrandMention(text: string): BrandDefinition | null {
  const lower = text.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, "");
  for (const brand of OFFICIAL_BRANDS) {
    if (brand.pagePhrases.some((re) => re.test(text))) return brand;
    if (
      brand.strictTokens
        .filter((tok) => !AMBIGUOUS_TOKENS.has(tok))
        .some((tok) => new RegExp(`\\b${tok}\\b`, "i").test(lower))
    ) {
      return brand;
    }
    if (brand.distinctiveTerms.some((term) => compact.includes(term))) return brand;
  }
  return null;
}

function isOfficialMatchForBrand(
  brand: BrandDefinition,
  developerName: string,
  parsed: ParsedStoreLink | null,
): boolean {
  const meta = KNOWN_OFFICIAL_META[brand.id];
  if (!meta) return false;
  const devLower = developerName.trim().toLowerCase();
  if (devLower && meta.devs.some((d) => devLower.includes(d))) return true;
  if (parsed?.store === "play_store" && parsed.packageId) {
    const pkgLower = parsed.packageId.toLowerCase();
    if (meta.pkgPrefixes.some((p) => pkgLower.startsWith(p.toLowerCase()))) return true;
  }
  if (parsed?.store === "app_store" && parsed.packageId) {
    const numId = parsed.packageId.replace(/^id/i, "");
    if (meta.appleIds.includes(numId)) return true;
  }
  return false;
}

function emptyEntities(storeUrl?: string): ExtractedEntities {
  const base = storeUrl?.trim() ? extractEntities(storeUrl) : { urls: [], phones: [], upiIds: [], emails: [], amounts: [], deadlines: [] };
  if (storeUrl?.trim()) {
    const norm = normalizeWebsiteUrl(storeUrl);
    if (norm.ok && !base.urls.includes(norm.normalized)) {
      base.urls = [norm.normalized, ...base.urls];
    }
  }
  return base;
}

export function analyzeApp(input: AppCheckInput): RiskReport {
  const checkedAt = new Date().toISOString();
  const storeUrl = (input.storeUrl ?? "").trim();
  const appName = (input.appName ?? "").trim();
  const developerName = (input.developerName ?? "").trim();
  const permissions = new Set<AppPermission>(input.permissions ?? []);
  const apkFromStranger = Boolean(input.apkFromStranger);

  const evidence: Evidence[] = [];
  const parsed = storeUrl ? parseStoreLink(storeUrl) : null;

  // 1. APK / unknown-source install from stranger or "bank officer" = STOP
  if (apkFromStranger) {
    evidence.push({
      id: "apk_from_stranger",
      title: "APK / install link sent by a stranger or caller",
      explanation:
        "Installing an APK sent over WhatsApp, SMS or by a 'bank officer' is one of the most common ways scammers hijack phones to steal OTPs and drain bank accounts.",
      points: 60,
      matchedText: ["Install link / APK sent by someone"],
      category: "malicious_link",
      forcesStop: true,
      source: "App risk rules",
      checkedAt,
    });
  }

  // 2. Store domain authenticity & package ID parsing
  if (parsed) {
    if (parsed.store === "invalid") {
      evidence.push({
        id: "app_invalid_url",
        title: "Invalid or unsupported app link",
        explanation: "The link could not be parsed as a valid http:// or https:// store URL.",
        points: 25,
        matchedText: [storeUrl],
        category: "malicious_link",
        source: "Store URL check",
        checkedAt,
      });
    } else if (parsed.store === "fake_store") {
      evidence.push({
        id: "app_fake_store_domain",
        title: "Fake app store look-alike domain",
        explanation: `This link imitates Google Play or the Apple App Store on an unofficial domain (${parsed.host}). Genuine Android apps are hosted only on play.google.com and iOS apps on apps.apple.com.`,
        points: 60,
        matchedText: [parsed.host],
        category: "malicious_link",
        forcesStop: true,
        source: "Store URL check",
        checkedAt,
      });
    } else if (parsed.store === "unofficial_apk") {
      evidence.push({
        id: "app_unofficial_apk_link",
        title: "Direct APK download or unofficial app mirror",
        explanation:
          "This link points to an APK file or unofficial download site rather than Google Play or the Apple App Store. Unverified APKs can contain hidden malware.",
        points: 60,
        matchedText: [storeUrl],
        category: "malicious_link",
        forcesStop: true,
        source: "Store URL check",
        checkedAt,
      });
    } else if (parsed.store === "play_store") {
      if (parsed.packageId) {
        evidence.push({
          id: "app_genuine_play_store",
          title: "Hosted on official Google Play Store domain",
          explanation:
            "The link points to play.google.com. Remember that scammers occasionally upload fake apps to Play Store too — always verify the developer name and reviews.",
          points: 0,
          matchedText: [`Package ID: ${parsed.packageId}`],
          source: "Store URL check",
          checkedAt,
        });
      } else {
        evidence.push({
          id: "app_missing_package_id",
          title: "Google Play link is missing a valid app package ID",
          explanation:
            "The link points to play.google.com, but no valid '?id=' package identifier was found, so the specific app could not be verified.",
          points: 25,
          matchedText: [storeUrl],
          category: "malicious_link",
          source: "Store URL check",
          checkedAt,
        });
      }
    } else if (parsed.store === "app_store") {
      evidence.push({
        id: "app_genuine_app_store",
        title: "Hosted on official Apple App Store domain",
        explanation:
          "The link points to apps.apple.com. Always verify the developer name and official website before installing.",
        points: 0,
        matchedText: [
          parsed.packageId
            ? `App Store ID: ${parsed.packageId}${parsed.appSlug ? ` (${parsed.appSlug})` : ""}`
            : parsed.host,
        ],
        source: "Store URL check",
        checkedAt,
      });
    } else if (parsed.store === "other") {
      const norm = normalizeWebsiteUrl(storeUrl);
      if (norm.ok) {
        evidence.push(...runUrlChecks(norm.url, { checkedAt }));
        evidence.push({
          id: "app_non_store_link",
          title: `App link is not a verified app store (${getRegistrableDomain(parsed.host) || parsed.host})`,
          explanation:
            "Apps should be installed directly from Google Play (play.google.com) or the Apple App Store (apps.apple.com), not from arbitrary websites.",
          points: 30,
          matchedText: [parsed.host],
          category: "malicious_link",
          source: "Store URL check",
          checkedAt,
        });
      }
    }
  }

  // 3. Brand impersonation in app name, developer name, or package ID
  const combinedText = [appName, developerName, parsed?.packageId ?? "", parsed?.appSlug ?? ""]
    .filter(Boolean)
    .join(" ");
  const mentionedBrand = combinedText ? findBrandMention(combinedText) : null;
  if (mentionedBrand) {
    const verifiedOfficial = isOfficialMatchForBrand(mentionedBrand, developerName, parsed);
    if (verifiedOfficial) {
      evidence.push({
        id: "app_official_brand_match",
        title: `Matches known official details for ${mentionedBrand.name}`,
        explanation:
          "The developer name or store package ID aligns with our reference list for this organisation. Always double-check permissions before installing.",
        points: 0,
        matchedText: [developerName || parsed?.packageId || mentionedBrand.name],
        source: "Brand registry",
        checkedAt,
      });
    } else {
      const hasLureWord = SUSPICIOUS_PKG_WORDS.test(combinedText);
      evidence.push({
        id: "app_brand_impersonation",
        title: `May impersonate ${mentionedBrand.name}`,
        explanation: hasLureWord
          ? `The app name or package ID references ${mentionedBrand.name} together with lure words (such as KYC, update, reward or loan) without matching the known official developer or package.`
          : `The app or package references ${mentionedBrand.name}, but the developer or package ID does not match our known official list. Verify from ${mentionedBrand.name}'s official website.`,
        points: hasLureWord ? 45 : 35,
        matchedText: [appName || parsed?.packageId || developerName].filter(Boolean),
        category: "impersonation",
        source: "Brand registry",
        checkedAt,
      });
    }
  }

  // 4. Remote-access app name
  const remoteMatch = combinedText.match(REMOTE_ACCESS_RE);
  if (remoteMatch) {
    evidence.push({
      id: "app_remote_access",
      title: "Remote-access / screen-control app detected",
      explanation:
        "Apps like AnyDesk, TeamViewer or QuickSupport let another person view and control your phone. Never install these at the request of a caller, bank agent or customer-care number.",
      points: 45,
      matchedText: [remoteMatch[0]],
      category: "remote_access",
      source: "App risk rules",
      checkedAt,
    });
  }

  // 5. Loan-app red flags
  const isLoanApp = LOAN_APP_RE.test(combinedText);
  const hasSensitiveHarvestPerm =
    permissions.has("contacts") || permissions.has("sms") || permissions.has("call_logs");
  if (isLoanApp && hasSensitiveHarvestPerm) {
    const hits = ["contacts", "sms", "call_logs"].filter((p) => permissions.has(p as AppPermission));
    evidence.push({
      id: "app_predatory_loan_flags",
      title: "Instant loan app requesting contacts, SMS or call logs",
      explanation:
        "Predatory loan apps ask for contacts, SMS and call logs to harass or blackmail borrowers. Genuine RBI-regulated lenders do not require access to your contact list.",
      points: 45,
      matchedText: [appName || "loan app", ...hits.map((h) => `permission: ${h}`)],
      category: "advance_fee",
      source: "Permission analysis",
      checkedAt,
    });
  }
  if (isLoanApp && UPFRONT_FEE_RE.test(combinedText)) {
    evidence.push({
      id: "app_loan_upfront_fee",
      title: "Loan app mentions an upfront or processing fee",
      explanation: "Fake loan apps ask for a fee before releasing money and never disburse the loan.",
      points: 30,
      matchedText: [combinedText.match(UPFRONT_FEE_RE)?.[0] ?? "upfront fee"],
      category: "advance_fee",
      source: "App risk rules",
      checkedAt,
    });
  }

  // 6. Dangerous permissions & combinations
  const hasSms = permissions.has("sms");
  const hasAcc = permissions.has("accessibility");
  const hasOverlay = permissions.has("screen_overlay");

  if (hasSms && hasAcc) {
    evidence.push({
      id: "perm_sms_accessibility_combo",
      title: "Dangerous permission combo: SMS + Accessibility",
      explanation:
        "Together, SMS and Accessibility permissions allow a malicious app to read your OTPs, see everything on screen, and tap banking buttons on its own.",
      points: 60,
      matchedText: ["SMS", "Accessibility"],
      category: "remote_access",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (hasOverlay && hasAcc) {
    evidence.push({
      id: "perm_overlay_accessibility_combo",
      title: "Dangerous permission combo: Screen overlay + Accessibility",
      explanation:
        "Screen overlay plus Accessibility lets an app draw fake login screens over your real banking app and capture your PIN or password.",
      points: 60,
      matchedText: ["Screen overlay", "Accessibility"],
      category: "remote_access",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (permissions.has("device_admin")) {
    evidence.push({
      id: "perm_device_admin",
      title: "Requests Device Admin permission",
      explanation:
        "Device Admin makes an app very difficult to uninstall and can lock or wipe your device. Ordinary consumer apps almost never need this.",
      points: 35,
      matchedText: ["Device admin"],
      category: "malicious_link",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (permissions.has("install_unknown_apps")) {
    evidence.push({
      id: "perm_install_unknown_apps",
      title: "Requests 'Install unknown apps' permission",
      explanation:
        "This lets the app silently download and install extra malware apps outside the Play Store.",
      points: 35,
      matchedText: ["Install unknown apps"],
      category: "malicious_link",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (hasAcc && !hasSms && !hasOverlay) {
    evidence.push({
      id: "perm_accessibility_alone",
      title: "Requests Accessibility permission",
      explanation:
        "Accessibility lets an app read screen content and perform taps. Grant it only to trusted accessibility tools, never to banking or KYC apps.",
      points: 25,
      matchedText: ["Accessibility"],
      category: "remote_access",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (hasSms && !hasAcc) {
    evidence.push({
      id: "perm_sms_alone",
      title: "Requests SMS read permission",
      explanation: "SMS access can expose bank alerts and OTPs. Only allow it if you clearly understand why the app needs it.",
      points: 15,
      matchedText: ["SMS"],
      category: "otp_fraud",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (hasOverlay && !hasAcc) {
    evidence.push({
      id: "perm_overlay_alone",
      title: "Requests Screen overlay permission",
      explanation: "Drawing over other apps can be abused for fake login overlays. Be cautious with financial or unknown apps.",
      points: 15,
      matchedText: ["Screen overlay"],
      category: "malicious_link",
      source: "Permission analysis",
      checkedAt,
    });
  }

  if (permissions.has("contacts") && permissions.has("call_logs") && !(isLoanApp && hasSensitiveHarvestPerm)) {
    evidence.push({
      id: "perm_contacts_call_logs",
      title: "Requests both Contacts and Call logs",
      explanation: "Combined access to contacts and call history exposes your social circle. Avoid granting it to unrelated apps.",
      points: 20,
      matchedText: ["Contacts", "Call logs"],
      category: "malicious_link",
      source: "Permission analysis",
      checkedAt,
    });
  }

  const benignPerms = (["camera", "microphone", "location"] as const).filter((p) => permissions.has(p));
  if (benignPerms.length > 0) {
    evidence.push({
      id: "perm_common_context",
      title: "Common device permissions selected (context only)",
      explanation:
        "Camera, microphone and location are normal for many everyday apps. Review whether this specific app genuinely needs them.",
      points: 0,
      matchedText: benignPerms.map((p) => p[0].toUpperCase() + p.slice(1)),
      source: "Permission analysis",
      checkedAt,
    });
  }

  const sources: SourceStatus[] = [
    {
      name: "Store URL & package parser",
      status: storeUrl ? "checked" : "not_checked",
      checkedAt: storeUrl ? checkedAt : undefined,
      detail: storeUrl ? parsed?.store.replace(/_/g, " ") : "No store link provided",
    },
    {
      name: "Brand & developer registry",
      status: combinedText ? "checked" : "not_checked",
      checkedAt: combinedText ? checkedAt : undefined,
      detail: "Checked against major Indian banks, UPI apps and government bodies",
    },
    {
      name: "Permission combination rules",
      status: permissions.size > 0 ? "checked" : "not_checked",
      checkedAt: permissions.size > 0 ? checkedAt : undefined,
      detail: permissions.size > 0 ? `${permissions.size} permission(s) declared` : "No permissions selected",
    },
    {
      name: "APK binary scanning",
      status: "not_checked",
      detail: "Not available yet — we analyse only the link and declared details",
    },
  ];

  const report = buildReport("app", evidence, emptyEntities(storeUrl), { sources });
  if (report.verdict !== "LOOKS_OK") {
    return {
      ...report,
      nextSteps: [
        "Do not install this app (and uninstall it immediately if already installed).",
        "Never install APKs sent on WhatsApp, SMS or email.",
        ...report.nextSteps.filter((s) => !s.toLowerCase().includes("install any apk")),
      ],
    };
  }
  return report;
}

export const appChecker: Checker = {
  kind: "app",
  label: "App",
  analyze(input: AnalysisInput): RiskReport {
    const raw = input.text.trim();
    if (raw.startsWith("{")) {
      try {
        const parsed = JSON.parse(raw) as AppCheckInput;
        return analyzeApp(parsed);
      } catch {
        // Fall back to treating input as a store link or app name
      }
    }
    const looksLikeUrl = /^(?:https?:\/\/|www\.)/i.test(raw) || (/\.[a-z]{2,}/i.test(raw) && !/\s/.test(raw));
    return analyzeApp(looksLikeUrl ? { storeUrl: raw } : { appName: raw });
  },
};
