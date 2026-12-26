import type { CheckerKind } from "./engine";
import { isCheckerAvailable } from "./engine";

export interface Mode {
  kind: CheckerKind;
  label: string;
  available: boolean;
}

// Availability comes from the engine registry, so a tab lights up only when its checker exists.
export const MODES: Mode[] = (
  [
    ["message", "Message / Social"],
    ["website", "Website"],
    ["app", "App"],
    ["call", "Call"],
    ["upi", "UPI / QR"],
    ["screenshot", "Screenshot"],
    ["privacy", "Privacy Shield"],
  ] as const
).map(([kind, label]) => ({ kind, label, available: isCheckerAvailable(kind) }));
