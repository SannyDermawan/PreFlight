import "server-only";
import { timingSafeEqual, createHash } from "node:crypto";
import { Clothsy, ClothsyError } from "clothsy-ai";

/**
 * Guards for Live try-on. Every Live call spends one Clothsy credit, so it needs:
 *  - CLOTHSY_API_KEY set on the server (never sent to the browser),
 *  - the DEMO_PASSCODE the judge was given,
 *  - room under LIVE_TRYON_CAP (try-ons started by this server instance),
 *  - credits above LIVE_CREDIT_FLOOR (checked with GET /account before each start).
 */

export const BASE_URL = "https://api.clothsyai.fabricvton.com/api/v1";

export function liveConfig() {
  const key = process.env.CLOTHSY_API_KEY?.trim();
  const passcode = process.env.DEMO_PASSCODE?.trim();
  const cap = Number.parseInt(process.env.LIVE_TRYON_CAP ?? "", 10);
  const floor = Number.parseInt(process.env.LIVE_CREDIT_FLOOR ?? "", 10);
  return {
    configured: Boolean(key && passcode),
    key,
    passcode,
    cap: Number.isFinite(cap) && cap >= 0 ? cap : 0,
    floor: Number.isFinite(floor) && floor >= 0 ? floor : 30,
  };
}

/** Constant-time passcode comparison (hash both sides so lengths match). */
export function passcodeOk(given: string | null | undefined): boolean {
  const { passcode } = liveConfig();
  if (!passcode || !given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(passcode).digest();
  return timingSafeEqual(a, b);
}

// Starts counted per server instance. On Vercel an instance can be recycled, so the credit floor
// below is the hard stop; this cap only stops one warm instance from running away.
const g = globalThis as unknown as { __pfLiveStarts?: number };
export const liveStarts = () => g.__pfLiveStarts ?? 0;
export const countStart = () => { g.__pfLiveStarts = liveStarts() + 1; };

export function client(): Clothsy {
  const { key } = liveConfig();
  return new Clothsy({ apiKey: key, baseUrl: BASE_URL, maxRetries: 1, timeoutMs: 30_000 });
}

/** GET /account directly: the SDK's credits() drops the key's `scope`. */
export async function account(): Promise<{ credits: number; scope: string | null }> {
  const { key } = liveConfig();
  const res = await fetch(`${BASE_URL}/account`, { headers: { authorization: `Bearer ${key}` }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { credits?: number; scope?: string; code?: string; error?: string };
  if (!res.ok) throw Object.assign(new Error(body.error ?? `Clothsy /account answered ${res.status}`), { code: body.code ?? `HTTP_${res.status}`, status: res.status });
  return { credits: Number(body.credits ?? 0), scope: body.scope ?? null };
}

export function errorJson(e: unknown, fallbackStatus = 502) {
  if (e instanceof ClothsyError) {
    return Response.json({ error: e.message, code: e.code }, { status: e.status && e.status >= 400 ? e.status : fallbackStatus });
  }
  const err = e as { message?: string; code?: string; status?: number };
  return Response.json({ error: err?.message ?? "Unexpected error", code: err?.code ?? "UNKNOWN" }, { status: err?.status ?? fallbackStatus });
}

export const IDEMPOTENCY_RE = /^[A-Za-z0-9_-]{8,128}$/;
