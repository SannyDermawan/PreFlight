"use client";
import { useCallback, useRef, useState } from "react";

/** Before/after comparison. Drag anywhere, or focus the handle and use ←/→ (5 %), Shift (20 %), Home/End. */
export function ProofSlider({ before, after, beforeLabel, afterLabel, badge, alt }: {
  before: string; after: string; beforeLabel: string; afterLabel: string; badge?: string; alt: string;
}) {
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFrom = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 5;
    const next = e.key === "ArrowLeft" ? pos - step : e.key === "ArrowRight" ? pos + step : e.key === "Home" ? 0 : e.key === "End" ? 100 : null;
    if (next === null) return;
    e.preventDefault();
    setPos(Math.max(0, Math.min(100, next)));
  };

  return (
    <div ref={box} className="slider" style={{ ["--pos" as string]: `${pos}%` }}
      onPointerDown={(e) => { dragging.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); setFrom(e.clientX); }}
      onPointerMove={(e) => { if (dragging.current) setFrom(e.clientX); }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={before} alt={`${alt}: ${beforeLabel}`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="after" src={after} alt={`${alt}: ${afterLabel}`} />
      <span className="divider" aria-hidden />
      <button type="button" className="handle" role="slider" aria-label={`Compare ${beforeLabel} and ${afterLabel}`}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)} aria-valuetext={`${Math.round(100 - pos)}% ${afterLabel} visible`}
        onKeyDown={onKey}>‹ ›</button>
      <span className="tagl label">{beforeLabel}</span>
      <span className="tagr label">{afterLabel}</span>
      {badge && <span className="tagb label">{badge}</span>}
    </div>
  );
}
