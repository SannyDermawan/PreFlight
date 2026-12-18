import fs from "node:fs";
import sharp from "sharp";
import { checkPhoto, QUALITY, type PhotoInput, type PhotoReport } from "@/lib/checks";
import { correctExposure, planFix, type FixPlan } from "@/lib/client/autofix";

/**
 * Node-side twins of the browser code, used by the tests and scripts/capture-demo.ts.
 * Not imported by the app: the app decodes and fixes photos on a canvas in the browser.
 */

/** Decodes a file the same way the browser does: scale the long side to 512 px, RGBA. */
export async function loadPhoto(file: string | Buffer, title: string | null = "Navy striped T-shirt"): Promise<PhotoInput> {
  const bytes = typeof file === "string" ? fs.readFileSync(file) : file;
  const meta = await sharp(bytes).metadata();
  const { data, info } = await sharp(bytes)
    .resize({ width: QUALITY.analysisMaxSide, height: QUALITY.analysisMaxSide, fit: "inside" })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return {
    head: new Uint8Array(bytes.subarray(0, 64)),
    byteLength: bytes.length,
    pixels: { width: info.width, height: info.height, data: new Uint8ClampedArray(data) },
    original: { width: meta.width!, height: meta.height! },
    title,
  };
}

/** Emulates applyFix's canvas steps with sharp: exposure LUT, resize to 1600 px, JPEG. */
export async function emulateFix(file: string, title: string): Promise<{ report: PhotoReport; plan: FixPlan; after: PhotoReport; out: Buffer }> {
  const report = checkPhoto(await loadPhoto(file, title));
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
