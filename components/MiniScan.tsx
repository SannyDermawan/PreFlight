"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { runItems, useEntries } from "@/lib/client/results";
import { ProductCard } from "./ProductCard";

const IDS = ["01", "03", "06", "09"];

/** Four demo products checked live in this browser as the section scrolls into view. */
export function MiniScan() {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const entries = useEntries().filter((e) => IDS.includes(e.index) && e.source === "demo");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { runItems(IDS); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section className="section" aria-labelledby="scan-title">
      <div className="wrap">
        <div className="section-head">
          <span className="label">(02) A scan, live</span>
          <div>
            <h2 id="scan-title" className="h2">Every card shows the reason, with the number.</h2>
            <p>These four are being checked right now, in your browser. The red cross marks where the problem is on the photo.</p>
          </div>
        </div>
        <div ref={ref} className="cards">
          {IDS.map((id) => {
            const e = entries.find((x) => x.index === id);
            return e ? <ProductCard key={id} entry={e} onSelect={() => router.push(`/check?item=${id}`)} /> :
              <div key={id} className="card"><div className="card-top"><span className="label">{id}</span><span className="chip pending">Waiting</span></div><div className="card-pic" /></div>;
          })}
        </div>
        <p style={{ marginTop: 20 }}><Link className="btn ghost small" href="/check?run=demo">See all 16 <span className="arrow" aria-hidden>→</span></Link></p>
      </div>
    </section>
  );
}
