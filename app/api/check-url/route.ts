import { inspectUrl } from "@/lib/server/inspect-url";
import { allow, clientIp } from "@/lib/server/rate-limit";
import { checkFetch, sniffFormat, type CheckResult } from "@/lib/checks";

export const maxDuration = 20;

/** Largest body we send back to the browser for the quality checks. */
const MAX_RETURN_BYTES = 8 * 1024 * 1024;

export interface CheckUrlResponse {
  url: string;
  /** URL and download checks (group A). Format, size and quality run in the browser on `image`. */
  checks: CheckResult[];
  byteLength: number | null;
  contentType: string | null;
  elapsedMs: number | null;
  /** The downloaded file as base64, when it was 200 and at most 8 MB. */
  image: { base64: string; mime: string } | null;
}

export async function POST(req: Request) {
  if (!allow(`check-url:${clientIp(req)}`, 20, 60_000)) {
    return Response.json({ error: "Too many checks from this browser. Wait a minute and try again." }, { status: 429 });
  }
  let url: unknown;
  try {
    ({ url } = await req.json());
  } catch {
    return Response.json({ error: "Send JSON like {\"url\": \"https://…\"}." }, { status: 400 });
  }
  if (typeof url !== "string" || url.length === 0 || url.length > 2048) {
    return Response.json({ error: "Paste one image URL, up to 2048 characters." }, { status: 400 });
  }

  const r = await inspectUrl(url);
  const checks: CheckResult[] = [r.syntaxCheck];
  if (r.outcome) checks.push(checkFetch(r.outcome));

  let image: CheckUrlResponse["image"] = null;
  if (r.body && r.body.length <= MAX_RETURN_BYTES && r.outcome?.status === 200) {
    const fmt = sniffFormat(new Uint8Array(r.body.subarray(0, 64)));
    const mime = fmt === "unknown" ? "application/octet-stream" : fmt === "svg" ? "image/svg+xml" : `image/${fmt}`;
    image = { base64: r.body.toString("base64"), mime };
  }

  const body: CheckUrlResponse = {
    url,
    checks,
    byteLength: r.outcome?.byteLength ?? null,
    contentType: r.outcome?.contentType ?? null,
    elapsedMs: r.outcome?.elapsedMs ?? null,
    image,
  };
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
