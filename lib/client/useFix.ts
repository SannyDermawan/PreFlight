"use client";
import { useEffect, useMemo, useState } from "react";
import type { Entry } from "./results";
import { analyzeBlob, type Analyzed } from "./analyze";
import { applyFix, planFix, type FixPlan, type FixResult } from "./autofix";

export interface FixState {
  plan: FixPlan;
  fix?: FixResult;
  after?: Analyzed;
  error?: string;
}

/** Plans auto-fix for an entry and, when `run` is true, applies it and re-checks the result. */
export function useFix(entry: Entry | undefined, run: boolean): FixState | null {
  const report = entry?.result?.report;
  const title = entry?.title ?? null;
  const plan = useMemo(() => (report ? planFix(report, title) : null), [report, title]);
  const [done, setDone] = useState<{ report: unknown; fix?: FixResult; after?: Analyzed; error?: string } | null>(null);

  useEffect(() => {
    const blob = entry?.result?.blob;
    if (!run || !plan || !report || !blob?.size) return;
    let cancelled = false;
    applyFix(blob, report, plan)
      .then(async (fix) => ({ fix, after: await analyzeBlob(fix.blob, plan.title ?? title) }))
      .then((r) => { if (!cancelled) setDone({ report, ...r }); })
      .catch((err) => { if (!cancelled) setDone({ report, error: err instanceof Error ? err.message : String(err) }); });
    return () => { cancelled = true; };
  }, [run, plan, report, title, entry?.result?.blob]);

  if (!plan) return null;
  // Results belong to the report they were made from; a different photo starts clean.
  const mine = done && done.report === report && run ? done : null;
  return { plan, fix: mine?.fix, after: mine?.after, error: mine?.error };
}
