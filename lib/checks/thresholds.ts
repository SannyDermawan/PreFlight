/**
 * Every threshold Preflight uses, in one place. Group A values come from the official
 * Clothsy API docs. Group B and C values are heuristics chosen by us, documented in the
 * README, and meant to be calibrated on real catalog photos. They are not scientific claims.
 */
export const API_RULES = {
  /** Same constant as the clothsy-ai SDK: MAX_IMAGE_BYTES = 4 * 1024 * 1024. */
  maxBytes: 4 * 1024 * 1024,
  /** Clothsy fetches image URLs with a 12 second limit. */
  urlTimeoutMs: 12_000,
  formats: ["jpeg", "png"] as const,
  titleMaxChars: 120,
} as const;

export const QUALITY = {
  /** Longest side used for pixel analysis. Photos are scaled down to this first. */
  analysisMaxSide: 512,
  /** Shortest side of the original photo, in px. */
  minShortSide: { fail: 512, warn: 800 },
  /** Variance of the Laplacian on the analysis-size greyscale image. Lower = blurrier. */
  blur: { fail: 60, warn: 120 },
  /**
   * Median width, in analysis px, of the garment's outline on its blurrier axis. A sharp outline is
   * 1.5–2.5 px; defocus or camera shake spreads it. Catches motion blur that the Laplacian misses.
   */
  silhouetteWidth: { warn: 3.2, fail: 4.5 },
  /**
   * Exposure, on the whole frame. p99 = the brightness of the brightest 1% of pixels: if even those are dim,
   * the photo is underexposed (a dark garment on a light wall still has a bright p99). mean = average luminance.
   */
  exposure: { p99Fail: 110, p99Warn: 165, garmentP05Warn: 228, garmentP05Fail: 240 },
  /** Share of garment pixels at 0..4 or 251..255 luminance. */
  clippedShare: { warn: 0.12, fail: 0.25 },
  /** Distance in RGB from the median border colour that still counts as "background". */
  bgTolerance: 38,
  /** Largest colour change between neighbouring background pixels (RGB distance, on a 3x3 blur). */
  bgStep: 9,
  /** Share of the border ring that matches the median border colour. Higher = plainer. */
  bgFlatShare: { fail: 0.6, warn: 0.82 },
  /** Share of one image edge covered by the garment before we call it cropped. */
  edgeTouchShare: { warn: 0.06, fail: 0.18 },
  /** Garment area as a share of the frame. */
  coverage: { minFail: 0.04, minWarn: 0.12, maxWarn: 0.92 },
  /** A second blob counts as another item when it is at least this share of the largest blob. */
  secondItemShare: 0.22,
  /**
   * Two touching garments form one blob, so we also split the garment's colours in two. A second item is
   * likely when the smaller colour group is large, clearly different, and mostly one solid region.
   * Colour-blocked designs can trip this, so it only warns.
   */
  secondColour: { minShare: 0.2, minDist: 120, minSolidity: 0.75 },
  /** Ring-to-centre colour overlap above which the garment is taken to run off every edge. */
  fillsFrameOverlap: 0.35,
} as const;

/** Points taken off the 0–100 score per check result. */
export const SCORE = {
  apiFail: 70,
  apiWarn: 15,
  qualityFail: 22,
  qualityWarn: 8,
  titleFail: 12,
  titleWarn: 4,
  /** A BLOCKED photo never scores above this. */
  blockedCap: 25,
} as const;

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
