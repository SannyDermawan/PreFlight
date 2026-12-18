import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { checkPhoto } from "@/lib/checks";
import { correctExposure, planFix } from "@/lib/client/autofix";
import { loadPhoto } from "./helpers";

const demo = (f: string) => path.join(__dirname, "..", "public", "demo", "catalog", f);

// Emulates applyFix's canvas steps with sharp: exposure LUT, optional padding, resize, JPEG.
async function emulateFix(file: string, title: string) {
  const input = await loadPhoto(file, title);
  const report = checkPhoto(input);
  const plan = planFix(report, title);
  const raw = await sharp(fs.readFileSync(file)).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const data = new Uint8ClampedArray(raw.data);
  if (plan.actions.includes("exposure") && report.quality) correctExposure(data, report.quality);
  const out = await sharp(Buffer.from(data), { raw: { width: raw.info.width, height: raw.info.height, channels: 4 } })
    .flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer();
  const after = checkPhoto(await loadPhoto(out, plan.title ?? title));
  return { report, plan, after, out };
}

describe("auto-fix plan", () => {
  it("never promises to fix what needs a reshoot", async () => {
    const { plan } = await emulateFix(demo("09-floral-dress-blurred.jpg"), "Red floral midi dress");
    expect(plan.reshoot.map((r) => r.check)).toContain("Sharpness");
    expect(plan.actions).not.toContain("exposure");
  });

  it("always ends in a JPEG export", async () => {
    const { plan } = await emulateFix(demo("01-breton-striped-top.jpg"), "Navy breton striped long-sleeve top");
    expect(plan.actions.slice(-2)).toEqual(["to-jpeg", "compress"]);
  });

  it("turns WebP into a JPEG that passes the format rule", async () => {
    const { report, after } = await emulateFix(demo("03-denim-trucker-jacket.webp"), "Rinse denim trucker jacket");
    expect(report.verdict).toBe("BLOCKED");
    expect(after.checks.find((c) => c.id === "format")?.status).toBe("pass");
    expect(after.verdict).not.toBe("BLOCKED");
  });

  it("brings an oversized PNG under 4 MB", async () => {
    const { report, after, out } = await emulateFix(demo("04-belted-trench-coat.png"), "Belted cotton trench coat");
    expect(report.checks.find((c) => c.id === "size")?.status).toBe("fail");
    expect(out.length).toBeLessThan(4 * 1024 * 1024);
    expect(after.checks.find((c) => c.id === "size")?.status).toBe("pass");
  });

  it("brightens the underexposed sweater", async () => {
    const { report, plan, after } = await emulateFix(demo("07-knit-sweater-dim.jpg"), "Grey crew-neck knit sweater");
    expect(report.checks.find((c) => c.id === "exposure")?.status).toBe("fail");
    expect(plan.actions).toContain("exposure");
    expect(after.checks.find((c) => c.id === "exposure")?.status).toBe("pass");
    // Brightening reveals what the dark hid: the sweater lies on a creased sheet. That is honest, and needs a reshoot.
    expect(after.verdict).not.toBe("BLOCKED");
  });

  it("suggests a real title for a SKU", async () => {
    const { plan, after } = await emulateFix(demo("11-burgundy-wrap-blouse.jpg"), "SKU-88412-BRG");
    expect(plan.title).toBeTruthy();
    expect(plan.title).not.toMatch(/SKU/);
    expect(after.checks.find((c) => c.id === "title")?.status).not.toBe("fail");
  });
});

describe("correctExposure", () => {
  it("does nothing on a well exposed photo", () => {
    const d = new Uint8ClampedArray([10, 20, 30, 255]);
    expect(correctExposure(d, { p99: 240, garmentP05: 40 })).toBeNull();
    expect([...d]).toEqual([10, 20, 30, 255]);
  });
  it("darkens a washed-out photo without touching alpha", () => {
    const d = new Uint8ClampedArray([230, 230, 230, 128]);
    correctExposure(d, { p99: 255, garmentP05: 225 });
    expect(d[0]).toBeLessThan(230);
    expect(d[3]).toBe(128);
  });
});
