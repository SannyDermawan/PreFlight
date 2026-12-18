"use client";
import { useEffect, useState } from "react";
import { topReason } from "@/lib/checks";
import type { Entry } from "@/lib/client/results";
import { Chip } from "./Chip";
import { Crosshair } from "./Crosshair";

/** One product: index, verdict chip, photo with sweep + crosshair on the main problem, title, top reason. */
export function ProductCard({ entry, onSelect, selected, cta = "Inspect" }: { entry: Entry; onSelect?: () => void; selected?: boolean; cta?: string }) {
  const r = entry.result;
  const top = r ? topReason(r.report) : undefined;
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (entry.state !== "done") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setLanded(true), reduce ? 0 : 900);
    return () => clearTimeout(t);
  }, [entry.state]);

  const img = entry.thumb ?? r?.url ?? null;
  const body = (
    <>
      <div className="card-top">
        <span className="label">{entry.index}</span>
        <Chip verdict={entry.state === "done" && landed && r ? r.report.verdict : null} />
      </div>
      <div className="card-pic">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" loading="lazy" />
        ) : <div className="empty label">{entry.state === "error" ? "No image" : "Loading"}</div>}
        {entry.state === "done" && <span className={`sweep${landed ? "" : " run"}`} style={{ position: "absolute" }} />}
        <Crosshair point={top?.point} text={top ? top.label : undefined} on={landed} />
        {entry.aiGenerated && <span className="aiGenerated-tag label">AI-generated</span>}
      </div>
      <div className="card-title" title={entry.title}>{entry.title || entry.name}</div>
      <div className="card-reason">
        {entry.state === "error" ? `Couldn’t check: ${entry.error}` :
          entry.state !== "done" || !landed ? "Checking format, size and pixels…" :
          top ? `${top.label}: ${top.value}${top.clothsyCode ? ` → ${top.clothsyCode}` : ""}` : `All ${r!.report.checks.length} checks passed`}
      </div>
      {onSelect && <span className="card-bar" aria-hidden><span>{cta}</span><span>→</span></span>}
    </>
  );
  if (!onSelect) return <div className="card">{body}</div>;
  return (
    <button type="button" className="card" onClick={onSelect} aria-pressed={selected}
      aria-label={`${entry.index} ${entry.title}: ${r ? r.report.verdict : "checking"}. ${cta}`}>
      {body}
    </button>
  );
}
