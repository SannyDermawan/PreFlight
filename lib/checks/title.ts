import { API_RULES } from "./thresholds";
import type { CheckResult } from "./types";

/** Garment words. A title should say what the item is; Clothsy uses it for placement. */
export const GARMENT_WORDS = [
  "abaya", "anorak", "baju", "batik", "blazer", "blouse", "bodysuit", "bomber", "camisole", "cami", "cardigan", "coat",
  "corset", "crewneck", "crop top", "dress", "flannel", "fleece", "gilet", "gown", "henley", "hijab", "hoodie", "jacket",
  "jersey", "jumper", "jumpsuit", "kaftan", "kebaya", "kemeja", "kimono", "knit", "kurta", "kurti", "overshirt", "parka",
  "polo", "poncho", "pullover", "romper", "sari", "saree", "shacket", "shirt", "skirt", "slip", "sweater", "sweatshirt",
  "tank", "tee", "t-shirt", "tshirt", "top", "trench", "tunic", "turtleneck", "vest", "windbreaker", "trousers", "pants",
  "jeans", "shorts", "chinos", "leggings", "joggers", "culottes", "sarong", "cheongsam", "qipao", "hanbok",
] as const;

export function findGarmentWord(title: string): string | null {
  const t = ` ${title.toLowerCase().replace(/[^a-z0-9\- ]+/g, " ")} `;
  // Longest first so "crop top" wins over "top" and "t-shirt" over "shirt".
  for (const w of [...GARMENT_WORDS].sort((a, b) => b.length - a.length)) {
    if (t.includes(` ${w} `) || t.includes(` ${w}s `) || t.includes(` ${w}es `)) return w;
  }
  return null;
}

/** True when the title is only a code like "SKU-48213-BLK" with no real words. */
export function looksLikeSku(title: string): boolean {
  const t = title.trim();
  if (!t) return false;
  const words = t.split(/[\s_\-/.#]+/).filter(Boolean);
  // A real word has 3+ letters and a vowel; short all-caps tokens like "BLK" or "NV" are codes.
  const realWords = words.filter(
    (w) => /^[a-z]{3,}$/i.test(w) && /[aeiouy]/i.test(w) && !(w.length <= 4 && w === w.toUpperCase())
      && !/^(sku|ref|art|item|prod|style|col)$/i.test(w),
  );
  const hasDigits = /\d/.test(t);
  return hasDigits && realWords.length === 0;
}

export function checkTitle(title: string | undefined | null): CheckResult {
  const base = { id: "title", group: "C" as const, label: "Product title", threshold: `1–${API_RULES.titleMaxChars} chars, names the garment` };
  const t = (title ?? "").trim();
  if (!t) return { ...base, status: "fail", value: "missing", reason: "No title. Clothsy uses the title to understand the garment and place it better.", remedy: { kind: "edit-title" } };
  if (t.length > API_RULES.titleMaxChars) return { ...base, status: "fail", value: `${t.length} chars`, raw: t.length, reason: `Over ${API_RULES.titleMaxChars} characters; Clothsy accepts at most ${API_RULES.titleMaxChars}.`, remedy: { kind: "edit-title" } };
  if (looksLikeSku(t)) return { ...base, status: "fail", value: `"${t}"`, reason: "Only a product code. It tells the try-on nothing about the garment.", remedy: { kind: "edit-title" } };
  const word = findGarmentWord(t);
  if (!word) return { ...base, status: "warn", value: `"${t}"`, reason: "Doesn't say what the garment is (e.g. dress, jacket, shirt).", remedy: { kind: "edit-title" } };
  return { ...base, status: "pass", value: `"${t}"`, reason: `Names the garment ("${word}").`, remedy: { kind: "none" } };
}

/** Suggests a title from the measured colour and any garment word already present. Always editable by the user. */
export function suggestTitle(current: string | undefined | null, colorName: string | null, fallbackType = "top"): string {
  const t = (current ?? "").trim();
  const word = t ? findGarmentWord(t) : null;
  const type = word ?? fallbackType;
  const color = colorName ? colorName.charAt(0).toUpperCase() + colorName.slice(1) : "";
  const base = [color, type].filter(Boolean).join(" ");
  if (t && !looksLikeSku(t) && word) return t.slice(0, API_RULES.titleMaxChars);
  if (t && !looksLikeSku(t)) return `${t} ${type}`.slice(0, API_RULES.titleMaxChars);
  return base.slice(0, API_RULES.titleMaxChars);
}
