"use client";
import { useEffect, useRef, useState } from "react";
import { catalog, findItem } from "@/lib/catalog";

const STEPS = [
  { n: "01", t: "Check", d: "Format and size against the Clothsy rules, then the pixels. All in your browser, nothing uploaded.", img: findItem("07")!.thumb, layer: "File and pixels" },
  { n: "02", t: "Fix", d: "Auto-fix converts, resizes and lifts exposure. Blur, clutter and crop get a reshoot note instead.", img: findItem("07")!.thumb, layer: "Auto-fix" },
  { n: "03", t: "Prove", d: "Clothsy puts the garment on a model, and the time it took is measured and shown.", img: catalog.person.thumb, layer: "Try-on" },
];

/** How it works as three stacked layers that pull apart, one per step, with the steps listed beside them. */
export function HowItWorks() {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOpen(true); io.disconnect(); } }, { threshold: 0.3 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!open || hold || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((a) => (a + 1) % STEPS.length), 2800);
    return () => clearInterval(t);
  }, [open, hold]);

  return (
    <section ref={ref} id="how" className="section layers" aria-labelledby="how-title">
      <div className="wrap layers-grid">
        <div className="layers-head">
          <span className="label">(03) How it works</span>
          <h2 id="how-title" className="h2 display">Check.<br />Fix.<br />Prove.</h2>
        </div>
        <div className={`stack${open ? " open" : ""}`} aria-hidden data-tilt>
          {STEPS.map((s, i) => (
            <div key={s.n} className={`plane p${i}${active === i ? " on" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.img} alt="" loading="lazy" width={720} height={960} />
              {i === 0 && <span className="plane-grid" />}
              {i === 1 && <span className="plane-fix" />}
              <span className="plane-tag label">{s.n} · {s.layer}</span>
            </div>
          ))}
        </div>
        <ol className="layers-list" onMouseLeave={() => setHold(false)}>
          {STEPS.map((s, i) => (
            <li key={s.n}>
              <button type="button" className={`layer-row${active === i ? " on" : ""}`} aria-pressed={active === i}
                onMouseEnter={() => { setHold(true); setActive(i); }} onFocus={() => { setHold(true); setActive(i); }} onClick={() => setActive(i)}>
                <span className="label">{s.n}</span>
                <span className="layer-t">{s.t}</span>
                <span className="layer-d">{s.d}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
