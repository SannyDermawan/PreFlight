"use client";
import { useEffect, useState } from "react";

const KEY = "preflight:loaded";

/**
 * Viewfinder loader. The counter follows real progress: it counts the hero images as they finish
 * loading. Shown once per browser session, never longer than ~2.5 s, skipped under reduced motion
 * (CSS hides it) and on repeat visits (an inline script marks the page before first paint).
 */
export function Loader({ images, thumb }: { images: string[]; thumb: string }) {
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (document.documentElement.classList.contains("seen")) { const r = requestAnimationFrame(() => setDone(true)); return () => cancelAnimationFrame(r); }
    let loaded = 0, target = 0, raf = 0, finished = false;
    const started = performance.now();
    const finish = () => {
      if (finished) return;
      finished = true;
      try { sessionStorage.setItem(KEY, "1"); } catch {}
      setShown(100);
      setTimeout(() => setDone(true), 150);
    };
    images.forEach((src) => {
      const img = new Image();
      img.onload = img.onerror = () => { loaded++; target = Math.round((loaded / images.length) * 100); };
      img.src = src;
    });
    let current = 0;
    const tick = (now: number) => {
      // Ease toward real progress; never run ahead of what has actually loaded.
      current += (target - current) * 0.12 + (current < target ? 0.4 : 0);
      current = Math.min(current, target);
      setShown(Math.floor(current));
      const elapsed = now - started;
      if ((target >= 100 && current >= 99.5 && elapsed > 700) || elapsed > 2500) finish();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [images]);

  return (
    <div className={`loader${done ? " done" : ""}`} aria-hidden={done} role="status" aria-label="Loading">
      <div className="loader-frame">
        <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb} alt="" />
        <span className="loader-count label mono">{String(shown).padStart(3, "0")}%</span>
      </div>
    </div>
  );
}

/** Runs before paint: skip the loader on repeat visits in the same session. */
export const loaderScript = `try{if(sessionStorage.getItem("${KEY}"))document.documentElement.classList.add("seen")}catch(e){}`;
