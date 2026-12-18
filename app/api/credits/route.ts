import { account, errorJson, liveConfig, liveStarts, passcodeOk } from "@/lib/server/live";
import { allow, clientIp } from "@/lib/server/rate-limit";
import { connection } from "next/server";

/** Remaining Clothsy credits and Live headroom. Needs the demo passcode. */
export async function GET(req: Request) {
  // Read the env at request time, never at build time, so turning Live on only needs a redeploy.
  await connection();
  const cfg = liveConfig();
  if (!cfg.configured) return Response.json({ configured: false }, { status: 200 });
  if (!allow(`credits:${clientIp(req)}`, 20, 60_000)) return Response.json({ error: "Too many requests" }, { status: 429 });
  if (!passcodeOk(req.headers.get("x-demo-passcode"))) return Response.json({ error: "Passcode required", code: "PASSCODE" }, { status: 401 });
  try {
    const a = await account();
    return Response.json(
      { configured: true, credits: a.credits, scope: a.scope, floor: cfg.floor, cap: cfg.cap, used: liveStarts() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return errorJson(e);
  }
}
