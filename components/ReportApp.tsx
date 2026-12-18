"use client";
import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { catalog, percentile, recorded } from "@/lib/catalog";
import { runItems, storedSummaries, summarize, useEntries, type Summary } from "@/lib/client/results";
import { Chip } from "./Chip";

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote everything; neutralise spreadsheet formulas in titles that start with = + - @.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const noop = () => () => {};
const serverEmpty = (): Summary[] => [];
let cache: Summary[] | null = null;
const storedOnce = () => (cache ??= storedSummaries());

export function ReportApp() {
  const entries = useEntries();
  const stored = useSyncExternalStore(noop, storedOnce, serverEmpty);
  useEffect(() => {
    // Check any demo photos this tab hasn't checked yet, so the report always covers the whole catalog.
    const have = new Set(storedOnce().map((s) => s.key));
    const missing = catalog.items.filter((i) => !have.has(`demo-${i.id}`)).map((i) => i.id);
    if (missing.length) runItems(missing);
  }, []);

  const rows: Summary[] = useMemo(() => {
    const live = entries.map(summarize).filter((x): x is Summary => Boolean(x));
    const keys = new Set(live.map((x) => x.key));
    return [...live, ...stored.filter((x) => !keys.has(x.key))];
  }, [entries, stored]);
  const pending = entries.some((e) => e.state === "pending");

  const n = (v: string) => rows.filter((r) => r.verdict === v).length;
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length) : null;
  const reasons = new Map<string, { label: string; code?: string; fail: number; warn: number }>();
  for (const r of rows) for (const f of r.failing) {
    const x = reasons.get(f.id) ?? { label: f.label, code: f.code, fail: 0, warn: 0 };
    if (f.status === "fail") x.fail++; else x.warn++;
    x.code ??= f.code;
    reasons.set(f.id, x);
  }
  const top = [...reasons.entries()].sort((a, b) => b[1].fail - a[1].fail || b[1].warn - a[1].warn).slice(0, 6);
  const lat = recorded.filter((r) => r.status === "success").map((r) => r.latencyMs);
  const p = (q: number) => { const v = percentile(lat, q); return v === null ? "—" : `${(v / 1000).toFixed(1)} s`; };
  const stamp = () => new Date().toISOString().slice(0, 10);

  const exportCsv = () => {
    const head = ["index", "source", "title", "file", "verdict", "score", "top_reason", "clothsy_code", "issues", "bytes", "mime", "width", "height", "check_ms", "ai_generated"];
    const lines = rows.map((r) => [r.index, r.source, r.title, r.name, r.verdict, r.score, r.top, r.topCode, r.failing.map((f) => `${f.label} (${f.status}): ${f.value}`).join("; "), r.bytes, r.mime, r.width, r.height, r.analyzeMs, r.aiGenerated].map(csvCell).join(","));
    download(`preflight-report-${stamp()}.csv`, "text/csv", [head.join(","), ...lines].join("\n"));
  };
  const exportJson = () => download(`preflight-report-${stamp()}.json`, "application/json", JSON.stringify({
    generatedAt: new Date().toISOString(), note: "Group A checks follow the Clothsy API rules; Group B and C are heuristics.",
    summary: { photos: rows.length, ready: n("READY"), fix: n("FIX"), blocked: n("BLOCKED"), averageScore: avg, tryonLatencyMs: { p50: percentile(lat, 50), p90: percentile(lat, 90), samples: lat.length } },
    photos: rows,
  }, null, 2));

  return (
    <div className="wrap" style={{ padding: "32px var(--pad) 72px" }}>
      <div className="section-head" style={{ marginBottom: 28 }}>
        <span className="label">Report · this session</span>
        <div>
          <h1 className="h2">{pending ? "Checking the demo catalog…" : rows.length ? `${n("READY")} of ${rows.length} photos are ready for try-on.` : "Nothing checked yet."}</h1>
          <p>Everything checked in this browser tab: the demo catalog and any photos you added. {rows.some((r) => r.aiGenerated) && "Demo photos are AI-generated."}</p>
        </div>
      </div>

      <div className="report-top">
        <div><span className="big">{avg ?? "—"}</span><span className="label">Average score / 100</span></div>
        <div><span className="big">{n("FIX") + n("BLOCKED")}</span><span className="label">Need work ({n("BLOCKED")} blocked)</span></div>
        <div><span className="big">{p(50)}</span><span className="label">Try-on latency p50</span></div>
        <div><span className="big">{p(90)}</span><span className="label">Try-on latency p90 · {lat.length} recorded</span></div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 40 }}>
        <button type="button" className="btn" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>
        <button type="button" className="btn ghost" onClick={exportJson} disabled={!rows.length}>Export JSON</button>
        <Link className="btn ghost" href="/check">Back to check</Link>
      </div>

      <h2 className="h3" style={{ marginBottom: 12 }}>Top reasons</h2>
      <div className="table-wrap" style={{ marginBottom: 40 }}>
        <table className="table">
          <thead><tr><th>Check</th><th>Fail</th><th>Warn</th><th>Clothsy code</th></tr></thead>
          <tbody>
            {top.length ? top.map(([id, x]) => (
              <tr key={id}><td>{x.label}</td><td className="num">{x.fail}</td><td className="num">{x.warn}</td><td className="num">{x.code ?? "—"}</td></tr>
            )) : <tr><td colSpan={4} className="muted">No problems found.</td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="h3" style={{ marginBottom: 12 }}>Every photo</h2>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>#</th><th>Product</th><th>Verdict</th><th>Score</th><th>Main reason</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="num">{r.index}</td>
                <td>{r.title || r.name}</td>
                <td><Chip verdict={r.verdict} /></td>
                <td className="num">{r.score}</td>
                <td className="num">{r.top ?? "—"}{r.topCode ? ` → ${r.topCode}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
