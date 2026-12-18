import { API_RULES, sniffFormat } from "@/lib/checks";
import { account, client, countStart, errorJson, IDEMPOTENCY_RE, liveConfig, liveStarts, passcodeOk } from "@/lib/server/live";
import { allow, clientIp } from "@/lib/server/rate-limit";

export const maxDuration = 60;

/**
 * Starts one Live try-on: the garment photo the user checked (multipart field `garment`) on the
 * demo person photo. Returns the Clothsy try-on id; the browser polls /api/tryon/[id].
 */
export async function POST(req: Request) {
  const cfg = liveConfig();
  if (!cfg.configured) {
    return Response.json({ error: "Live try-on isn't set up on this deployment. Replay still works.", code: "NOT_CONFIGURED" }, { status: 503 });
  }
  if (!allow(`tryon:${clientIp(req)}`, 3, 10 * 60_000)) {
    return Response.json({ error: "Three Live try-ons per 10 minutes per visitor. Replay is unlimited.", code: "RATE_LIMITED" }, { status: 429 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Send multipart form data." }, { status: 400 });
  }
  if (!passcodeOk(String(form.get("passcode") ?? ""))) {
    return Response.json({ error: "Wrong or missing passcode.", code: "PASSCODE" }, { status: 401 });
  }
  if (form.get("consent") !== "true") {
    return Response.json({ error: "Tick the consent box first.", code: "CONSENT_REQUIRED" }, { status: 403 });
  }
  const key = String(form.get("idempotencyKey") ?? "");
  if (!IDEMPOTENCY_RE.test(key)) {
    return Response.json({ error: "Missing idempotency key.", code: "MISSING_IDEMPOTENCY_KEY" }, { status: 400 });
  }
  const garment = form.get("garment");
  if (!(garment instanceof Blob)) return Response.json({ error: "Attach the garment photo." }, { status: 400 });
  if (garment.size > API_RULES.maxBytes) return Response.json({ error: "Over 4 MB. Run Auto-fix first.", code: "IMAGE_TOO_LARGE" }, { status: 413 });
  const bytes = new Uint8Array(await garment.arrayBuffer());
  const fmt = sniffFormat(bytes.subarray(0, 64));
  if (fmt !== "jpeg" && fmt !== "png") return Response.json({ error: `${fmt.toUpperCase()} isn't accepted. Run Auto-fix first.`, code: "UNSUPPORTED_IMAGE" }, { status: 400 });
  const title = String(form.get("title") ?? "").slice(0, API_RULES.titleMaxChars) || undefined;

  if (liveStarts() >= cfg.cap) {
    return Response.json({ error: "The Live try-on budget for this demo is used up. Replay still works.", code: "CAP_REACHED" }, { status: 429 });
  }
  try {
    const a = await account();
    if (a.credits <= cfg.floor) {
      return Response.json({ error: "Live try-on is paused to keep credits in reserve. Replay still works.", code: "CREDIT_FLOOR" }, { status: 429 });
    }
    const c = client();
    const personUrl = new URL("/demo/person.jpg", req.url);
    const person = personUrl.protocol === "https:" && !/^(localhost|127\.|\[::1\])/.test(personUrl.hostname)
      ? { url: personUrl.toString() }
      : { imageId: (await c.images.upload(await personBytes(req), { contentType: "image/jpeg", filename: "person.jpg" })).id };
    const up = await c.images.upload(bytes, { contentType: fmt === "png" ? "image/png" : "image/jpeg", filename: `garment.${fmt === "png" ? "png" : "jpg"}` });
    countStart();
    const created = await c.tryons.create({ person, garment: { imageId: up.id }, title, consent: true, idempotencyKey: key });
    return Response.json({ id: created.id, status: created.status, startedAt: Date.now() }, { status: 202 });
  } catch (e) {
    return errorJson(e);
  }
}

async function personBytes(req: Request): Promise<Uint8Array> {
  const res = await fetch(new URL("/demo/person.jpg", req.url));
  return new Uint8Array(await res.arrayBuffer());
}
