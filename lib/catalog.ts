import data from "@/public/demo/catalog.json";
import tryons from "@/public/demo/tryons/manifest.json";

export interface CatalogItem {
  id: string;
  file: string;
  title: string;
  /** The verdict this demo photo is built to earn; guarded by test/catalog.test.ts, never shown as a result. */
  expect: string;
  defect: string | null;
  src: string;
  thumb: string;
  bytes: number;
  width: number;
  height: number;
  aiGenerated: boolean;
}

export interface RecordedTryon {
  /** Catalog item id the garment came from. */
  itemId: string;
  /** Which garment photo was sent: the original, or the auto-fixed version. */
  variant: "original" | "fixed";
  status: "success" | "failed";
  resultSrc: string | null;
  errorCode: string | null;
  message: string | null;
  /** Milliseconds from the start request (upload and POST /tryons) to the poll that returned success or failed. */
  latencyMs: number;
  recordedAt: string;
  tryonId: string;
}

export const catalog = data as unknown as { note: string; person: { src: string; thumb: string; aiGenerated: boolean }; items: CatalogItem[] };
export const recorded = (tryons as { entries: RecordedTryon[] }).entries;
export const findItem = (id: string) => catalog.items.find((i) => i.id === id);

export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
}
