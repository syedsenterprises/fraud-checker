import { analyze } from "../src/lib/engine";
import { SAMPLE_CASES } from "../src/lib/samples";

// Dev helper: prints the engine's verdict and fired rules for every sample. Run: npx tsx scripts/dump-samples.ts
const CASES = [...SAMPLE_CASES, { id: "bare-upi", label: "Bare UPI ID", text: "ramesh.kumar@okaxis" }];

console.log("| Sample | Verdict | Score |");
console.log("| --- | --- | --- |");
for (const s of CASES) {
  const r = analyze({ kind: "message", text: s.text });
  console.log(`| ${s.label} | ${r.verdict} | ${r.score}/100 |`);
}

for (const s of CASES) {
  const r = analyze({ kind: "message", text: s.text });
  console.log(`\n${s.label}: ${r.verdict} ${r.score} (${r.confidence}) ${r.category}`);
  for (const e of r.evidence) console.log(`  +${e.points} ${e.id}${e.forcesStop ? " [FORCE]" : ""} :: ${e.matchedText.join(" | ")}`);
}
