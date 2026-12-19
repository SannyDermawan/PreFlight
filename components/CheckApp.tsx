"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { catalog } from "@/lib/catalog";
import { addFiles, addUrl, runDemo, useEntries } from "@/lib/client/results";
import { DetailPanel } from "./DetailPanel";
import { ProductCard } from "./ProductCard";

/** Remounts the app when the query changes, so a link to ?tab=yours or ?item=08 always takes effect. */
export function CheckKeyed() {
  const params = useSearchParams();
  return <CheckApp key={`${params.get("tab") ?? ""}|${params.get("item") ?? ""}|${params.get("url") ?? ""}`} />;
}

export function CheckApp() {
  const params = useSearchParams();
  const [tab, setTab] = useState<"demo" | "yours">(params.get("tab") === "yours" || params.get("url") ? "yours" : "demo");
  const [selected, setSelected] = useState<string | null>(params.get("item") ? `demo-${params.get("item")}` : null);
  const [open, setOpen] = useState(Boolean(params.get("item")));
  const entries = useEntries();

  useEffect(() => { if (tab === "demo") runDemo(); }, [tab]);
  // A URL handed over from the footer form (/check?url=…) is checked once, as if pasted here.
  const handed = useRef<string | null>(null);
  useEffect(() => {
    const u = params.get("url");
    if (!u || handed.current === u) return;
    handed.current = u;
    addUrl(u, "").then((key) => { if (key) { setSelected(key); setOpen(true); } });
  }, [params]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const list = entries.filter((e) => (tab === "demo" ? e.source === "demo" : e.source !== "demo"));
  const done = list.filter((e) => e.state === "done" && e.result);
  const n = (v: string) => done.filter((e) => e.result!.report.verdict === v).length;
  const current = entries.find((e) => e.key === selected);
  const select = (key: string) => { setSelected(key); setOpen(true); };

  return (
    <div className="check">
      <div className="check-main">
        <div className="tabs" role="tablist" aria-label="Photos to check">
          <button role="tab" className="tab" aria-selected={tab === "demo"} onClick={() => setTab("demo")}>Demo catalog ({catalog.items.length})</button>
          <button role="tab" className="tab" aria-selected={tab === "yours"} onClick={() => setTab("yours")}>Your photos ({entries.filter((e) => e.source !== "demo").length})</button>
        </div>

        {tab === "yours" && <AddPhotos onAdded={(key) => key && select(key)} />}

        <div className="toolbar">
          <div className="counts label" aria-live="polite">
            <span>{done.length}/{list.length} checked</span>
            <span>✓ {n("READY")} ready</span>
            <span className="accent">! {n("FIX")} fix</span>
            <span className="accent">⊘ {n("BLOCKED")} blocked</span>
          </div>
          <Link className="btn ghost small" href="/report">View report <span className="arrow" aria-hidden>→</span></Link>
        </div>

        {tab === "demo" && <p className="label" style={{ marginBottom: 12 }}>AI-generated demo photos, most with one real defect. Checked in your browser just now.</p>}

        {list.length ? (
          <div className="cards check-grid">
            {list.map((e) => <ProductCard key={e.key} entry={e} selected={e.key === selected} onSelect={() => select(e.key)} />)}
          </div>
        ) : tab === "yours" ? <p className="empty">Your photos appear here. They’re checked in this browser and not uploaded.</p> : null}
      </div>

      {open && <button className="scrim" aria-label="Close details" onClick={() => setOpen(false)} />}
      <aside className={`check-panel${open ? " open" : ""}`} aria-label="Product details">
        <DetailPanel key={current?.key ?? "none"} entry={current} onClose={() => setOpen(false)} />
      </aside>
    </div>
  );
}

function AddPhotos({ onAdded }: { onAdded: (key: string | null) => void }) {
  const [over, setOver] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const files = async (list: FileList | null) => {
    if (!list?.length) return;
    const keys = await addFiles([...list]);
    onAdded(keys[0] ?? null);
  };

  return (
    <div className={`drop${over ? " over" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); files(e.dataTransfer.files); }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn" onClick={() => input.current?.click()}>Choose photos</button>
        <span className="muted">or drop them here. Any format; nothing is uploaded.</span>
        <input ref={input} type="file" aria-label="Choose photos to check" multiple accept="image/*,.heic,.heif,.webp,.avif" hidden onChange={(e) => { files(e.target.files); e.target.value = ""; }} />
      </div>
      <form className="url-row" style={{ flexWrap: "wrap" }} onSubmit={async (e) => {
        e.preventDefault();
        if (!url.trim()) return;
        setBusy(true);
        const key = await addUrl(url.trim(), title.trim());
        setBusy(false);
        setUrl("");
        onAdded(key);
      }}>
        <label className="sr-only" htmlFor="img-url">Image URL</label>
        <input id="img-url" className="input" type="url" inputMode="url" placeholder="https://your-store.com/product.jpg" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flexBasis: 280 }} />
        <label className="sr-only" htmlFor="img-title">Product title</label>
        <input id="img-title" className="input" placeholder="Product title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} style={{ flexBasis: 200 }} />
        <button className="btn ghost" disabled={busy}>{busy ? "Checking…" : "Check URL"}</button>
      </form>
      <span className="label">URL mode: our server fetches the address once, the way Clothsy would, and checks HTTPS, redirects, status and the 12 s limit.</span>
    </div>
  );
}
