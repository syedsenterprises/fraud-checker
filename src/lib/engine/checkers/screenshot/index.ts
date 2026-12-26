import { extractEntities } from "../../extract";
import { buildReport, CAUTION_THRESHOLD } from "../../report";
import type { AnalysisInput, Checker, Evidence, RiskReport, SourceStatus } from "../../types";
import { runMessageRules } from "../message/rules";
import { checkBrandImpersonation } from "../website/brands";
import { normalizeWebsiteUrl, runUrlChecks, stripIpv6Brackets } from "../website/urlChecks";
import {
  validateScreenshotMeta,
  type VisionAdapter,
  type VisionImageInput,
} from "./vision";

export interface ScreenshotProcessResult {
  ok: true;
  extractedText: string;
  report: RiskReport;
}

export interface ScreenshotProcessError {
  ok: false;
  code: "VISION_NOT_CONFIGURED" | "CONSENT_REQUIRED" | "INVALID_IMAGE" | "PROVIDER_ERROR" | "EMPTY_TEXT";
  message: string;
}

/**
 * Runs extracted or pasted screenshot text through the shared message engine
 * AND checks every extracted URL through the website URL & brand rules.
 */
export function analyzeScreenshotText(
  rawText: string,
  sourceMode: "vision" | "manual_paste" = "manual_paste",
): RiskReport {
  const checkedAt = new Date().toISOString();
  const text = rawText.slice(0, 20_000).normalize("NFKC").trim();
  const entities = extractEntities(text);

  const evidenceMap = new Map<string, Evidence>();
  const add = (items: Evidence[]) => {
    for (const item of items) {
      const existing = evidenceMap.get(item.id);
      if (!existing) {
        evidenceMap.set(item.id, { ...item, matchedText: [...item.matchedText] });
      } else {
        existing.points = Math.max(existing.points, item.points);
        existing.forcesStop = Boolean(existing.forcesStop || item.forcesStop);
        existing.matchedText = [...new Set([...existing.matchedText, ...item.matchedText])];
      }
    }
  };

  add(
    runMessageRules(text, entities).map((e) => ({
      ...e,
      source: sourceMode === "vision" ? "Message engine (extracted text)" : "Message engine (pasted text)",
      checkedAt,
    })),
  );

  // Route every extracted URL through the website URL & brand checks
  let urlCheckedCount = 0;
  let hasShortener = false;
  for (const rawUrl of entities.urls) {
    const norm = normalizeWebsiteUrl(rawUrl);
    if (!norm.ok) continue;
    urlCheckedCount += 1;
    const host = stripIpv6Brackets(norm.url.hostname).toLowerCase();
    const brandResult = checkBrandImpersonation(host, checkedAt);
    const urlEvidence = runUrlChecks(norm.url, {
      isOfficialHost: brandResult.officialBrand !== null,
      checkedAt,
    });
    if (urlEvidence.some((e) => e.id === "url_shortener")) hasShortener = true;
    add([...brandResult.evidence, ...urlEvidence]);
  }

  // Keep consistent with Milestone 2 calibration: shortener cannot return LOOKS_OK
  if (hasShortener) {
    const currentScore = Array.from(evidenceMap.values()).reduce((sum, e) => sum + e.points, 0);
    const needed = Math.max(0, CAUTION_THRESHOLD - currentScore);
    if (needed > 0) {
      add([
        {
          id: "hidden_destination_caution",
          title: "Shortened link hides destination (minimum CAUTION)",
          explanation:
            "A URL shortener in the screenshot hides the real website behind a redirect, so this check cannot show LOOKS OK.",
          points: needed,
          matchedText: ["A URL shortener hides the real destination."],
          category: "malicious_link",
          source: "URL inspection",
          checkedAt,
        },
      ]);
    }
  }

  const sources: SourceStatus[] = [
    {
      name: "Screenshot text extraction",
      status: "checked",
      checkedAt,
      detail:
        sourceMode === "vision"
          ? "Extracted by server AI vision adapter (image not stored)"
          : "Entered manually by user (stayed on device)",
    },
    {
      name: "Message scam engine",
      status: text ? "checked" : "not_checked",
      checkedAt: text ? checkedAt : undefined,
      detail: text ? "Checked extracted/pasted text against English/Hinglish rules" : "No text provided",
    },
    {
      name: "Website URL & brand rules",
      status: urlCheckedCount > 0 ? "checked" : "not_checked",
      checkedAt: urlCheckedCount > 0 ? checkedAt : undefined,
      detail: urlCheckedCount > 0 ? `Checked ${urlCheckedCount} extracted link(s)` : "No URLs found in text",
    },
    {
      name: "Image storage",
      status: "not_checked",
      detail: "Uploaded screenshots are never stored",
    },
  ];

  return buildReport("screenshot", Array.from(evidenceMap.values()), entities, { sources });
}

export async function processScreenshotUpload(
  params: { consent: boolean; image: VisionImageInput },
  adapter: VisionAdapter,
): Promise<ScreenshotProcessResult | ScreenshotProcessError> {
  if (!params.consent) {
    return {
      ok: false,
      code: "CONSENT_REQUIRED",
      message: "Please tick the consent checkbox before sending your screenshot for text extraction.",
    };
  }

  const metaCheck = validateScreenshotMeta(params.image);
  if (!metaCheck.ok) {
    return { ok: false, code: "INVALID_IMAGE", message: metaCheck.message };
  }

  const extracted = await adapter.extractText(params.image);
  if (!extracted.ok) {
    return extracted;
  }

  if (!extracted.text.trim()) {
    return {
      ok: false,
      code: "EMPTY_TEXT",
      message: "No readable text was found in the screenshot. Try pasting the text manually below.",
    };
  }

  return {
    ok: true,
    extractedText: extracted.text,
    report: analyzeScreenshotText(extracted.text, "vision"),
  };
}

export const screenshotChecker: Checker = {
  kind: "screenshot",
  label: "Screenshot",
  analyze(input: AnalysisInput): RiskReport {
    return analyzeScreenshotText(input.text, "manual_paste");
  },
};
