import jsQR from "jsqr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import {
  UPI_PIN_WARNING,
  analyze,
  analyzeUpi,
  classifyQrPayload,
  parseUpiIntent,
} from "../../index";

/** Generates a real RGBA QR bitmap from payload text and decodes it via jsQR. */
function decodeViaGeneratedQrFixture(payload: string): string {
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const modules = qr.modules;
  const size = modules.size;
  const scale = 4;
  const margin = 4;
  const width = (size + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(width * width * 4);
  rgba.fill(255);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const dark = modules.get(r, c);
      if (!dark) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (c + margin) * scale + dx;
          const py = (r + margin) * scale + dy;
          const idx = (py * width + px) * 4;
          rgba[idx] = 0;
          rgba[idx + 1] = 0;
          rgba[idx + 2] = 0;
          rgba[idx + 3] = 255;
        }
      }
    }
  }

  const decoded = jsQR(rgba, width, width);
  if (!decoded) throw new Error("Failed to decode generated QR fixture");
  return decoded.data;
}

describe("UPI / QR checker", () => {
  it("refund context = STOP and always includes standing UPI PIN warning", () => {
    const r = analyzeUpi({
      input: "upi://pay?pa=refunddesk@ybl&pn=Refund%20Team&am=2499&tn=Flipkart%20refund",
      context: "refund",
    });
    expect(r.verdict).toBe("STOP");
    expect(r.forcedStopBy).toContain("upi_lure_context_stop");
    expect(r.nextSteps.join(" ")).toContain(UPI_PIN_WARNING);
  });

  it("prize, job, and loan contexts force STOP", () => {
    for (const ctx of ["prize", "job", "loan"] as const) {
      const r = analyzeUpi({ input: "claimdesk@okaxis", context: ctx });
      expect(r.verdict).toBe("STOP");
      expect(r.forcedStopBy).toContain("upi_lure_context_stop");
    }
  });

  it("bare UPI ID with no context stays CAUTION (consistent with Milestone 1)", () => {
    const r = analyze({ kind: "upi", text: "ramesh.kumar@okaxis" });
    expect(r.verdict).toBe("CAUTION");
    expect(r.score).toBe(25);
    expect(r.forcedStopBy).toHaveLength(0);
    expect(r.evidence.some((e) => e.id === "upi_handle_style")).toBe(true);
  });

  it("decodes a generated UPI QR fixture via jsQR and parses pa, pn, am, tn", () => {
    const rawUri = "upi://pay?pa=freshmart@okicici&pn=Fresh%20Mart&am=450.50&tn=Grocery%20bill&mc=5411";
    const decoded = decodeViaGeneratedQrFixture(rawUri);
    const parsed = parseUpiIntent(decoded);
    expect(parsed?.pa).toBe("freshmart@okicici");
    expect(parsed?.pn).toBe("Fresh Mart");
    expect(parsed?.am).toBe("450.50");
    expect(parsed?.tn).toBe("Grocery bill");
    expect(classifyQrPayload(decoded).kind).toBe("upi");

    const r = analyzeUpi({ input: decoded, context: "paying", amount: "450.50" });
    expect(r.verdict).toBe("LOOKS_OK");
    expect(r.evidence.find((e) => e.id === "upi_handle_style")?.title).toContain("merchant-like");
  });

  it("detects a website URL inside a generated QR fixture via jsQR", () => {
    const decoded = decodeViaGeneratedQrFixture("https://sbi-kyc-update.xyz/verify");
    const cls = classifyQrPayload(decoded);
    expect(cls.kind).toBe("website");
    if (cls.kind === "website") {
      expect(cls.normalizedUrl).toBe("https://sbi-kyc-update.xyz/verify");
    }
    const r = analyzeUpi({ input: decoded });
    expect(r.verdict).toBe("CAUTION");
    expect(r.evidence.some((e) => e.id === "upi_contains_website_url")).toBe(true);
  });

  it("flags amount mismatch between note (tn) and am field, and collect-request wording", () => {
    const r = analyzeUpi({
      input: "upi://collect?pa=9876543210@ybl&pn=Helpdesk&am=5000&tn=Refund%20Rs%20500%20approve%20request",
      context: "paying",
    });
    const ids = r.evidence.map((e) => e.id);
    expect(ids).toContain("upi_amount_mismatch");
    expect(ids).toContain("upi_collect_uri");
    expect(ids).toContain("upi_collect_wording");
    expect(r.verdict).toBe("STOP");
  });
});
