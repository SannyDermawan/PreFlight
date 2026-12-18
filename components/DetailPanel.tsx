"use client";
import { useState } from "react";
import { formatBytes, topReason, type CheckResult } from "@/lib/checks";
import type { Entry } from "@/lib/client/results";
import { useFix } from "@/lib/client/useFix";
import { Chip, StatusMark } from "./Chip";
import { Crosshair } from "./Crosshair";
import { ProofSlider } from "./ProofSlider";
import { TryonProof } from "./TryonProof";

const GROUPS: { g: CheckResult["group"]; name: string }[] = [
  { g: "A", name: "Clothsy API rules · exact" },
  { g: "B", name: "Photo quality · heuristic" },
  { g: "C", name: "Product title" },
];
const ACTION_TEXT: Record<string, string> = {
  exposure: "Light exposure correction", pad: "Add margin around the garment", resize: "Resize to 1600 px on the long side",
  "to-jpeg": "Save as JPEG", compress: "Compress under 4 MB",
};

export function DetailPanel({ entry, onClose }: { entry: Entry | undefined; onClose: () => void }) {
  const [focus, setFocus] = useState<string | null>(null);
  const [runFix, setRunFix] = useState(false);
  const [copied, setCopied] = useState(false);
  const fix = useFix(entry, runFix);

  if (!entry) return <div className="panel-inner"><p className="empty">Pick a product to see every check, the numbers, and what to do.</p></div>;
  const r = entry.result;
  if (entry.state === "error") return <div className="panel-inner"><Head entry={entry} onClose={onClose} /><p className="notice warn">Couldn’t check this photo: {entry.error}</p></div>;
  if (!r) return <div className="panel-inner"><Head entry={entry} onClose={onClose} /><p className="label">Checking…</p></div>;

  const report = r.report;
  const shown = report.checks.find((c) => c.id === focus) ?? topReason(report);
  const img = r.url || entry.thumb;
  const fixedReport = fix?.after?.report;
  const canSendOriginal = report.checks.every((c) => c.group !== "A" || c.status !== "fail");

  return (
    <div className="panel-inner">
      <Head entry={entry} onClose={onClose} />
      <div className="panel-pic">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={`${entry.title}${entry.aiGenerated ? ", AI-generated demo photo" : ""}`} />
        ) : <p className="empty">No image to show</p>}
        <Crosshair point={shown?.point} text={shown ? `${shown.label} · ${shown.value}` : undefined} />
        {entry.aiGenerated && <span className="aiGenerated-tag label">AI-generated demo photo</span>}
      </div>
      <dl className="kv">
        <dt>Score</dt><dd>{report.score}/100</dd>
        <dt>File</dt><dd>{r.mime || "unknown"} · {formatBytes(r.bytes)}{r.width ? ` · ${r.width}×${r.height}` : ""}</dd>
        <dt>Checked in</dt><dd>{entry.source === "url" ? "server + this browser" : "this browser"} · {Math.round(r.ms)} ms</dd>
      </dl>

      <div>
        {GROUPS.map(({ g, name }) => {
          const list = report.checks.filter((c) => c.group === g);
          if (!list.length) return null;
          return (
            <div key={g}>
              <div className="label group-label">{name}</div>
              <div className="checks-list">
                {list.map((c) => (
                  <button key={c.id} type="button" className="crow" aria-pressed={shown?.id === c.id} onClick={() => setFocus(c.id)} disabled={!c.point && c.status === "pass"}>
                    <StatusMark status={c.status} />
                    <span className="name">{c.label}</span>
                    <span className="val">{c.value}</span>
                    {c.status !== "pass" && <span className="why">{c.reason} <span className="mono">Limit: {c.threshold}</span></span>}
                    {c.clothsyCode && c.status !== "pass" && <span className="code">→ Clothsy would return {c.clothsyCode}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {fix && (fix.plan.reshoot.length > 0 || report.verdict !== "READY" || fix.plan.title) && (
        <div style={{ display: "grid", gap: 10 }}>
          <div className="label">Auto-fix</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
            {fix.plan.actions.map((a) => <li key={a}>{ACTION_TEXT[a]}</li>)}
          </ul>
          {fix.plan.reshoot.length > 0 && (
            <div className="notice warn">
              <strong>Needs a reshoot, auto-fix can’t do this:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {fix.plan.reshoot.map((x) => <li key={x.check}>{x.check}: {x.instruction}</li>)}
              </ul>
            </div>
          )}
          {fix.plan.title && (
            <div className="notice">
              Suggested title: <strong>{fix.plan.title}</strong>{" "}
              <button type="button" className="btn ghost small" onClick={() => { navigator.clipboard?.writeText(fix.plan.title!).then(() => setCopied(true)); }}>{copied ? "Copied" : "Copy"}</button>
            </div>
          )}
          {!runFix && r.blob.size > 0 && <button type="button" className="btn" onClick={() => setRunFix(true)}>Auto-fix this photo</button>}
          {runFix && !fix.after && !fix.error && <p className="label">Fixing in your browser…</p>}
          {fix.error && <p className="notice warn">Auto-fix failed: {fix.error}</p>}
          {fix.after && fix.fix && (
            <>
              <ProofSlider before={r.url} after={fix.after.url} beforeLabel="Original" afterLabel="Auto-fixed" badge="Not a try-on" alt={entry.title} />
              <dl className="kv">
                <dt>After auto-fix</dt><dd><Chip verdict={fixedReport!.verdict} /> {fixedReport!.score}/100</dd>
                <dt>Changes</dt><dd>{fix.fix.applied.join("; ")}</dd>
              </dl>
              <a className="btn ghost" href={fix.after.url} download={`${entry.name.replace(/\.[^.]+$/, "")}-preflight.jpg`}>Download fixed JPEG</a>
            </>
          )}
        </div>
      )}

      <div style={{ display: "grid", gap: 10 }}>
        <div className="label">Prove it</div>
        <TryonProof
          item={entry.item}
          garment={fix?.fix?.blob ?? (canSendOriginal && r.blob.size ? r.blob : null)}
          garmentLabel={fix?.fix ? "the auto-fixed photo" : "this photo"}
          garmentUrl={fix?.after?.url ?? (r.url || null)}
          title={fix?.plan.title ?? entry.title}
        />
      </div>
    </div>
  );
}

function Head({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  return (
    <div className="panel-head">
      <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
        <span className="label">{entry.index} · {entry.source === "demo" ? "Demo catalog" : entry.source === "url" ? "From URL" : "Your photo"}</span>
        <h2 style={{ fontSize: 20, lineHeight: "26px", overflowWrap: "anywhere" }}>{entry.title || entry.name}</h2>
        <span><Chip verdict={entry.result?.report.verdict ?? null} /></span>
      </div>
      <button type="button" className="btn ghost small sheet-close" onClick={onClose} aria-label="Close details">Close</button>
    </div>
  );
}
