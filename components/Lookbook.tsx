"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  const [filter, setFilter] = useState<"ALL" | "READY" | "FIX" | "BLOCKED">("ALL");
  const shown = catalog.items.filter((item) => {
    if (filter === "ALL") return true;
    const v = demo.find((x) => x.index === item.id)?.result?.report.verdict;
    return v === filter;
  });

  return (
    <section id="catalog" className="section look-section" aria-labelledby="look-title">
      <div className="wrap">
        <div className="look-head">
          <span className="label">(02) The demo catalog</span>
          <h2 id="look-title" className="h2 display">{ready ? `${count("READY")} of ${total} are ready for try-on.` : `Checking ${total} photos…`}</h2>
          <dl className="look-counts" aria-live="polite">
            <div><dt>Ready</dt><dd>{ready ? count("READY") : "—"}</dd></div>
            <div><dt>Fix</dt><dd>{ready ? count("FIX") : "—"}</dd></div>
            <div><dt>Blocked</dt><dd>{ready ? count("BLOCKED") : "—"}</dd></div>
            <div><dt>Credits</dt><dd>0</dd></div>
          </dl>
        </div>
        <div className="look-filter" role="group" aria-label="Show photos by verdict">
          {(["ALL", "READY", "FIX", "BLOCKED"] as const).map((f) => (
            <button key={f} type="button" className="filter-chip" aria-pressed={filter === f} onClick={() => setFilter(f)} disabled={f !== "ALL" && !ready}>
              {f === "ALL" ? "All" : f} <span>{f === "ALL" ? total : ready ? count(f) : "—"}</span>
            </button>
          ))}
        </div>
        <div ref={ref}>
          <Rail count={shown.length} key={filter}>
            {shown.map((item) => {
              const e = demo.find((x) => x.index === item.id);
              return <Look key={item.id} id={item.id} title={item.title} thumb={item.thumb} entry={e} />;
            })}
          </Rail>
        </div>
        <div className="look-more">
          <Link className="bracket-btn" href="/check?run=demo">
            <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
            See all {total} photos <span aria-hidden>→</span>
          </Link>
        </div>
        <p className="look-foot label">
          <span>AI-generated demo photos. Nine carry one problem each on purpose, so this is a demo, not a benchmark.</span>
          <span>{ready && checksPer ? `${checksPer} checks a photo · median ${Math.round(medMs ?? 0)} ms in this browser` : "Checked in your browser, nothing uploaded"}</span>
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
  const score = r && landed ? `${r.report.score}/100` : "—";
  const tag = !r || !landed ? "Checking" : top?.clothsyCode ?? (top ? top.label : "Ready for try-on");
  return (
    <Link href={`/check?item=${id}`} className="look" data-tilt draggable={false} aria-label={`${id} ${title}: ${verdict ?? "checking"}. Inspect`}>
      <div className="look-top"><span className="label">{id}</span><span className="look-plus" aria-hidden>+</span></div>
      <div className="look-name"><span className="look-title">{title}</span><span className="look-score">{score}</span></div>
      <div className="look-pic">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb} alt="" loading="lazy" width={720} height={960} draggable={false} />
        {r && <span className={`sweep${landed ? "" : " run"}`} style={{ position: "absolute" }} />}
        <Crosshair point={top?.point} on={landed} />
        <span className="look-ai label">AI-generated</span>
      </div>
      <div className="look-tags">
        <Chip verdict={verdict} />
        <span className={`look-tag${verdict && verdict !== "READY" ? " bad" : ""}`}>{tag}</span>
      </div>
      <span className="look-reason">{reason}</span>
      <span className="look-bar" aria-hidden><span>Inspect</span><span>→</span></span>
    </Link>
  );
}

/**
 * A sideways row of cards: swipe on touch, scroll or drag with a mouse, arrow buttons and arrow keys.
 * Uses native horizontal scroll with snap points, so it keeps working without the drag code.
 */
function Rail({ children, count }: { children: ReactNode; count: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ at: 0, end: false, start: true });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setPos({ at: max > 0 ? el.scrollLeft / max : 0, start: el.scrollLeft < 4, end: el.scrollLeft > max - 4 });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // mouse drag; touch and trackpads use native scrolling
    let down = false, moved = false, x0 = 0, s0 = 0;
    const onDown = (e: PointerEvent) => { if (e.pointerType !== "mouse" || e.button !== 0) return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 5) { moved = true; setDragging(true); try { el.setPointerCapture(e.pointerId); } catch {} }
      if (moved) el.scrollLeft = s0 - dx;
    };
    const onUp = () => { if (!down) return; down = false; if (moved) setTimeout(() => setDragging(false), 0); };
    // a drag must not open the card under the pointer
    const onClick = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick, true);
    const noNative = (e: DragEvent) => e.preventDefault();
    el.addEventListener("dragstart", noNative);
    return () => {
      el.removeEventListener("dragstart", noNative);
      el.removeEventListener("scroll", update); window.removeEventListener("resize", update);
      el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp); el.removeEventListener("pointercancel", onUp); el.removeEventListener("click", onClick, true);
    };
  }, []);

  const step = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const w = card ? card.getBoundingClientRect().width + 12 : el.clientWidth * 0.8;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * w * Math.max(1, Math.floor(el.clientWidth / w) - 1), behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <div className="rail">
      <div ref={track} className={`rail-track${dragging ? " drag" : ""}`} tabIndex={0} role="region" aria-label={`Demo catalog, ${count} photos. Scroll sideways.`}
        onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); step(1); } if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); } }}>
        {children}
      </div>
      <div className="rail-bar">
        <span className="label rail-hint">Swipe or drag sideways</span>
        <div className="rail-progress" aria-hidden><span style={{ transform: `scaleX(${Math.max(0.06, pos.at)})` }} /></div>
        <div className="rail-btns">
          <button type="button" className="rail-btn" onClick={() => step(-1)} disabled={pos.start} aria-label="Previous photos">←</button>
          <button type="button" className="rail-btn" onClick={() => step(1)} disabled={pos.end} aria-label="Next photos">→</button>
        </div>
      </div>
    </div>
  );
}
