/**
 * Records real Clothsy try-ons of demo catalog photos for Replay mode.
 *
 *   npm run capture -- 01 05 07:fixed            # dry run: shows the plan and your credits, spends nothing
 *   npm run capture -- --yes --max 3 01 05 07:fixed
 *
 * Each argument is a catalog item id, optionally with `:fixed` to send the photo after Preflight's
 * auto-fix (emulated with sharp, same steps as the browser) instead of the original file.
 * Every try-on that Clothsy starts spends one credit; a photo Clothsy rejects on upload spends none.
 *
 * Reads CLOTHSY_API_KEY from the environment (.env.local is loaded by the npm script). The key is
 * never printed. Writes result images to public/demo/tryons/ and appends to its manifest.json.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { Clothsy, ClothsyError } from "clothsy-ai";
import { checkPhoto, sniffFormat, API_RULES } from "@/lib/checks";
import type { RecordedTryon } from "@/lib/catalog";
import { emulateFix, loadPhoto } from "@/lib/node/photo";

const BASE_URL = "https://api.clothsyai.fabricvton.com/api/v1";
const ROOT = path.join(import.meta.dirname, "..", "public");
const TRYONS = path.join(ROOT, "demo", "tryons");
const MANIFEST = path.join(TRYONS, "manifest.json");
const POLL_MS = 2500;
const GIVE_UP_MS = 180_000;

interface Item { id: string; src: string; title: string }
interface Job { item: Item; variant: "original" | "fixed"; bytes: Buffer; title: string; verdict: string; format: string }

function parseArgs(argv: string[]) {
  let yes = false, max = 3;
  const picks: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yes") yes = true;
    else if (a === "--max") max = Number.parseInt(argv[++i] ?? "", 10);
    else if (/^\d{2}(:fixed)?$/.test(a)) picks.push(a);
    else fail(`Unknown argument "${a}". Use item ids like 01 or 07:fixed, --max N and --yes.`);
  }
  if (!Number.isFinite(max) || max < 1) fail("--max must be a positive number.");
  if (!picks.length) fail("Name at least one catalog item, e.g. 01 or 07:fixed.");
  return { yes, max, picks };
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

async function account(key: string) {
  const res = await fetch(`${BASE_URL}/account`, { headers: { authorization: `Bearer ${key}` } })
    .catch((e) => fail(`Couldn't reach Clothsy: ${e instanceof Error ? e.message : String(e)}`));
  const body = (await res.json().catch(() => ({}))) as { credits?: number; scope?: string; error?: string; code?: string };
  if (!res.ok) fail(`Clothsy /account answered ${res.status}${body.code ? ` (${body.code})` : ""}. Check CLOTHSY_API_KEY.`);
  return { credits: Number(body.credits ?? 0), scope: body.scope ?? "unknown" };
}

async function buildJob(item: Item, variant: Job["variant"]): Promise<Job> {
  const file = path.join(ROOT, item.src);
  if (variant === "fixed") {
    const { after, out, plan } = await emulateFix(file, item.title);
    return { item, variant, bytes: out, title: plan.title ?? item.title, verdict: after.verdict, format: "jpeg" };
  }
  const bytes = fs.readFileSync(file);
  const report = checkPhoto(await loadPhoto(bytes, item.title));
  return { item, variant, bytes, title: item.title, verdict: report.verdict, format: sniffFormat(bytes.subarray(0, 64)) };
}

function readManifest(): { note: string; entries: RecordedTryon[] } {
  return JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
}

function saveEntry(entry: RecordedTryon) {
  const m = readManifest();
  m.entries = [...m.entries.filter((e) => !(e.itemId === entry.itemId && e.variant === entry.variant)), entry]
    .sort((a, b) => a.itemId.localeCompare(b.itemId) || a.variant.localeCompare(b.variant));
  m.note = "Recorded Clothsy try-ons written by scripts/capture-demo.ts. Results are AI-generated previews.";
  fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + "\n");
}

async function run(c: Clothsy, personId: string, job: Job): Promise<RecordedTryon> {
  const base = { itemId: job.item.id, variant: job.variant, recordedAt: new Date().toISOString() };
  const t0 = Date.now();
  let tryonId = "";
  try {
    const contentType = job.format === "png" ? "image/png" : "image/jpeg";
    const up = await c.images.upload(new Uint8Array(job.bytes), { contentType, filename: `garment.${job.format === "png" ? "png" : "jpg"}` });
    const key = `pf-capture-${job.item.id}-${job.variant}-${t0}`;
    const created = await c.tryons.create({ person: { imageId: personId }, garment: { imageId: up.id }, title: job.title, consent: true, idempotencyKey: key });
    tryonId = created.id;
    const started = Date.now();
    while (Date.now() - started < GIVE_UP_MS) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      const t = await c.tryons.retrieve(tryonId);
      if (t.status === "pending") continue;
      const latencyMs = Date.now() - started;
      if (t.status === "success" && t.resultUrl) {
        const img = Buffer.from(await (await fetch(t.resultUrl)).arrayBuffer());
        const name = `${job.item.id}-${job.variant}.jpg`;
        await sharp(img).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toFile(path.join(TRYONS, name));
        return { ...base, status: "success", resultSrc: `/demo/tryons/${name}`, errorCode: null, message: null, latencyMs, tryonId };
      }
      return { ...base, status: "failed", resultSrc: null, errorCode: "TRYON_FAILED", message: t.message ?? null, latencyMs, tryonId };
    }
    throw new Error(`Still pending after ${GIVE_UP_MS / 1000} s (try-on ${tryonId}). Not recorded; it may still finish.`);
  } catch (e) {
    if (e instanceof ClothsyError && e.status && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 402 && e.status !== 429) {
      // Rejected by the API (e.g. UNSUPPORTED_IMAGE on upload). Worth recording: it's the failure Preflight predicts.
      return { ...base, status: "failed", resultSrc: null, errorCode: e.code, message: e.message, latencyMs: Date.now() - t0, tryonId };
    }
    throw e;
  }
}

async function main() {
  const { yes, max, picks } = parseArgs(process.argv.slice(2));
  const key = process.env.CLOTHSY_API_KEY?.trim();
  if (!key) fail("CLOTHSY_API_KEY isn't set. Put it in .env.local (never commit it).");

  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "demo", "catalog.json"), "utf8")) as { items: Item[] };
  const jobs: Job[] = [];
  for (const p of picks) {
    const [id, v] = p.split(":");
    const item = catalog.items.find((i) => i.id === id) ?? fail(`No catalog item ${id}.`);
    jobs.push(await buildJob(item, v === "fixed" ? "fixed" : "original"));
  }
  if (jobs.length > max) fail(`${jobs.length} try-ons planned but --max is ${max}. Raise --max on purpose if you mean it.`);

  const acct = await account(key);
  console.log(`Clothsy credits: ${acct.credits} (key scope: ${acct.scope})`);
  console.log("Plan:");
  for (const j of jobs) {
    const sendable = (j.format === "jpeg" || j.format === "png") && j.bytes.length <= API_RULES.maxBytes;
    console.log(`  ${j.item.id} ${j.variant.padEnd(8)} ${j.format.toUpperCase().padEnd(5)} ${(j.bytes.length / 1024).toFixed(0).padStart(5)} KB  Preflight: ${j.verdict.padEnd(7)} ${sendable ? "up to 1 credit" : "Clothsy should reject it on upload, 0 credits"}`);
  }
  if (acct.credits < jobs.length) fail("Not enough credits for this plan.");
  if (!yes) {
    console.log("Dry run: nothing sent, no credits spent. Add --yes to run it.");
    return;
  }

  const c = new Clothsy({ apiKey: key, baseUrl: BASE_URL, maxRetries: 1, timeoutMs: 60_000 });
  const person = await c.images.upload(new Uint8Array(fs.readFileSync(path.join(ROOT, "demo", "person.jpg"))), { contentType: "image/jpeg", filename: "person.jpg" });
  for (const j of jobs) {
    process.stdout.write(`${j.item.id} ${j.variant}: `);
    try {
      const entry = await run(c, person.id, j);
      saveEntry(entry);
      console.log(`${entry.status}${entry.errorCode ? ` ${entry.errorCode}` : ""} in ${(entry.latencyMs / 1000).toFixed(1)} s`);
    } catch (e) {
      console.log(`not recorded: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const after = await account(key);
  console.log(`Credits now: ${after.credits} (spent ${acct.credits - after.credits}).`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
