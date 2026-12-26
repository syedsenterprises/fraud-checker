import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { GET as healthGet } from "@/app/api/health/route";
import { analyze, analyzeApp, analyzeCall, analyzeUpi } from "./engine";
import { SAMPLE_CASES } from "./samples";

describe("PWA manifest, icons, service worker & health endpoint", () => {
  it("exports valid web app manifest with graphite theme and shield icons", () => {
    const m = manifest();
    expect(m.name).toBe("Fraud Checker by Syeds Enterprises");
    expect(m.short_name).toBe("Fraud Checker");
    expect(m.theme_color).toBe("#09090b");
    expect(m.background_color).toBe("#09090b");
    expect(m.icons?.some((i) => i.sizes === "192x192")).toBe(true);
    expect(m.icons?.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);

    for (const icon of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "sw.js"]) {
      expect(fs.existsSync(path.join(process.cwd(), "public", icon))).toBe(true);
    }
  });

  it("health endpoint reports ok, 7 checkers, 14 languages, and never exposes keys", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.checkers).toBe(7);
    expect(body.languages).toBe(14);
    expect(typeof body.integrations?.gemini).toBe("boolean");
    expect(JSON.stringify(body)).not.toMatch(/AIza/);
  });

  it("runs final sample rehearsal across checkers deterministically", () => {
    for (const s of SAMPLE_CASES) {
      const r = analyze({ kind: "message", text: s.text });
      expect(r.verdict).toBe(s.id === "normal" ? "LOOKS_OK" : "STOP");
    }
    expect(analyzeApp({ permissions: ["sms", "accessibility"] }).verdict).toBe("STOP");
    expect(analyzeCall({ askedForOtpPinCvv: true }).verdict).toBe("STOP");
    expect(analyzeUpi({ input: "refund@ybl", context: "refund" }).verdict).toBe("STOP");
    expect(analyzeUpi({ input: "ramesh.kumar@okaxis", context: "unknown" }).verdict).toBe("CAUTION");
  });
});
