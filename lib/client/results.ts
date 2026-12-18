"use client";
import { useSyncExternalStore } from "react";
import { checkSize, decide, topReason, type CheckResult, type Verdict } from "@/lib/checks";
import { catalog, type CatalogItem } from "@/lib/catalog";
import { analyzeBlob, analyzeUrl, type Analyzed } from "./analyze";

export type Source = "demo" | "upload" | "url";

export interface Entry {
  key: string;
  source: Source;
  /** Display index, "01".. */
  index: string;
  title: string;
  name: string;
  thumb: string | null;
  aiGenerated: boolean;
  item?: CatalogItem;
  state: "pending" | "done" | "error";
  error?: string;
  result?: Analyzed;
  /** URL mode: the page URL the photo came from. */
  url?: string;
}

/** The part of a result /report needs; kept in sessionStorage so a reload doesn't lose it. */
export interface Summary {
  key: string;
  source: Source;
  index: string;
  title: string;
  name: string;
  verdict: Verdict;
  score: number;
  top: string | null;
  topCode: string | null;
  failing: { id: string; label: string; status: string; value: string; code?: string }[];
  bytes: number;
  mime: string;
  width: number;
  height: number;
  analyzeMs: number;
  aiGenerated: boolean;
}

const STORAGE = "preflight:results:v1";
let entries: Entry[] = [];
const listeners = new Set<() => void>();
const emit = () => { entries = [...entries]; persist(); listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const EMPTY: Entry[] = [];

export function useEntries(): Entry[] {
  return useSyncExternalStore(subscribe, () => entries, () => EMPTY);
}

export function summarize(e: Entry): Summary | null {
  if (e.state !== "done" || !e.result) return null;
  const r = e.result;
  const t = topReason(r.report);
  return {
    key: e.key, source: e.source, index: e.index, title: e.title, name: e.name,
    verdict: r.report.verdict, score: r.report.score,
    top: t ? `${t.label}: ${t.value}` : null, topCode: t?.clothsyCode ?? null,
    failing: r.report.checks.filter((c) => c.status === "fail" || c.status === "warn")
      .map((c: CheckResult) => ({ id: c.id, label: c.label, status: c.status, value: c.value, code: c.clothsyCode })),
    bytes: r.bytes, mime: r.mime, width: r.width, height: r.height, analyzeMs: Math.round(r.ms), aiGenerated: e.aiGenerated,
  };
}

function persist() {
  try {
    const s = entries.map(summarize).filter(Boolean);
    sessionStorage.setItem(STORAGE, JSON.stringify(s));
  } catch { /* storage full or blocked: the report falls back to re-running the demo */ }
}

export function storedSummaries(): Summary[] {
  try { return JSON.parse(sessionStorage.getItem(STORAGE) ?? "[]") as Summary[]; } catch { return []; }
}

function upsert(e: Entry) {
  const i = entries.findIndex((x) => x.key === e.key);
  if (i >= 0) entries[i] = e; else entries.push(e);
  emit();
}

const running = new Map<string, Promise<void>>();

/** Runs the checks on the given demo catalog photos, in this browser, once each per page load. */
export function runItems(ids: string[]): Promise<void> {
  const items = catalog.items.filter((i) => ids.includes(i.id));
  for (const item of items) {
    if (!entries.some((e) => e.key === `demo-${item.id}`)) {
      entries.push({ key: `demo-${item.id}`, source: "demo", index: item.id, title: item.title, name: item.file, thumb: item.thumb, aiGenerated: item.aiGenerated, item, state: "pending" });
    }
  }
  entries.sort(order);
  emit();
  return Promise.all(items.map((item) => {
    const key = `demo-${item.id}`;
    let job = running.get(key);
    if (!job) {
      job = (async () => {
        const base = entries.find((e) => e.key === key)!;
        try { upsert({ ...base, state: "done", result: await analyzeUrl(item.src, item.title) }); }
        catch (err) { upsert({ ...base, state: "error", error: err instanceof Error ? err.message : String(err) }); }
      })();
      running.set(key, job);
    }
    return job;
  })).then(() => undefined);
}

export const runDemo = () => runItems(catalog.items.map((i) => i.id));

const rank = (e: Entry) => (e.source === "demo" ? 0 : 1);
const order = (a: Entry, b: Entry) => rank(a) - rank(b) || (a.source === "demo" ? a.index.localeCompare(b.index) : 0);

let uploads = 0;
const nextIndex = () => String(++uploads).padStart(2, "0");

export async function addFiles(files: File[]): Promise<string[]> {
  const keys: string[] = [];
  const jobs = files.slice(0, 24).map(async (file) => {
    const key = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    keys.push(key);
    const title = titleFromName(file.name);
    const base: Entry = { key, source: "upload", index: `U${nextIndex()}`, title, name: file.name, thumb: null, aiGenerated: false, state: "pending" };
    upsert(base);
    try { upsert({ ...base, state: "done", result: await analyzeBlob(file, title) }); }
    catch (err) { upsert({ ...base, state: "error", error: err instanceof Error ? err.message : String(err) }); }
  });
  await Promise.all(jobs);
  return keys;
}

interface UrlCheckResponse {
  checks: CheckResult[];
  byteLength: number | null;
  contentType: string | null;
  image: { base64: string; mime: string } | null;
  error?: string;
}

export async function addUrl(url: string, title: string): Promise<string> {
  const key = `url-${Date.now()}`;
  const base: Entry = { key, source: "url", index: `L${nextIndex()}`, title: title || titleFromName(url), name: url, url, thumb: null, aiGenerated: false, state: "pending" };
  upsert(base);
  try {
    const res = await fetch("/api/check-url", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
    const data = (await res.json()) as UrlCheckResponse;
    if (!res.ok && !data.checks) throw new Error(data.error ?? `Check failed (${res.status})`);
    if (data.image) {
      const bin = Uint8Array.from(atob(data.image.base64), (c) => c.charCodeAt(0));
      const blob = new Blob([bin], { type: data.image.mime });
      upsert({ ...base, state: "done", result: await analyzeBlob(blob, base.title, data.checks) });
    } else {
      // No image body came back (failed download, or larger than 8 MB): report the URL checks,
      // plus the size rule when the server knows the length. Nothing is guessed about the pixels.
      const checks = [...data.checks];
      if (data.byteLength) checks.push(checkSize(data.byteLength));
      const result: Analyzed = {
        report: { ...decide(checks), quality: null }, url: "", blob: new Blob([]), bytes: data.byteLength ?? 0,
        mime: data.contentType ?? "", width: 0, height: 0, ms: 0,
      };
      upsert({ ...base, state: "done", result });
    }
  } catch (err) {
    upsert({ ...base, state: "error", error: err instanceof Error ? err.message : String(err) });
  }
  return key;
}

export function removeEntry(key: string) {
  entries = entries.filter((e) => e.key !== key);
  emit();
}

export function titleFromName(name: string): string {
  const last = name.split(/[\\/]/).pop() ?? name;
  return last.replace(/\?.*$/, "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}
