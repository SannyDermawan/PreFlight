import { checkFormat, checkSize } from "./format";
import { analyzeQuality, type Pixels, type QualityAnalysis } from "./quality";
import { checkTitle } from "./title";
import { decide } from "./verdict";
import type { CheckResult, Report } from "./types";

export * from "./types";
export { API_RULES, QUALITY, SCORE, formatBytes } from "./thresholds";
export { sniffFormat, checkFormat, checkSize } from "./format";
export { checkUrlSyntax, checkFetch, isPrivateAddress } from "./url";
export { analyzeQuality } from "./quality";
export { checkTitle, suggestTitle, findGarmentWord, looksLikeSku } from "./title";
export { decide, topReason } from "./verdict";

export interface PhotoInput {
  /** The file's bytes, or at least its first 64 bytes plus `byteLength`. */
  head: Uint8Array;
  byteLength: number;
  declaredType?: string;
  /** Decoded pixels scaled to QUALITY.analysisMaxSide, when the image could be decoded. */
  pixels?: Pixels | null;
  original?: { width: number; height: number } | null;
  title?: string | null;
  /** Extra Group A checks, e.g. from the URL route. */
  extra?: CheckResult[];
}

export interface PhotoReport extends Report {
  quality: QualityAnalysis["metrics"] | null;
}

/** Runs every check on one product photo and returns the verdict, score and reasons. Pure. */
export function checkPhoto(input: PhotoInput): PhotoReport {
  const checks: CheckResult[] = [...(input.extra ?? []), checkFormat(input.head, input.declaredType), checkSize(input.byteLength)];
  let quality: QualityAnalysis["metrics"] | null = null;
  if (input.pixels && input.original) {
    const q = analyzeQuality(input.pixels, input.original);
    checks.push(...q.checks);
    quality = q.metrics;
  } else {
    checks.push({ id: "decode", group: "B", label: "Photo quality", status: "skip", value: "—", threshold: "decodable image", reason: "The image couldn't be decoded, so quality wasn't measured.", remedy: { kind: "none" } });
  }
  checks.push(checkTitle(input.title));
  return { ...decide(checks), quality };
}
