"use client";
import { useEffect, useRef, useState } from "react";
import { percentile, recorded, type CatalogItem } from "@/lib/catalog";
import { ProofSlider } from "./ProofSlider";

const POLL_MS = 2500;
const GIVE_UP_MS = 3 * 60_000;

type Live =
  | { phase: "idle" }
  | { phase: "starting" }
  | { phase: "polling"; id: string; startedAt: number; elapsed: number }
  | { phase: "success"; id: string; resultUrl: string; latencyMs: number }
  | { phase: "failed"; message: string; code?: string };

const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");

/** Replay (recorded, free) or Live (spends one Clothsy credit). The two are never mixed on one result. */
export function TryonProof({ item, garment, garmentLabel, garmentUrl, title }: {
  item?: CatalogItem; garment: Blob | null; garmentLabel: string; garmentUrl: string | null; title: string;
}) {
  const replays = item ? recorded.filter((r) => r.itemId === item.id) : [];
  const [mode, setMode] = useState<"replay" | "live">(replays.length ? "replay" : "live");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);
  const [consent, setConsent] = useState(false);
  const [live, setLive] = useState<Live>({ phase: "idle" });
  const stop = useRef(false);

  useEffect(() => {
    fetch("/api/credits").then((r) => r.json()).then((d) => {
      setConfigured(d.configured !== false);
      setPaused(d.configured !== false && d.available === false);
    }).catch(() => setConfigured(false));
    return () => { stop.current = true; };
  }, []);

  async function start() {
    if (!garment) return;
    stop.current = false;
    setLive({ phase: "starting" });
    const form = new FormData();
    form.set("garment", garment, "garment");
    form.set("consent", consent ? "true" : "false");
    form.set("idempotencyKey", newKey()); // one key per click
    form.set("title", title);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/tryon", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "CREDIT_FLOOR" || data.code === "CAP_REACHED") setPaused(true);
        setLive({ phase: "failed", message: data.error ?? `Failed (${res.status})`, code: data.code });
        return;
      }
      const id: string = data.id;
      while (!stop.current) {
        const elapsed = performance.now() - t0;
        if (elapsed > GIVE_UP_MS) { setLive({ phase: "failed", message: "Stopped waiting after 3 minutes. The try-on may still finish on Clothsy’s side." }); return; }
        setLive({ phase: "polling", id, startedAt: t0, elapsed });
        await new Promise((r) => setTimeout(r, POLL_MS));
        const p = await fetch(`/api/tryon/${encodeURIComponent(id)}`);
        const d = await p.json();
        if (!p.ok && p.status !== 429) { setLive({ phase: "failed", message: d.error ?? `Poll failed (${p.status})`, code: d.code }); return; }
        if (d.status === "success" && d.resultUrl) { setLive({ phase: "success", id, resultUrl: d.resultUrl, latencyMs: performance.now() - t0 }); return; }
        if (d.status === "failed") { setLive({ phase: "failed", message: d.message ?? "Clothsy reported the try-on as failed." }); return; }
      }
    } catch (err) {
      setLive({ phase: "failed", message: err instanceof Error ? err.message : String(err) });
    }
  }

  const busy = live.phase === "starting" || live.phase === "polling";
  const ok = replays.filter((r) => r.status === "success" && r.resultSrc);
  const p50 = percentile(recorded.filter((r) => r.status === "success").map((r) => r.latencyMs), 50);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="segmented" role="group" aria-label="Try-on mode">
        <button type="button" aria-pressed={mode === "replay"} onClick={() => setMode("replay")}>Replay</button>
        <button type="button" aria-pressed={mode === "live"} onClick={() => setMode("live")}>Live</button>
      </div>

      {mode === "replay" ? (
        <>
          <span className="mode label">Replay: recorded try-ons</span>
          {ok.length ? ok.map((r) => (
            <div key={r.tryonId} style={{ display: "grid", gap: 8 }}>
              <ProofSlider before={item!.thumb} after={r.resultSrc!} beforeLabel="Garment" afterLabel={`Try-on, ${r.variant} photo`} badge="AI-generated preview" alt={item!.title} />
              <span className="label">Latency {(r.latencyMs / 1000).toFixed(1)} s · recorded {r.recordedAt.slice(0, 10)}</span>
            </div>
          )) : (
            <p className="notice">No recorded try-on for this item yet{p50 !== null ? "" : ", and none for the catalog"}. Recordings are made with the capture script and replayed here at no cost.</p>
          )}
          {replays.filter((r) => r.status === "failed").map((r) => (
            <p key={r.tryonId} className="notice warn">Recorded failure: {r.errorCode ?? "failed"}{r.message ? ` · ${r.message}` : ""}</p>
          ))}
        </>
      ) : (
        <>
          <span className="mode live label">Live: uses Clothsy credits</span>
          {configured === null ? (
            <p className="label">Checking whether Live is set up…</p>
          ) : configured === false ? (
            <p className="notice">Live try-on isn’t set up on this deployment.{replays.length ? " Replay works without it." : ""}</p>
          ) : paused ? (
            <div style={{ display: "grid", gap: 8 }}>
              <p className="notice">Live try-on is paused to keep the remaining Clothsy credits in reserve. Replay shows real recorded try-ons for free.</p>
              <button type="button" className="btn" onClick={() => setMode("replay")}>See Replay</button>
            </div>
          ) : !garment ? (
            <p className="notice">This photo can’t be sent as it is. Run Auto-fix first.</p>
          ) : (
            <>
              <p className="muted" style={{ fontSize: 13, lineHeight: "18px" }}>Sends {garmentLabel} to Clothsy and dresses the demo model in it. One try-on spends one Clothsy credit, so Live is limited to 3 per visitor every 10 minutes and pauses before the credits run low.</p>
              <label className="check-box">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={busy} />
                <span>I confirm I’m allowed to use this garment photo. The model is our AI-generated demo adult, not a real person.</span>
              </label>
              <button type="button" className="btn dark-btn" disabled={busy || !consent} onClick={start}>
                {busy ? "Running…" : "Run a live try-on (1 credit)"}
              </button>
            </>
          )}
          {live.phase === "starting" && <p className="label">Uploading and starting…</p>}
          {live.phase === "polling" && <p className="label" aria-live="polite">Waiting for Clothsy · {(live.elapsed / 1000).toFixed(0)} s</p>}
          {live.phase === "failed" && <p className="notice warn" role="alert">{live.code ? `${live.code}: ` : ""}{live.message}</p>}
          {live.phase === "success" && garmentUrl && (
            <div style={{ display: "grid", gap: 8 }}>
              <ProofSlider before={garmentUrl} after={live.resultUrl} beforeLabel="Garment" afterLabel="Try-on" badge="AI-generated preview" alt={title} />
              <span className="label">Latency {(live.latencyMs / 1000).toFixed(1)} s, from the start request to the result · Clothsy try-on <a href={live.resultUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>{live.id}</a></span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
