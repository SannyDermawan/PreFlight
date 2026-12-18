"use client";
import { checkPhoto, QUALITY, type PhotoReport, type CheckResult } from "@/lib/checks";
import { decode, makeCanvas } from "./canvas";

export interface Analyzed {
  report: PhotoReport;
  /** Object URL for showing the exact bytes that were checked. */
  url: string;
  blob: Blob;
  bytes: number;
  mime: string;
  width: number;
  height: number;
  /** Wall-clock time of decode + checks in this browser. */
  ms: number;
}

/** Decodes an image in the browser and runs every check on it. Nothing leaves the device. */
export async function analyzeBlob(blob: Blob, title: string | null, extra: CheckResult[] = []): Promise<Analyzed> {
  const t0 = performance.now();
  const head = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
  let pixels: { width: number; height: number; data: Uint8ClampedArray } | undefined;
  let original: { width: number; height: number } | undefined;
  try {
    const img = await decode(blob);
    original = { width: img.width, height: img.height };
    const s = Math.min(1, QUALITY.analysisMaxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
    const { ctx } = makeCanvas(w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.source, 0, 0, w, h);
    img.close();
    pixels = { width: w, height: h, data: ctx.getImageData(0, 0, w, h).data };
  } catch {
    // Undecodable (e.g. HEIC in most browsers): checks report "couldn't decode" instead of guessing.
  }
  const report = checkPhoto({ head, byteLength: blob.size, declaredType: blob.type, pixels, original, title, extra });
  return { report, url: URL.createObjectURL(blob), blob, bytes: blob.size, mime: blob.type, width: original?.width ?? 0, height: original?.height ?? 0, ms: performance.now() - t0 };
}

export async function analyzeUrl(src: string, title: string | null): Promise<Analyzed> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`Couldn't load ${src} (${res.status})`);
  return analyzeBlob(await res.blob(), title);
}
