"use client";
import { canvasToBlob, decode, makeCanvas } from "./canvas";
import { API_RULES, suggestTitle, type AutoFixAction, type PhotoReport } from "@/lib/checks";

export interface FixPlan {
  /** Steps Auto-fix will take, in order. Always ends with a JPEG export. */
  actions: AutoFixAction[];
  /** Things only a reshoot can fix, one instruction each. */
  reshoot: { check: string; instruction: string }[];
  /** New title to propose when the title check failed or warned. */
  title: string | null;
}

export const LONG_SIDE = 1600;

/** Pure: what Auto-fix can and can't do for this report. Honest by construction. */
export function planFix(report: PhotoReport, currentTitle: string | null): FixPlan {
  const actions = new Set<AutoFixAction>();
  const reshoot: FixPlan["reshoot"] = [];
  let title: string | null = null;
  for (const c of report.checks) {
    if (c.status === "pass" || c.status === "skip") continue;
    if (c.remedy.kind === "auto") actions.add(c.remedy.action);
    if (c.remedy.kind === "reshoot") reshoot.push({ check: c.label, instruction: c.remedy.instruction });
    if (c.remedy.kind === "edit-title") title = suggestTitle(currentTitle, report.quality?.dominantColorName ?? null);
  }
  // Every fixed file is a JPEG at most 1600 px on the long side and under 4 MB.
  actions.add("to-jpeg");
  actions.add("resize");
  actions.add("compress");
  const order: AutoFixAction[] = ["exposure", "pad", "resize", "to-jpeg", "compress"];
  return { actions: order.filter((a) => actions.has(a)), reshoot, title };
}

/**
 * Light, global exposure correction in place on RGBA data. Pure, so it is unit-tested.
 * Underexposed: gain so the brightest 1% lands near 235, plus a small gamma lift.
 * Washed out: gamma 1.6 brings the shadows back. Returns what it did, or null.
 */
export function correctExposure(d: Uint8ClampedArray, m: { p99: number; garmentP05: number }): string | null {
  if (m.p99 < 200) {
    const gain = Math.min(4, 235 / Math.max(1, m.p99));
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(Math.min(1, (v * gain) / 255), 0.9));
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
    return `Brightened ×${gain.toFixed(2)}`;
  }
  if (m.garmentP05 > 200) {
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(v / 255, 1.6));
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
    return "Restored shadows (gamma 1.6)";
  }
  return null;
}

export interface FixResult {
  blob: Blob;
  width: number;
  height: number;
  quality: number;
  applied: string[];
}

/**
 * Applies the plan on a canvas: light levels correction, padding with the background colour,
 * resize to 1600 px on the long side, JPEG export stepping quality down until it's under 4 MB.
 */
export async function applyFix(source: Blob, report: PhotoReport, plan: FixPlan): Promise<FixResult> {
  const bmp = await decode(source);
  const applied: string[] = [];
  const pad = plan.actions.includes("pad") ? 0.08 : 0;
  const scale = Math.min(1, LONG_SIDE / (Math.max(bmp.width, bmp.height) * (1 + 2 * pad)));
  const iw = Math.round(bmp.width * scale), ih = Math.round(bmp.height * scale);
  const px = Math.round(iw * pad), py = Math.round(ih * pad);
  const w = iw + 2 * px, h = ih + 2 * py;
  const { canvas, ctx } = makeCanvas(w, h);
  const bg = report.quality?.bgColor ?? [255, 255, 255];
  ctx.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp.source, px, py, iw, ih);
  bmp.close();
  if (pad) applied.push(`Added ${Math.round(pad * 100)}% margin in the background colour`);
  if (scale < 1) applied.push(`Resized to ${w}×${h}`);

  if (plan.actions.includes("exposure") && report.quality) {
    const img = ctx.getImageData(0, 0, w, h);
    const note = correctExposure(img.data, report.quality);
    if (note) {
      ctx.putImageData(img, 0, 0);
      applied.push(note);
    }
  }

  let quality = 0.9, blob = await canvasToBlob(canvas, "image/jpeg", quality);
  while (blob.size > API_RULES.maxBytes * 0.95 && quality > 0.5) {
    quality -= 0.08;
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
  }
  applied.push(`Saved as JPEG, quality ${Math.round(quality * 100)}, ${(blob.size / 1024).toFixed(0)} KB`);
  return { blob, width: w, height: h, quality, applied };
}
