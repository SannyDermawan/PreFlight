"use client";
import { useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%*";

/** Characters settle left to right over `ms` (Artefakt-style decode). Instant under reduced motion. */
export function useDecode(text: string, ms = 600, delay = 0): string {
  const [out, setOut] = useState(text);
  useEffect(() => {
    const instant = !text || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const p = instant ? 1 : Math.max(0, Math.min(1, (now - start) / ms));
      const settled = Math.floor(p * text.length);
      let s = text.slice(0, settled);
      for (let i = settled; i < text.length; i++) s += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      setOut(s);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, ms, delay]);
  return out;
}
