import { QUALITY } from "./thresholds";
import type { CheckResult, Point } from "./types";
import { nameColor } from "./color";

/** Same shape as the browser's ImageData, so the analysis runs in the browser and in tests. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

export interface QualityAnalysis {
  checks: CheckResult[];
  /** Measurements, also used by auto-fix and the report. */
  metrics: {
    shortSide: number;
    longSide: number;
    blurVariance: number;
    meanLuma: number;
    /** 99th-percentile luminance of the whole frame. */
    p99: number;
    clippedShare: number;
    bgFlatShare: number;
    bgColor: [number, number, number];
    coverage: number;
    maxEdgeTouch: number;
    items: number;
    dominantColor: [number, number, number] | null;
    dominantColorName: string | null;
    maskReliable: boolean;
  };
}

const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Runs the Group B photo-quality heuristics.
 * @param px pixels already scaled so the long side is at most QUALITY.analysisMaxSide
 * @param original the original photo's width and height
 */
export function analyzeQuality(px: Pixels, original: { width: number; height: number }): QualityAnalysis {
  const { width: w, height: h, data } = px;
  const n = w * h;
  const grey = new Float32Array(n);
  for (let i = 0; i < n; i++) grey[i] = luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);

  // Background: the median colour of a thin ring around the frame.
  const ring = Math.max(2, Math.round(Math.min(w, h) * 0.04));
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  const ringIdx: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x < ring || y < ring || x >= w - ring || y >= h - ring) {
        const i = y * w + x;
        ringIdx.push(i);
        rs.push(data[i * 4]); gs.push(data[i * 4 + 1]); bs.push(data[i * 4 + 2]);
      }
    }
  }
  const bg: [number, number, number] = [median(rs), median(gs), median(bs)];
  const tol2 = QUALITY.bgTolerance ** 2;
  const isBg = (i: number) => {
    const dr = data[i * 4] - bg[0], dg = data[i * 4 + 1] - bg[1], db = data[i * 4 + 2] - bg[2];
    return dr * dr + dg * dg + db * db <= tol2;
  };
  let ringFlat = 0;
  let worstRing: { i: number; d: number } = { i: ringIdx[0] ?? 0, d: -1 };
  for (const i of ringIdx) {
    if (isBg(i)) ringFlat++;
    else {
      const d = Math.abs(grey[i] - luma(bg[0], bg[1], bg[2]));
      if (d > worstRing.d) worstRing = { i, d };
    }
  }
  const bgFlatShareRing = ringIdx.length ? ringFlat / ringIdx.length : 0;
  const maskReliable = bgFlatShareRing >= QUALITY.bgFlatShare.fail;

  // Foreground mask, cleaned with a 3x3 majority filter to drop speckle.
  const raw = new Uint8Array(n);
  for (let i = 0; i < n; i++) raw[i] = isBg(i) ? 0 : 1;
  const mask = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = 0, t = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) { t++; c += raw[yy * w + xx]; }
      }
      mask[y * w + x] = c * 2 > t ? 1 : 0;
    }
  }

  // Connected components (4-connected).
  const label = new Int32Array(n).fill(-1);
  const comps: { area: number; sx: number; sy: number }[] = [];
  const stack: number[] = [];
  for (let s = 0; s < n; s++) {
    if (!mask[s] || label[s] >= 0) continue;
    const id = comps.length;
    let area = 0, sx = 0, sy = 0;
    label[s] = id; stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w, y = (i / w) | 0;
      area++; sx += x; sy += y;
      if (x > 0 && mask[i - 1] && label[i - 1] < 0) { label[i - 1] = id; stack.push(i - 1); }
      if (x < w - 1 && mask[i + 1] && label[i + 1] < 0) { label[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && mask[i - w] && label[i - w] < 0) { label[i - w] = id; stack.push(i - w); }
      if (y < h - 1 && mask[i + w] && label[i + w] < 0) { label[i + w] = id; stack.push(i + w); }
    }
    comps.push({ area, sx, sy });
  }
  const compsById = [...comps];
  comps.sort((a, b) => b.area - a.area);
  const fgArea = comps.reduce((s, c) => s + c.area, 0);
  const coverage = fgArea / n;
  const minBlob = Math.max(QUALITY.secondItemShare * (comps[0]?.area ?? 0), 0.015 * n);
  const bigComps = comps.filter((c) => c.area >= minBlob);
  const items = bigComps.length;

  // A garment that runs off the edge also fills part of the ring. Count those pixels as garment, not clutter.
  let bgFlatShare = bgFlatShareRing;
  if (maskReliable && comps[0] && comps[0].area / n < QUALITY.coverage.maxWarn) {
    const mainId = compsById.indexOf(comps[0]);
    let inMain = 0;
    for (const i of ringIdx) if (!isBg(i) && label[i] === mainId) inMain++;
    bgFlatShare = ringIdx.length ? (ringFlat + inMain) / ringIdx.length : 0;
  }

  // Bounding box of the foreground, used to measure sharpness and exposure on the garment itself.
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < n; i++) if (mask[i]) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const useFg = maskReliable && coverage >= QUALITY.coverage.minFail && x1 > x0 + 4 && y1 > y0 + 4;
  const bx0 = useFg ? x0 : 0, by0 = useFg ? y0 : 0, bx1 = useFg ? x1 : w - 1, by1 = useFg ? y1 : h - 1;
  const fgCenter: Point = useFg ? { x: (x0 + x1) / 2 / w, y: (y0 + y1) / 2 / h } : { x: 0.5, y: 0.5 };

  // Sharpness: variance of the 4-neighbour Laplacian inside the garment's box.
  let lsum = 0, lsq = 0, lcount = 0;
  for (let y = Math.max(1, by0); y <= Math.min(h - 2, by1); y++) {
    for (let x = Math.max(1, bx0); x <= Math.min(w - 2, bx1); x++) {
      const i = y * w + x;
      const v = grey[i - 1] + grey[i + 1] + grey[i - w] + grey[i + w] - 4 * grey[i];
      lsum += v; lsq += v * v; lcount++;
    }
  }
  const blurVariance = lcount ? lsq / lcount - (lsum / lcount) ** 2 : 0;

  // Exposure on the whole frame: a navy garment is dark on purpose, so we look at whether
  // anything in the photo is bright (p99) and at the overall mean. Clipping is measured on the garment.
  const hist = new Uint32Array(256);
  let esum = 0;
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, Math.round(grey[i]))); hist[v]++; esum += grey[i]; }
  const meanLuma = n ? esum / n : 0;
  const pct = (p: number) => { let acc = 0; const target = p * n; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return v; } return 255; };
  const p99 = pct(0.99);
  let clipped = 0, ccount = 0;
  for (let i = 0; i < n; i++) {
    if (useFg && !mask[i]) continue;
    ccount++;
    if (grey[i] <= 4 || grey[i] >= 251) clipped++;
  }
  const clippedShare = ccount ? clipped / ccount : 0;

  // Edge touch: share of each outer edge covered by the garment.
  const edgeTouch = (pts: number[]) => pts.filter((i) => mask[i]).length / pts.length;
  const top = range(w).map((x) => x), bottom = range(w).map((x) => (h - 1) * w + x);
  const left = range(h).map((y) => y * w), right = range(h).map((y) => y * w + w - 1);
  const edges = [
    { name: "top", share: edgeTouch(top), pts: top },
    { name: "bottom", share: edgeTouch(bottom), pts: bottom },
    { name: "left", share: edgeTouch(left), pts: left },
    { name: "right", share: edgeTouch(right), pts: right },
  ].sort((a, b) => b.share - a.share);
  const worstEdge = edges[0];
  const maxEdgeTouch = worstEdge.share;
  const edgePoint = (() => {
    const hits = worstEdge.pts.filter((i) => mask[i]);
    const i = hits[Math.floor(hits.length / 2)] ?? worstEdge.pts[Math.floor(worstEdge.pts.length / 2)];
    return { x: (i % w) / w, y: ((i / w) | 0) / h };
  })();

  // Dominant garment colour, for the title suggestion.
  let dominantColor: [number, number, number] | null = null;
  if (useFg) {
    const bins = new Map<number, { c: number; r: number; g: number; b: number }>();
    for (let i = 0; i < n; i++) {
      if (!mask[i]) continue;
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const e = bins.get(key) ?? { c: 0, r: 0, g: 0, b: 0 };
      e.c++; e.r += r; e.g += g; e.b += b; bins.set(key, e);
    }
    let best: { c: number; r: number; g: number; b: number } | null = null;
    for (const e of bins.values()) if (!best || e.c > best.c) best = e;
    if (best) dominantColor = [Math.round(best.r / best.c), Math.round(best.g / best.c), Math.round(best.b / best.c)];
  }

  const shortSide = Math.min(original.width, original.height);
  const longSide = Math.max(original.width, original.height);
  const checks: CheckResult[] = [];

  // Resolution
  checks.push({
    id: "resolution", group: "B", label: "Resolution",
    status: shortSide < QUALITY.minShortSide.fail ? "fail" : shortSide < QUALITY.minShortSide.warn ? "warn" : "pass",
    value: `${original.width}×${original.height}`, raw: shortSide,
    threshold: `short side ≥ ${QUALITY.minShortSide.warn} px`,
    reason: shortSide < QUALITY.minShortSide.fail
      ? `Short side is ${shortSide} px. Fabric detail and print will be lost in the try-on.`
      : shortSide < QUALITY.minShortSide.warn ? `Short side is ${shortSide} px. Usable, but texture may soften.` : `Short side is ${shortSide} px.`,
    remedy: shortSide < QUALITY.minShortSide.warn ? { kind: "reshoot", instruction: `Shoot or export at least ${QUALITY.minShortSide.warn} px on the short side; upscaling can't add real detail.` } : { kind: "none" },
  });

  // Blur
  checks.push({
    id: "blur", group: "B", label: "Sharpness",
    status: blurVariance < QUALITY.blur.fail ? "fail" : blurVariance < QUALITY.blur.warn ? "warn" : "pass",
    value: `${blurVariance.toFixed(0)} var(∇²)`, raw: blurVariance,
    threshold: `≥ ${QUALITY.blur.warn}`,
    reason: blurVariance < QUALITY.blur.fail
      ? "The garment is blurry. Try-on will smear seams, prints and texture."
      : blurVariance < QUALITY.blur.warn ? "Slightly soft. Fine detail may not survive." : "Edges and texture are sharp.",
    point: fgCenter,
    remedy: blurVariance < QUALITY.blur.warn ? { kind: "reshoot", instruction: "Reshoot with the phone braced or on a timer, focus on the fabric, in more light." } : { kind: "none" },
  });

  // Exposure
  const ex = QUALITY.exposure;
  const dark = p99 < ex.p99Warn;
  const bright = meanLuma > ex.meanBrightWarn;
  const clipFail = clippedShare >= QUALITY.clippedShare.fail;
  const exposureFail = p99 < ex.p99Fail || meanLuma > ex.meanBrightFail || clipFail;
  const exposureWarn = dark || bright || clippedShare >= QUALITY.clippedShare.warn;
  checks.push({
    id: "exposure", group: "B", label: "Exposure",
    status: exposureFail ? "fail" : exposureWarn ? "warn" : "pass",
    value: `brightest ${p99}/255, mean ${meanLuma.toFixed(0)}`, raw: p99,
    threshold: `brightest ≥ ${ex.p99Warn}, mean ≤ ${ex.meanBrightWarn}`,
    reason: exposureFail || exposureWarn
      ? dark ? "The whole photo is underexposed. Colour and texture will be guessed." : bright ? "The photo is overexposed. Light colours will wash out." : "Many garment pixels are pure black or white; that detail is gone."
      : "Exposure is in range.",
    point: fgCenter,
    remedy: exposureFail || exposureWarn ? (clipFail ? { kind: "reshoot", instruction: "Reshoot in soft, even light; clipped highlights or shadows can't be recovered." } : { kind: "auto", action: "exposure" }) : { kind: "none" },
  });

  // Background
  const bgPoint = { x: (worstRing.i % w) / w, y: ((worstRing.i / w) | 0) / h };
  checks.push({
    id: "background", group: "B", label: "Background",
    status: bgFlatShare < QUALITY.bgFlatShare.fail ? "fail" : bgFlatShare < QUALITY.bgFlatShare.warn ? "warn" : "pass",
    value: `${(bgFlatShare * 100).toFixed(0)}% flat`, raw: bgFlatShare,
    threshold: `≥ ${QUALITY.bgFlatShare.warn * 100}% flat`,
    reason: bgFlatShare < QUALITY.bgFlatShare.fail
      ? "Busy background. The model can't tell where the garment ends."
      : bgFlatShare < QUALITY.bgFlatShare.warn ? "Background is mostly plain, with some clutter at the edges." : "Plain background, the garment separates cleanly.",
    point: bgFlatShare < QUALITY.bgFlatShare.warn ? bgPoint : undefined,
    remedy: bgFlatShare < QUALITY.bgFlatShare.warn ? { kind: "reshoot", instruction: "Hang or lay the garment against a plain wall or sheet, with nothing else in frame." } : { kind: "none" },
  });

  const skip = (id: string, label: string, threshold: string): CheckResult => ({
    id, group: "B", label, status: "skip", value: "—", threshold,
    reason: "Background too busy to separate the garment, so this wasn't measured.",
    remedy: { kind: "none" },
  });

  // Garment detected / framing
  if (!maskReliable) checks.push(skip("framing", "Garment in frame", `${QUALITY.coverage.minWarn * 100}–${QUALITY.coverage.maxWarn * 100}% of frame`));
  else {
    const c = QUALITY.coverage;
    const status = coverage < c.minFail ? "fail" : coverage < c.minWarn || coverage > c.maxWarn ? "warn" : "pass";
    checks.push({
      id: "framing", group: "B", label: "Garment in frame", status,
      value: `${(coverage * 100).toFixed(0)}% of frame`, raw: coverage,
      threshold: `${c.minWarn * 100}–${c.maxWarn * 100}% of frame`,
      reason: coverage < c.minFail ? "No garment found against the background."
        : coverage < c.minWarn ? "The garment is small in the frame; most pixels are background."
          : coverage > c.maxWarn ? "The garment fills the whole frame; there is no margin." : "Garment fills the frame well.",
      point: fgCenter,
      remedy: status === "pass" ? { kind: "none" } : coverage > c.maxWarn ? { kind: "auto", action: "pad" } : { kind: "reshoot", instruction: "Move closer so the garment fills most of the frame, with a little margin." },
    });
  }

  // Cropped at the edge
  if (!maskReliable) checks.push(skip("crop", "Not cropped", `≤ ${QUALITY.edgeTouchShare.warn * 100}% of any edge`));
  else {
    const e = QUALITY.edgeTouchShare;
    const status = maxEdgeTouch >= e.fail ? "fail" : maxEdgeTouch >= e.warn ? "warn" : "pass";
    checks.push({
      id: "crop", group: "B", label: "Not cropped", status,
      value: `${(maxEdgeTouch * 100).toFixed(0)}% of ${worstEdge.name} edge`, raw: maxEdgeTouch,
      threshold: `≤ ${e.warn * 100}% of any edge`,
      reason: status === "pass" ? "The whole garment is inside the frame." : `The garment runs off the ${worstEdge.name} edge. The try-on has to invent the missing part.`,
      point: status === "pass" ? undefined : edgePoint,
      remedy: status === "pass" ? { kind: "none" } : { kind: "reshoot", instruction: `Step back so the ${worstEdge.name === "top" ? "collar and shoulders" : worstEdge.name === "bottom" ? "hem" : "sleeves"} are fully in frame.` },
    });
  }

  // More than one item
  if (!maskReliable) checks.push(skip("items", "One item", "1 garment"));
  else {
    const second = bigComps[1];
    checks.push({
      id: "items", group: "B", label: "One item",
      status: items > 1 ? "fail" : "pass",
      value: `${Math.max(items, coverage >= QUALITY.coverage.minFail ? 1 : 0)} found`, raw: items,
      threshold: "1 garment",
      reason: items > 1 ? `${items} separate items in the photo. Clothsy works best with one garment per image; extra items risk GARMENT_REJECTED or the wrong piece.` : "One garment.",
      point: second ? { x: second.sx / second.area / w, y: second.sy / second.area / h } : undefined,
      remedy: items > 1 ? { kind: "reshoot", instruction: "Photograph each garment on its own." } : { kind: "none" },
      clothsyCode: items > 1 ? "GARMENT_REJECTED" : undefined,
    });
  }

  return {
    checks,
    metrics: {
      shortSide, longSide, blurVariance, meanLuma, p99, clippedShare, bgFlatShare, bgColor: bg, coverage, maxEdgeTouch, items,
      dominantColor, dominantColorName: dominantColor ? nameColor(dominantColor) : null, maskReliable,
    },
  };
}

function median(a: number[]): number {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
}
const range = (k: number) => Array.from({ length: k }, (_, i) => i);
