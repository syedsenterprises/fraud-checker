import { describe, expect, it } from "vitest";
import { analyze } from "./engine";
import { SAMPLE_CASES } from "./samples";
import { buildShareSummary } from "./summary";

describe("share summary", () => {
  it("never includes the user's input or matched snippets, and keeps brand + 1930", () => {
    for (const s of SAMPLE_CASES) {
      const r = analyze({ kind: "message", text: s.text });
      const summary = buildShareSummary(r);
      expect(summary).toContain("Syeds Enterprises");
      expect(summary).toContain("1930");
      expect(summary).not.toContain(s.text);
      for (const e of r.evidence) for (const m of e.matchedText) expect(summary).not.toContain(m);
    }
  });
});
