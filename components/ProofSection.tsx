"use client";
import type { CheckResult } from "@/lib/checks";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { findItem, percentile, recorded } from "@/lib/catalog";
import { runItems, useEntries } from "@/lib/client/results";
import { useFix } from "@/lib/client/useFix";
import { Chip } from "./Chip";
import { ProofSlider } from "./ProofSlider";

const FALLBACK_ID = "07";
const fmtMs = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(1)} s`);

/**
 * Proof. With recorded Clothsy try-ons, the slider compares the try-on of the original photo with the
 * try-on of the fixed one. Until those exist it compares a photo before and after auto-fix, and says so.
 */
export function ProofSection() {
  const ok = recorded.filter((r) => r.status === "success" && r.resultSrc);
  const pair = (() => {
    for (const fixed of ok.filter((r) => r.variant === "fixed")) {
      const orig = recorded.find((r) => r.itemId === fixed.itemId && r.variant === "original");
      if (orig) return { orig, fixed };
    }
    return null;
  })();
  const single = !pair && ok.length ? ok[0] : null;
  const lat = recorded.filter((r) => r.status === "success").map((r) => r.latencyMs);

  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } }, { rootMargin: "300px" });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (visible && !pair && !single) runItems([FALLBACK_ID]); }, [visible, pair, single]);
  const entry = useEntries().find((e) => e.key === `demo-${FALLBACK_ID}`);
  const fix = useFix(pair || single ? undefined : entry, visible);
  const item = findItem(pair?.fixed.itemId ?? single?.itemId ?? FALLBACK_ID)!;

  return (
    <section className="section" aria-labelledby="proof-title">
      <div className="wrap">
        <div className="section-head">
          <span className="label">(03) Proof</span>
          <div>
            <h2 id="proof-title" className="h2">Don’t take the score’s word for it.</h2>
            <p>{pair || single
              ? "A real Clothsy try-on, recorded with our capture script. Replay costs nothing; Live on the check page spends a credit."
              : "No try-ons are recorded yet, so this compares a demo photo before and after auto-fix, checked again in your browser. Recorded try-ons appear here once captured."}</p>
          </div>
        </div>
        <div ref={ref} className="proof">
          <div>
            {pair ? (
              <ProofSlider before={pair.orig.resultSrc!} after={pair.fixed.resultSrc!} beforeLabel="Try-on, original photo" afterLabel="Try-on, fixed photo" badge="AI-generated preview" alt={item.title} />
            ) : single ? (
              <ProofSlider before={item.thumb} after={single.resultSrc!} beforeLabel="Garment photo" afterLabel="Try-on" badge="AI-generated preview" alt={item.title} />
            ) : fix?.after ? (
              <ProofSlider before={entry!.result!.url} after={fix.after.url} beforeLabel="Original" afterLabel="Auto-fixed" badge="Not a try-on" alt={item.title} />
            ) : (
              <div className="slider" aria-busy="true"><span className="tagl label">{fix?.error ? `Auto-fix failed: ${fix.error}` : "Preparing the comparison…"}</span></div>
            )}
          </div>
          <div className="proof-side">
            <span className={`mode label${pair || single ? "" : ""}`}>{pair || single ? "Replay: recorded try-ons" : "Auto-fix preview"}</span>
            <dl className="kv">
              <dt>Item</dt><dd>{item.id} · {item.title}</dd>
              {!pair && !single && entry?.result && <>
                <dt>Before</dt><dd><Chip verdict={entry.result.report.verdict} /> {entry.result.report.score}/100</dd>
                <dt>After auto-fix</dt><dd>{fix?.after ? <><Chip verdict={fix.after.report.verdict} /> {fix.after.report.score}/100</> : "…"}</dd>
                <dt>What auto-fix did</dt><dd>{fix?.fix ? fix.fix.applied.join("; ") : "…"}</dd>
                {fix?.after && <><dt>Checks that changed</dt><dd>{changedChecks(entry.result.report.checks, fix.after.report.checks)}</dd></>}
              </>}
              <dt>Try-on latency p50</dt><dd>{fmtMs(percentile(lat, 50))}</dd>
              <dt>Try-on latency p90</dt><dd>{fmtMs(percentile(lat, 90))}</dd>
              <dt>Recorded try-ons</dt><dd>{recorded.length}</dd>
            </dl>
            <p className="muted" style={{ fontSize: 13, lineHeight: "18px" }}>Latency is measured from the request that starts the try-on to the poll that returns the result.</p>
            <Link className="btn dark-btn" href={`/check?item=${item.id}`}>Open item {item.id} <span className="arrow" aria-hidden>→</span></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** "Exposure fail → pass; Background pass → fail": what re-checking the fixed photo found, good or bad. */
function changedChecks(before: CheckResult[], after: CheckResult[]): string {
  const out = after.flatMap((a) => {
    const b = before.find((c) => c.id === a.id);
    return b && b.status !== a.status ? [`${a.label} ${b.status} → ${a.status}`] : [];
  });
  return out.length ? out.join("; ") : "None";
}
