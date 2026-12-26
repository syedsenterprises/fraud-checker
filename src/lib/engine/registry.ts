import type { AnalysisInput, Checker, CheckerKind, RiskReport } from "./types";

const checkers = new Map<CheckerKind, Checker>();

export function registerChecker(checker: Checker): void {
  checkers.set(checker.kind, checker);
}

export function isCheckerAvailable(kind: CheckerKind): boolean {
  return checkers.has(kind);
}

export function analyze(input: AnalysisInput): RiskReport {
  const checker = checkers.get(input.kind);
  if (!checker) throw new Error(`No checker registered for "${input.kind}"`);
  return checker.analyze(input);
}
