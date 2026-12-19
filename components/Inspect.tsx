"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { findItem } from "@/lib/catalog";
import { topReason } from "@/lib/checks";
import { runItems, useEntries } from "@/lib/client/results";
import { Chip, StatusMark } from "./Chip";
import { Crosshair } from "./Crosshair";

const ID = "06";
const ORDER = ["format", "size", "resolution", "blur", "exposure", "background", "framing", "crop", "items", "title"];
const GLYPH: Record<string, string> = { format: "▤", size: "⇲", resolution: "▦", blur: "◎", exposure: "◐", background: "▧", framing: "⌗", crop: "⌜", items: "①", title: "Aa" };

/** One demo photo, large, with every check listed beside it as it comes back from this browser. */
export function Inspect() {
  const item = findItem(ID)!;
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); runItems([ID]); io.disconnect(); } }, { rootMargin: "200px" });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const r = useEntries().find((e) => e.key === `demo-${ID}`)?.result;
  const checks = r ? ORDER.map((id) => r.report.checks.find((c) => c.id === id)).filter((c) => c !== undefined) : [];
  const top = r ? topReason(r.report) : undefined;
  const [hover, setHover] = useState<string | null>(null);
  const focus = hover ? checks.find((c) => c.id === hover) : undefined;
  const mark = focus ? (focus.point ? { point: focus.point, text: focus.label } : null) : top ? { point: top.point, text: top.label } : null;

  return (
    <section ref={ref} className="section ins" aria-labelledby="ins-title">
      <div className="wrap ins-grid">
        <div className="ins-left">
          <span className="label">(01) One photo, every check</span>
          <h2 id="ins-title" className="h2 display">Ten checks.<br />One photo.</h2>
          <p className="look-sub">Item {item.id}, a {item.title.toLowerCase()}, checked in your browser just now. Point at a check to see where it looked.</p>
          <figure className={`ins-pic${seen ? " in" : ""}`} data-tilt>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.src} alt={`${item.title}, an AI-generated demo photo with a busy background`} width={1086} height={1448} loading="lazy" />
            <Crosshair point={mark?.point} text={mark?.text} on={Boolean(r)} />
            {focus && <span className={`ins-readout label${focus.status !== "pass" ? " bad" : ""}`}>{focus.label}: {focus.value}</span>}
            <span className="look-ai label">AI-generated</span>
          </figure>
          <div className="ins-foot">
            <span className="label">Verdict</span> {r ? <><Chip verdict={r.report.verdict} /> <b>{r.report.score}/100</b></> : <Chip verdict={null} />}
            <Link className="ins-open" href={`/check?item=${item.id}`}>Open the full report <span aria-hidden>→</span></Link>
          </div>
        </div>
        <ol className="ins-list" aria-live="polite">
          {ORDER.map((id, i) => {
            const c = checks.find((x) => x.id === id);
            return (
              <li key={id} className={`ins-row${c && (c.status === "fail" || c.status === "warn") ? " bad" : ""}${hover === id ? " on" : ""}`} style={{ transitionDelay: `${i * 50}ms` }}
                tabIndex={c ? 0 : -1} onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(id)} onBlur={() => setHover(null)}>
                <span className="ins-n label">{String(i + 1).padStart(2, "0")}</span>
                <span className="ins-ic" aria-hidden>{GLYPH[id]}</span>
                <span className="ins-body">
                  <span className="ins-name">{c?.label ?? id}</span>
                  <span className="ins-val">{c ? `${c.value} · rule ${c.threshold}` : "Waiting for the check…"}</span>
                  {c && <span className="ins-why">{c.reason}</span>}
                </span>
                <span className="ins-st">{c ? <StatusMark status={c.status} /> : null}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
