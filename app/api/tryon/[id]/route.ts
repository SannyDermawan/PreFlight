import { client, errorJson, liveConfig, passcodeOk } from "@/lib/server/live";
import { allow, clientIp } from "@/lib/server/rate-limit";

/** One poll of a Live try-on. The browser calls this every 2.5 s and stops after 3 minutes. */
export async function GET(req: Request, ctx: RouteContext<"/api/tryon/[id]">) {
  const { id } = await ctx.params;
  if (!liveConfig().configured) return Response.json({ error: "Not configured", code: "NOT_CONFIGURED" }, { status: 503 });
  if (!passcodeOk(req.headers.get("x-demo-passcode"))) return Response.json({ error: "Passcode required", code: "PASSCODE" }, { status: 401 });
  // Clothsy allows 60 polls a minute per key; keep each visitor well under that.
  if (!allow(`poll:${clientIp(req)}`, 30, 60_000)) return Response.json({ error: "Polling too fast", code: "RATE_LIMITED" }, { status: 429 });
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(id)) return Response.json({ error: "Bad id" }, { status: 400 });
  try {
    const t = await client().tryons.retrieve(id);
    return Response.json({ id: t.id, status: t.status, resultUrl: t.resultUrl, message: t.message ?? null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return errorJson(e);
  }
}
