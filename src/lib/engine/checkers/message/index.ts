import { extractEntities } from "../../extract";
import { buildReport } from "../../report";
import type { AnalysisInput, Checker, RiskReport } from "../../types";
import { runMessageRules } from "./rules";

const MAX_ENGINE_TEXT_CHARS = 20_000;

export const messageChecker: Checker = {
  kind: "message",
  label: "Message / Social post",
  analyze(input: AnalysisInput): RiskReport {
    const text = input.text.slice(0, MAX_ENGINE_TEXT_CHARS).normalize("NFKC");
    const entities = extractEntities(text);
    return buildReport("message", runMessageRules(text, entities), entities);
  },
};
