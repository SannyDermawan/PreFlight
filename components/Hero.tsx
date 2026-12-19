"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { formatBytes, type CheckResult } from "@/lib/checks";
import { findItem } from "@/lib/catalog";
import { runItems, useEntries } from "@/lib/client/results";
import { Garment3D } from "./Garment3D";
import { useDecode } from "./useDecode";

const HERO_ID = "01";
const CELL = 16; // fine grid, px
const RADIUS = 4; // cells lit around the pointer
const FADE = 600; // ms for a lit cell to fade out

const HEADLINE_1 = "Know which product photos will fail try-on,";
const HEADLINE_2 = "before your shoppers do.";

function Line({ k, v, delay }: { k: string; v: string; delay: number }) {
  const text = useDecode(v, 600, delay);
  return <span><b>{k}</b> {text}</span>;
}

function Decoded({ text, delay }: { text: string; delay: number }) {
  return <>{useDecode(text, 900, delay)}</>;
}

const val = (checks: CheckResult[] | undefined, id: string) => checks?.find((c) => c.id === id);

/** Cells of the fine grid light up under the pointer and fade out behind it. Off under reduced motion and on touch. */
function startCellGlow(el: HTMLElement | null, cv: HTMLCanvasElement | null): (() => void) | undefined {
  {
    if (!el || !cv) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const lit = new Map<string, number>(); // "col,row" -> time lit
    const aura = (getComputedStyle(el).getPropertyValue("--aura-rgb").trim() || "112 150 214").split(/[ ,]+/).join(",");
    let raf = 0;
    let dpr = 1;

    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.setAttribute("width", String(Math.round(el.clientWidth * dpr)));
      cv.setAttribute("height", String(Math.round(el.clientHeight * dpr)));
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const draw = () => {
      const now = performance.now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      for (const [key, t] of lit) {
        const age = now - t;
        if (age > FADE) { lit.delete(key); continue; }
        const [c, r] = key.split(",").map(Number);
        const a = 1 - age / FADE;
        ctx.fillStyle = `rgba(${aura},${(0.16 * a).toFixed(3)})`;
        ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 1, CELL - 1);
      }
      raf = lit.size ? requestAnimationFrame(draw) : 0;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = el.getBoundingClientRect();
      const cx = Math.floor((e.clientX - box.left) / CELL);
      const cy = Math.floor((e.clientY - box.top) / CELL);
      const now = performance.now();
      for (let dx = -RADIUS; dx <= RADIUS; dx++) {
        for (let dy = -RADIUS; dy <= RADIUS; dy++) {
          const d = Math.hypot(dx, dy);
          if (d > RADIUS) continue;
          // nearer cells look younger, so they stay brighter for longer
          const key = `${cx + dx},${cy + dy}`;
          const t = now - (d / RADIUS) * FADE * 0.7;
          if ((lit.get(key) ?? -Infinity) < t) lit.set(key, t);
        }
      }
      if (!raf) raf = requestAnimationFrame(draw);
      // tilt the garment toward the pointer, a few degrees at most
      el.style.setProperty("--tx", (((e.clientX - box.left) / box.width - 0.5) * 16).toFixed(2) + "deg");
      el.style.setProperty("--ty", (((e.clientY - box.top) / box.height - 0.5) * -8).toFixed(2) + "deg");
    };
    el.addEventListener("pointermove", onMove);
    return () => { el.removeEventListener("pointermove", onMove); ro.disconnect(); cancelAnimationFrame(raf); };
  }
}

export function Hero() {
  const item = findItem(HERO_ID)!;
  const entry = useEntries().find((e) => e.key === `demo-${HERO_ID}`);
  const ref = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => startCellGlow(ref.current, cv.current), []);

  useEffect(() => { runItems([HERO_ID]); }, []);
  const on3d = useCallback(() => ref.current?.classList.add("g3d-ready"), []);
  const scan = entry?.state === "done";

  const r = entry?.result;
  const checks = r?.report.checks;
  const pending = "········";
  const fmt = val(checks, "format");
  const bg = val(checks, "background");
  const sharp = val(checks, "blur");
  const exp = val(checks, "exposure");
  const frame = val(checks, "framing");
  const title = val(checks, "title");

  return (
    <section ref={ref} className="hx" style={{ ["--cell" as string]: `${CELL}px` }} aria-labelledby="hero-title">
      <div className="hx-grid" aria-hidden />
      <canvas ref={cv} className="hx-glow" aria-hidden />

      <div className="hx-inner">
        <div className="hx-top label">
          <span>Preflight / try-on readiness</span>
          <span className="hx-item" aria-hidden><Line k={`Item ${item.id}`} v={item.title.toUpperCase()} delay={0} /></span>
          <span className="hide-md">HackTheFashion Global’26</span>
        </div>

        <figure className={`hx-stage${scan ? " scan" : ""}`}>
          <div className="hx-halo" aria-hidden>
            <svg viewBox="-100 -100 200 200" className="hx-rings">
              <circle r="96" /><circle r="78" className="dash" /><circle r="60" /><circle r="34" className="dash" />
              {Array.from({ length: 72 }, (_, i) => <line key={i} x1="0" y1={i % 6 ? -92 : -88} x2="0" y2="-96" transform={`rotate(${i * 5})`} />)}
              <line x1="-100" y1="0" x2="-64" y2="0" /><line x1="64" y1="0" x2="100" y2="0" />
              <line x1="0" y1="64" x2="0" y2="100" />
            </svg>
          </div>
          <div className="hx-floor" aria-hidden />
          <div className="hx-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.src} alt={`${item.title}, an AI-generated demo photo`} width={1086} height={1448} fetchPriority="high" />
            <Garment3D src="/demo/garment-01.glb" onReady={on3d} />
            <span className="scanline" />
          </div>
          <figcaption className="sr-only">Live check of demo item {item.id}: {r ? `${r.report.verdict}, score ${r.report.score}` : "checking"}</figcaption>
        </figure>

        <div className="hx-side l" aria-hidden>
          <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
          <Line k="Format" v={fmt ? fmt.value : pending} delay={120} />
          <Line k="Size" v={r ? formatBytes(r.bytes) : pending} delay={180} />
          <Line k="Pixels" v={r ? `${r.width}×${r.height}` : pending} delay={240} />
        </div>
        <div className="hx-side r" aria-hidden>
          <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
          <Line k="Background" v={bg ? bg.value : pending} delay={300} />
          <Line k="Sharpness" v={sharp ? sharp.value : pending} delay={360} />
          <Line k="Exposure" v={exp ? exp.status.toUpperCase() : pending} delay={420} />
          <Line k="Framing" v={frame ? frame.value : pending} delay={480} />
        </div>

        <div className="hx-foot">
          <div className="hx-cell" aria-hidden>
            <span className="hx-ic"><span className="hx-cross" /></span>
            <span className="hx-cell-text">
              <Line k="Verdict" v={r ? `${r.report.verdict} · ${r.report.score}/100` : pending} delay={540} />
              <Line k="Title" v={title ? title.status.toUpperCase() : pending} delay={600} />
              <Line k="Checked in" v={r ? `${Math.round(r.ms)} MS` : pending} delay={660} />
            </span>
          </div>

          <div className="hx-center">
            <h1 id="hero-title" className="sr-only">{HEADLINE_1} {HEADLINE_2}</h1>
            <p className="hx-headline" aria-hidden>
              <span><Decoded text={HEADLINE_1.toUpperCase()} delay={200} /></span>
              <span><Decoded text={HEADLINE_2.toUpperCase()} delay={350} /></span>
            </p>
            <Link className="hx-btn" href="/check?run=demo">
              <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
              Run Preflight on the demo catalog <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>

          <Link className="hx-cell link" href="/check?tab=yours">
            <span className="hx-ic" aria-hidden>↑</span>
            <span className="hx-cell-text">
              <span><b>Check your photos</b></span>
              <span>Upload or paste a URL</span>
              <span>No login, no key <span className="arrow" aria-hidden>→</span></span>
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
