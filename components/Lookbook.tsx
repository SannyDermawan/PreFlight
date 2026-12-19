"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { catalog, percentile } from "@/lib/catalog";
import { topReason } from "@/lib/checks";
import { runDemo, useEntries, type Entry } from "@/lib/client/results";
import { Chip } from "./Chip";
import { Crosshair } from "./Crosshair";

/**
 * The whole demo catalog as a lookbook: big photos, one mono caption each. Every photo is checked live in
 * this browser as the section scrolls into view; the headline counts come from those results.
 */
export function Lookbook() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { runDemo(); io.disconnect(); } }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const demo = useEntries().filter((e) => e.source === "demo");
  const done = demo.filter((e) => e.state === "done" && e.result);
  const total = catalog.items.length;
  const ready = done.length === total;
  const count = (v: string) => done.filter((e) => e.result!.report.verdict === v).length;
  const medMs = percentile(done.map((e) => e.result!.ms), 50);
  const checksPer = done[0]?.result?.report.checks.length;

  return (
    <section id="catalog" className="section look-section" aria-labelledby="look-title">
      <div className="wrap">
        <div className="look-head">
          <span className="label">(01) The demo catalog</span>
          <h2 id="look-title" className="h2">{ready ? `${count("READY")} of ${total} are ready for try-on.` : `Checking ${total} photos…`}</h2>
          <dl className="look-counts" aria-live="polite">
            <div><dt>Ready</dt><dd>{ready ? count("READY") : "—"}</dd></div>
            <div><dt>Fix</dt><dd>{ready ? count("FIX") : "—"}</dd></div>
            <div><dt>Blocked</dt><dd>{ready ? count("BLOCKED") : "—"}</dd></div>
            <div><dt>Credits</dt><dd>0</dd></div>
          </dl>
        </div>
        <div ref={ref} className="looks">
          {catalog.items.map((item) => {
            const e = demo.find((x) => x.index === item.id);
            return <Look key={item.id} id={item.id} title={item.title} thumb={item.thumb} entry={e} />;
          })}
        </div>
        <p className="look-foot label">
          <span>AI-generated demo photos. Nine carry one problem each on purpose, so this is a demo, not a benchmark.</span>
          <span>{ready && checksPer ? `${checksPer} checks a photo · median ${Math.round(medMs ?? 0)} ms in this browser` : "Checked in your browser, nothing uploaded"}</span>
          <Link className="look-all" href="/check?run=demo">Open the catalog <span aria-hidden>→</span></Link>
        </p>
      </div>
    </section>
  );
}

function Look({ id, title, thumb, entry }: { id: string; title: string; thumb: string; entry?: Entry }) {
  const r = entry?.state === "done" ? entry.result : undefined;
  const top = r ? topReason(r.report) : undefined;
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (!r) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setLanded(true), reduce ? 0 : 900);
    return () => clearTimeout(t);
  }, [r]);
  const verdict = r && landed ? r.report.verdict : null;
  const reason = entry?.state === "error" ? `Couldn’t check: ${entry.error}` :
    !r || !landed ? "Checking…" :
    top ? `${top.label}: ${top.value}${top.clothsyCode ? ` → ${top.clothsyCode}` : ""}` : `All ${r.report.checks.length} checks passed`;
  return (
    <Link href={`/check?item=${id}`} className="look" aria-label={`${id} ${title}: ${verdict ?? "checking"}. Inspect`}>
      <div className="look-pic">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb} alt="" loading="lazy" width={720} height={960} />
        {r && <span className={`sweep${landed ? "" : " run"}`} style={{ position: "absolute" }} />}
        <Crosshair point={top?.point} on={landed} />
        <span className="look-chip"><Chip verdict={verdict} /></span>
        <span className="look-ai label">AI-generated</span>
      </div>
      <div className="look-cap">
        <span className="look-title"><b>{id}</b> {title}</span>
        <span className={`look-reason${verdict && verdict !== "READY" ? " bad" : ""}`}>{reason}</span>
      </div>
    </Link>
  );
}
