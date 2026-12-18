"use client";
import { useEffect, useRef } from "react";
import { catalog, percentile, recorded } from "@/lib/catalog";
import { runDemo, useEntries } from "@/lib/client/results";

/** Numbers computed from the demo catalog in this browser, never typed in by hand. */
export function Stats() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { runDemo(); io.disconnect(); } }, { rootMargin: "300px" });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const demo = useEntries().filter((e) => e.source === "demo");
  const done = demo.filter((e) => e.state === "done" && e.result);
  const count = (v: string) => done.filter((e) => e.result!.report.verdict === v).length;
  const checksPer = done[0]?.result?.report.checks.length ?? null;
  const medMs = percentile(done.map((e) => e.result!.ms), 50);
  const lat = percentile(recorded.filter((r) => r.status === "success").map((r) => r.latencyMs), 50);
  // Other sections check single items first, so wait until every catalog item has a result.
  const ready = done.length === catalog.items.length;
  const n = (v: number | null) => (ready && v !== null ? String(v) : "—");

  return (
    <section className="section dark" aria-labelledby="stats-title">
      <div ref={ref} className="wrap">
        <div className="section-head">
          <span className="label">(05) The demo catalog, measured</span>
          <div>
            <h2 id="stats-title" className="h2">{ready ? `${count("READY")} of ${done.length} would go straight through.` : "Measuring the demo catalog…"}</h2>
            <p className="muted">Computed just now in your browser from the {catalog.items.length} AI-generated demo photos. Nine were made to carry one problem each, so this is a demo, not a benchmark.</p>
          </div>
        </div>
        <div className="stats">
          <div className="stat"><span className="big">{n(count("READY"))}</span><span className="label">Ready</span></div>
          <div className="stat"><span className="big">{n(count("FIX"))}</span><span className="label">Need a fix</span></div>
          <div className="stat"><span className="big">{n(count("BLOCKED"))}</span><span className="label">Blocked by an API rule</span></div>
          <div className="stat"><span className="big">{lat === null ? "—" : `${(lat / 1000).toFixed(1)}s`}</span><span className="label">Try-on latency p50{lat === null ? ", none recorded yet" : ""}</span></div>
        </div>
        <table className="dark-table">
          <tbody>
            <tr><td>Checks per photo</td><td>{n(checksPer)}</td></tr>
            <tr><td>Median time to check one photo in this browser</td><td>{ready && medMs !== null ? `${Math.round(medMs)} ms` : "—"}</td></tr>
            <tr><td>Credits spent to check</td><td>0</td></tr>
            <tr><td>Recorded try-ons</td><td>{recorded.length}</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
