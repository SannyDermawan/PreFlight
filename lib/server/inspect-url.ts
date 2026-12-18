import "server-only";
import https from "node:https";
import dns from "node:dns";
import type { LookupFunction } from "node:net";
import { API_RULES } from "@/lib/checks/thresholds";
import { checkUrlSyntax, isPrivateAddress, type FetchOutcome } from "@/lib/checks/url";

export interface InspectOptions {
  timeoutMs?: number;
  /** Most bytes to read. We need the whole file (up to 8 MB) for the quality checks; beyond that we only count. */
  maxBodyBytes?: number;
  /** Test hooks only. The API route never sets these. */
  testing?: { allowPrivate?: boolean; allowAnyPort?: boolean; ca?: string | Buffer };
}

export interface InspectResult {
  /** URL syntax check (HTTPS, port, host). */
  syntaxOk: boolean;
  syntaxCheck: ReturnType<typeof checkUrlSyntax>["check"];
  outcome: FetchOutcome | null;
  /** The body when it was read fully and is at most maxBodyBytes. */
  body: Buffer | null;
  /** First bytes of the body, for format sniffing. */
  head: Buffer | null;
}

/**
 * Fetches an image URL the way Clothsy describes it: HTTPS, default port, public address,
 * no redirects followed, HTTP 200, complete within 12 seconds. Guards against SSRF by resolving
 * DNS through a lookup that refuses private addresses, so the address checked is the one connected to.
 */
export async function inspectUrl(input: string, opts: InspectOptions = {}): Promise<InspectResult> {
  const timeoutMs = opts.timeoutMs ?? API_RULES.urlTimeoutMs;
  const maxBody = opts.maxBodyBytes ?? 8 * 1024 * 1024;
  const t = opts.testing ?? {};

  const syntax = checkUrlSyntax(input);
  let url = syntax.url;
  let syntaxOk = syntax.ok;
  let syntaxCheck = syntax.check;
  if (!syntax.ok && url && t.allowPrivate && t.allowAnyPort && url.protocol === "https:") {
    syntaxOk = true; // test server on 127.0.0.1 with a random port
    syntaxCheck = { ...syntax.check, status: "pass", clothsyCode: undefined, reason: "test mode", remedy: { kind: "none" } };
  }
  if (!syntaxOk || !url) return { syntaxOk: false, syntaxCheck, outcome: null, body: null, head: null };
  url = new URL(url.toString());

  let privateHit: string | undefined;
  const lookup: LookupFunction = (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return (callback as (e: Error | null, a: string, f: number) => void)(err, "", 0);
      const list = (addresses as unknown as dns.LookupAddress[]) ?? [];
      const bad = list.find((a) => isPrivateAddress(a.address));
      if (bad && !t.allowPrivate) {
        privateHit = bad.address;
        const e = Object.assign(new Error(`Refused private address ${bad.address}`), { code: "EPRIVATE" });
        return (callback as (e: Error | null, a: string, f: number) => void)(e, "", 0);
      }
      if ((options as dns.LookupOptions).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
      const first = list[0];
      (callback as (e: Error | null, a: string, f: number) => void)(null, first.address, first.family);
    });
  };

  const started = performance.now();
  return await new Promise<InspectResult>((resolve) => {
    let settled = false;
    const chunks: Buffer[] = [];
    let received = 0;
    let head: Buffer | null = null;
    const done = (outcome: FetchOutcome, body: Buffer | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ syntaxOk: true, syntaxCheck, outcome, body, head });
    };
    const elapsed = () => Math.round(performance.now() - started);

    const req = https.request(
      url!,
      {
        method: "GET",
        lookup,
        ca: t.ca,
        headers: { "user-agent": "Preflight/1.0 (catalog check)", accept: "image/*,*/*;q=0.5" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = res.headers["content-type"];
        const declaredLength = Number(res.headers["content-length"]) || undefined;
        if (status !== 200) {
          res.resume();
          return done({ status, location: res.headers.location, elapsedMs: elapsed(), timedOut: false, contentType }, null);
        }
        res.on("data", (c: Buffer) => {
          received += c.length;
          if (!head) head = Buffer.from(c.subarray(0, 64));
          else if (head.length < 64) head = Buffer.concat([head, c]).subarray(0, 64);
          if (received <= maxBody) chunks.push(c);
          else {
            // Too big to analyse, and already over Clothsy's 4 MB limit. Stop downloading.
            res.destroy();
            done({ status, elapsedMs: elapsed(), timedOut: false, contentType, byteLength: Math.max(received, declaredLength ?? 0) }, null);
          }
        });
        res.on("end", () => {
          done({ status, elapsedMs: elapsed(), timedOut: false, contentType, byteLength: received || declaredLength }, received <= maxBody ? Buffer.concat(chunks) : null);
        });
        res.on("error", (e) => done({ status: 0, elapsedMs: elapsed(), timedOut: false, networkError: e.message }, null));
      },
    );
    const timer = setTimeout(() => {
      req.destroy();
      done({ status: 0, elapsedMs: elapsed(), timedOut: true }, null);
    }, timeoutMs);
    req.on("error", (e: NodeJS.ErrnoException) => {
      if (privateHit) return done({ status: 0, elapsedMs: elapsed(), timedOut: false, privateAddress: privateHit }, null);
      done({ status: 0, elapsedMs: elapsed(), timedOut: false, networkError: e.code === "ENOTFOUND" ? "The host name doesn't resolve" : e.message }, null);
    });
    req.end();
  });
}
