"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatBytes, type CheckResult } from "@/lib/checks";
import { findItem } from "@/lib/catalog";
import { runItems, useEntries } from "@/lib/client/results";
import { useDecode } from "./useDecode";

const HERO_ID = "01";
const CELL = 80;

function Hud({ k, v, delay }: { k: string; v: string; delay: number }) {
  const text = useDecode(v, 600, delay);
  return <span><b>{k}</b>{text}</span>;
}

const val = (checks: CheckResult[] | undefined, id: string) => checks?.find((c) => c.id === id);

export function Hero() {
  const item = findItem(HERO_ID)!;
  const entry = useEntries().find((e) => e.key === `demo-${HERO_ID}`);
  const ref = useRef<HTMLElement>(null);
  const [cell, setCell] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => { runItems([HERO_ID]); }, []);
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

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    setCell({ x: Math.floor((e.clientX - box.left) / CELL) * CELL, y: Math.floor((e.clientY - box.top) / CELL) * CELL });
  };

  return (
    <section ref={ref} className="hero" onPointerMove={onMove} onPointerLeave={() => setCell(null)} style={{ ["--cell" as string]: `${CELL}px` }} aria-labelledby="hero-title">
      <div className="hero-grid" aria-hidden />
      <div className={`hero-hl${cell ? " on" : ""}`} style={cell ? { left: cell.x, top: cell.y } : undefined} aria-hidden />
      <div className="hero-inner">
        <div className="hero-top label">
          <span>Preflight / try-on readiness</span>
          <span className="hide-sm">HackTheFashion Global’26 · Try-On Commerce</span>
        </div>

        <div className="hero-stage">
          <span className="hero-word left serif" aria-hidden>Photo</span>
          <figure className={`hero-frame${scan ? " scan" : ""}`} style={{ margin: 0 }}>
            <div className="pic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.thumb} alt={`${item.title}, an AI-generated demo photo`} width={720} height={960} />
              <span className="scanline" />
            </div>
            <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
            <figcaption className="sr-only">Live check of demo item {item.id}: {r ? `${r.report.verdict}, score ${r.report.score}` : "checking"}</figcaption>
            <div className="hud t" aria-hidden><Hud k={`Item ${item.id}`} v={item.title.toUpperCase()} delay={0} /></div>
            <div className="hud l" aria-hidden>
              <Hud k="Format" v={fmt ? fmt.value : pending} delay={120} />
              <Hud k="Size" v={r ? formatBytes(r.bytes) : pending} delay={180} />
              <Hud k="Pixels" v={r ? `${r.width}×${r.height}` : pending} delay={240} />
            </div>
            <div className="hud r" aria-hidden>
              <Hud k="Background" v={bg ? bg.value : pending} delay={300} />
              <Hud k="Sharpness" v={sharp ? sharp.value : pending} delay={360} />
              <Hud k="Exposure" v={exp ? exp.status.toUpperCase() : pending} delay={420} />
              <Hud k="Framing" v={frame ? frame.value : pending} delay={480} />
            </div>
            <div className="hud b" aria-hidden>
              <Hud k="Title" v={title ? title.status.toUpperCase() : pending} delay={540} />{"  "}
              <Hud k="Verdict" v={r ? `${r.report.verdict} · ${r.report.score}/100` : pending} delay={600} />
            </div>
          </figure>
          <span className="hero-word right serif" aria-hidden>Fit</span>
        </div>

        <div className="hero-sub">
          <h1 id="hero-title">Know which product photos will fail try-on, before your shoppers do.</h1>
          <div className="hero-cta">
            <Link className="btn" href="/check?run=demo">Run Preflight on the demo catalog <span className="arrow" aria-hidden>→</span></Link>
            <Link className="btn ghost" href="/check?tab=yours">Check your photos</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
