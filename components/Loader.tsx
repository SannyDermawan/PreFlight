"use client";
import { useEffect, useRef, useState } from "react";

const KEY = "preflight:loaded";

/**
 * Viewfinder loader that hands over to the hero. The counter follows real progress (the hero images
 * as they finish loading). When it reaches 100 the viewfinder grows from the centre into the exact box
 * of the hero garment, the white cover fades to reveal the grid, and the hero's labels come in.
 * Shown once per browser session, never longer than ~2.5 s, skipped under reduced motion and on
 * repeat visits (the inline script below decides before first paint).
 */
export function Loader({ images, thumb }: { images: string[]; thumb: string }) {
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<"count" | "morph" | "done">("count");
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reveal = () => root.classList.add("hero-in");
    if (!root.classList.contains("intro")) { reveal(); const r = requestAnimationFrame(() => setPhase("done")); return () => cancelAnimationFrame(r); }
    let loaded = 0, target = 0, raf = 0, finished = false;
    const timers: number[] = [];
    const started = performance.now();

    const finish = () => {
      if (finished) return;
      finished = true;
      try { sessionStorage.setItem(KEY, "1"); } catch {}
      setShown(100);
      const el = frame.current;
      const to = document.querySelector(".hx-pic")?.getBoundingClientRect();
      if (el && to && to.width > 0 && to.top < window.innerHeight) {
        // Pin the frame where it is in pixels, then animate it into the hero garment's box.
        const from = el.getBoundingClientRect();
        el.style.transition = "none";
        Object.assign(el.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, transform: "none" });
        void el.offsetWidth;
        el.style.removeProperty("transition");
        timers.push(window.setTimeout(() => {
          setPhase("morph");
          Object.assign(el.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
        }, 120));
        timers.push(window.setTimeout(reveal, 760));
        timers.push(window.setTimeout(() => { root.classList.add("hero-pic"); setPhase("done"); }, 1000));
      } else {
        reveal();
        root.classList.add("hero-pic");
        setPhase("done");
      }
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
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); };
  }, [images]);

  return (
    <div className={`loader ${phase}`} aria-hidden={phase !== "count"} role="status" aria-label="Loading">
      <div ref={frame} className="loader-frame">
        <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb} alt="" />
        <span className="loader-count label mono">{String(shown).padStart(3, "0")}%</span>
      </div>
    </div>
  );
}

/**
 * Runs before paint. First visit in a session with motion allowed: mark the page "intro" so the hero
 * waits for the loader. Otherwise the hero shows straight away. A timer makes sure the hero appears
 * even if scripts fail later.
 */
export const loaderScript = `(function(){var d=document.documentElement;try{var r=matchMedia("(prefers-reduced-motion: reduce)").matches;if(sessionStorage.getItem("${KEY}")||r){d.classList.add("seen","hero-in","hero-pic")}else{d.classList.add("intro")}}catch(e){d.classList.add("hero-in","hero-pic")}setTimeout(function(){d.classList.add("hero-in","hero-pic")},4000)})()`;
