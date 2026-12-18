/** Which family a check belongs to. A = Clothsy API rules (certain), B = photo quality (heuristic), C = product title. */
export type CheckGroup = "A" | "B" | "C";

/** pass = fine, warn = works but risky, fail = breaks the rule, skip = could not be measured. */
export type CheckStatus = "pass" | "warn" | "fail" | "skip";

export type Verdict = "BLOCKED" | "FIX" | "READY";

/** A point on the photo in normalised coordinates (0..1), used to place the crosshair. */
export interface Point {
  x: number;
  y: number;
}

/** What a failed check can turn into. */
export type Remedy =
  | { kind: "auto"; action: AutoFixAction }
  | { kind: "reshoot"; instruction: string }
  | { kind: "edit-title" }
  | { kind: "none" };

export type AutoFixAction = "to-jpeg" | "resize" | "compress" | "exposure" | "pad";

export interface CheckResult {
  id: string;
  group: CheckGroup;
  label: string;
  status: CheckStatus;
  /** The measured value, formatted for display, e.g. "WEBP" or "5.2 MB". */
  value: string;
  /** The rule or threshold, formatted for display, e.g. "JPEG or PNG" or "≤ 4.0 MB". */
  threshold: string;
  /** Plain-English reason. */
  reason: string;
  /** The Clothsy error code this would cause, when the check is an API rule. */
  clothsyCode?: string;
  /** Where on the photo the problem is, for the crosshair. */
  point?: Point;
  remedy: Remedy;
  /** Raw number behind `value`, when there is one. */
  raw?: number;
}

export interface Report {
  verdict: Verdict;
  score: number;
  checks: CheckResult[];
}
