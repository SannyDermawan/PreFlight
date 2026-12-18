import { afterAll, beforeAll, describe, expect, it } from "vitest";
import https from "node:https";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import { inspectUrl } from "@/lib/server/inspect-url";
import { checkFetch } from "@/lib/checks";
import { fixture } from "./helpers";

// A throwaway self-signed certificate made at test time, never committed.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pf-tls-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=127.0.0.1",
  "-addext", "subjectAltName=IP:127.0.0.1", "-keyout", path.join(dir, "k.pem"), "-out", path.join(dir, "c.pem")], { stdio: "ignore" });
const key = fs.readFileSync(path.join(dir, "k.pem"));
const cert = fs.readFileSync(path.join(dir, "c.pem"));

const jpg = fs.readFileSync(fixture("clean.jpg"));
const webp = fs.readFileSync(fixture("clean.webp"));
let server: https.Server;
let base = "";

beforeAll(async () => {
  server = https.createServer({ key, cert }, (req, res) => {
    switch (req.url) {
      case "/ok.jpg": res.writeHead(200, { "content-type": "image/jpeg" }); return res.end(jpg);
      case "/ok.webp": res.writeHead(200, { "content-type": "image/webp" }); return res.end(webp);
      case "/moved.jpg": res.writeHead(302, { location: "/ok.jpg" }); return res.end();
      case "/slow.jpg": setTimeout(() => { res.writeHead(200); res.end(jpg); }, 1500); return;
      case "/huge.jpg": {
        res.writeHead(200, { "content-type": "image/jpeg" });
        const chunk = Buffer.alloc(256 * 1024, 1);
        let n = 0;
        const push = () => { while (n++ < 40) if (!res.write(chunk)) return res.once("drain", push); res.end(); };
        return push();
      }
      default: res.writeHead(404); return res.end("nope");
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `https://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const testing = () => ({ allowPrivate: true, allowAnyPort: true, ca: cert });

describe("inspectUrl", () => {
  it("downloads a 200 JPEG and keeps the bytes", async () => {
    const r = await inspectUrl(`${base}/ok.jpg`, { testing: testing() });
    expect(r.outcome?.status).toBe(200);
    expect(r.body?.length).toBe(jpg.length);
    expect(r.head?.[0]).toBe(0xff);
    expect(checkFetch(r.outcome!).status).toBe("pass");
  });
  it("does not follow a redirect and reports IMAGE_DOWNLOAD_FAILED", async () => {
    const r = await inspectUrl(`${base}/moved.jpg`, { testing: testing() });
    expect(r.outcome?.status).toBe(302);
    expect(r.outcome?.location).toBe("/ok.jpg");
    expect(r.body).toBeNull();
    expect(checkFetch(r.outcome!).clothsyCode).toBe("IMAGE_DOWNLOAD_FAILED");
  });
  it("reports a 404", async () => {
    const r = await inspectUrl(`${base}/missing.jpg`, { testing: testing() });
    expect(checkFetch(r.outcome!).clothsyCode).toBe("IMAGE_DOWNLOAD_FAILED");
  });
  it("gives up after the time limit", async () => {
    const r = await inspectUrl(`${base}/slow.jpg`, { timeoutMs: 300, testing: testing() });
    expect(r.outcome?.timedOut).toBe(true);
    expect(checkFetch(r.outcome!).clothsyCode).toBe("IMAGE_DOWNLOAD_FAILED");
  });
  it("returns WebP bytes so the format check can block them", async () => {
    const r = await inspectUrl(`${base}/ok.webp`, { testing: testing() });
    expect(r.head?.subarray(8, 12).toString()).toBe("WEBP");
  });
  it("stops downloading past the body limit and reports the size seen", async () => {
    const r = await inspectUrl(`${base}/huge.jpg`, { maxBodyBytes: 1024 * 1024, testing: testing() });
    expect(r.body).toBeNull();
    expect(r.outcome!.byteLength!).toBeGreaterThan(1024 * 1024);
  });
  it("refuses the same server without the test switches (private address, odd port)", async () => {
    const r = await inspectUrl(`${base}/ok.jpg`);
    expect(r.syntaxOk).toBe(false);
    expect(r.syntaxCheck.clothsyCode).toBe("INVALID_IMAGE_URL");
    expect(r.outcome).toBeNull();
  });
  it("refuses localhost written with a trailing dot", async () => {
    // A trailing dot ("localhost.") must not slip past the host check.
    const r = await inspectUrl("https://localhost./a.jpg");
    expect(r.syntaxOk).toBe(false);
  });
});
