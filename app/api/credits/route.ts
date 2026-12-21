import { account, errorJson, liveConfig, liveStarts } from "@/lib/server/live";
import { allow, clientIp } from "@/lib/server/rate-limit";
import { connection } from "next/server";

/**
 * Whether Live can run right now, and the Clothsy credit balance behind it. Live is open to any
 * visitor, so this says when it is paused: the credit floor is reached or this instance hit its cap.
 */
export async function GET(req: Request) {
  // Read the env at request time, never at build time, so turning Live on only needs a redeploy.
  await connection();
  const cfg = liveConfig();
  if (!cfg.configured) return Response.json({ configured: false, available: false }, { status: 200 });
  if (!allow(`credits:${clientIp(req)}`, 20, 60_000)) return Response.json({ error: "Too many requests" }, { status: 429 });
  try {
    const a = await account();
    const used = liveStarts();
    const reason = a.credits <= cfg.floor ? "CREDIT_FLOOR" : used >= cfg.cap ? "CAP_REACHED" : null;
    return Response.json(
      { configured: true, available: reason === null, reason, credits: a.credits, floor: cfg.floor, cap: cfg.cap, used },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return errorJson(e);
  }
}
