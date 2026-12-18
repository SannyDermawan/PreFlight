import { SCORE } from "./thresholds";
import type { CheckResult, Report, Verdict } from "./types";

/**
 * BLOCKED: at least one Group A (API rule) check fails, so Clothsy will reject the request.
 * FIX: passes the API rules, but a quality or title check fails or warns.
 * READY: everything passes.
 */
export function decide(checks: CheckResult[]): Report {
  let score = 100;
  let blocked = false;
  let needsFix = false;
  for (const c of checks) {
    if (c.status === "fail") {
      if (c.group === "A") { blocked = true; score -= SCORE.apiFail; }
      else if (c.group === "B") { needsFix = true; score -= SCORE.qualityFail; }
      else { needsFix = true; score -= SCORE.titleFail; }
    } else if (c.status === "warn") {
      needsFix = true;
      score -= c.group === "A" ? SCORE.apiWarn : c.group === "B" ? SCORE.qualityWarn : SCORE.titleWarn;
    }
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  if (blocked) score = Math.min(score, SCORE.blockedCap);
  const verdict: Verdict = blocked ? "BLOCKED" : needsFix ? "FIX" : "READY";
  return { verdict, score, checks: order(checks) };
}

const GROUP_ORDER = { A: 0, B: 1, C: 2 } as const;
const STATUS_ORDER = { fail: 0, warn: 1, pass: 2, skip: 3 } as const;

/** Failures first, then by group, so the reason that matters is on top. */
function order(checks: CheckResult[]): CheckResult[] {
  return [...checks].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || GROUP_ORDER[a.group] - GROUP_ORDER[b.group]);
}

/** The single reason to show on a card. */
export function topReason(report: Report): CheckResult | undefined {
  return report.checks.find((c) => c.status === "fail") ?? report.checks.find((c) => c.status === "warn");
}
