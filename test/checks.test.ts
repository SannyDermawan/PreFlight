import { describe, expect, it } from "vitest";
import fs from "node:fs";
import sharp from "sharp";
import {
  checkPhoto, sniffFormat, checkFormat, checkSize, checkUrlSyntax, checkFetch, isPrivateAddress,
  checkTitle, suggestTitle, looksLikeSku, decide, API_RULES,
} from "@/lib/checks";
import { fixture, loadPhoto } from "./helpers";

const read = (n: string) => new Uint8Array(fs.readFileSync(fixture(n)));
const statusOf = (r: { checks: { id: string; status: string }[] }, id: string) => r.checks.find((c) => c.id === id)?.status;

describe("format sniffing", () => {
  it("reads magic bytes, not the file name", () => {
    expect(sniffFormat(read("clean.jpg"))).toBe("jpeg");
    expect(sniffFormat(read("clean.png"))).toBe("png");
    expect(sniffFormat(read("clean.webp"))).toBe("webp");
    expect(sniffFormat(new TextEncoder().encode("GIF89a......"))).toBe("gif");
    expect(sniffFormat(new TextEncoder().encode("<svg xmlns"))).toBe("svg");
    expect(sniffFormat(new Uint8Array([1, 2, 3]))).toBe("unknown");
  });
  it("maps WebP to UNSUPPORTED_IMAGE with an automatic JPEG fix", () => {
    const c = checkFormat(read("clean.webp"));
    expect(c.status).toBe("fail");
    expect(c.clothsyCode).toBe("UNSUPPORTED_IMAGE");
    expect(c.remedy).toEqual({ kind: "auto", action: "to-jpeg" });
  });
  it("a WebP renamed to .jpg is still WebP", () => {
    expect(checkFormat(read("clean.webp"), "image/jpeg").status).toBe("fail");
  });
});

describe("file size", () => {
  it("passes exactly 4 MB and fails one byte over with IMAGE_TOO_LARGE", () => {
    expect(checkSize(API_RULES.maxBytes).status).not.toBe("fail");
    const c = checkSize(API_RULES.maxBytes + 1);
    expect(c.status).toBe("fail");
    expect(c.clothsyCode).toBe("IMAGE_TOO_LARGE");
  });
  it("blocks a real 5 MB+ PNG", async () => {
    const w = 1400, h = 1200;
    const noise = Buffer.alloc(w * h * 3);
    for (let i = 0; i < noise.length; i++) noise[i] = (i * 2654435761) >>> 24;
    const png = await sharp(noise, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 0 }).toBuffer();
    expect(png.length).toBeGreaterThan(API_RULES.maxBytes);
    const r = checkPhoto(await loadPhoto(png));
    expect(r.verdict).toBe("BLOCKED");
    expect(r.checks[0].clothsyCode).toBe("IMAGE_TOO_LARGE");
  });
});

describe("whole-photo verdicts on our fixtures", () => {
  it("clean JPEG and PNG are READY", async () => {
    for (const f of ["clean.jpg", "clean.png"]) {
      const r = checkPhoto(await loadPhoto(fixture(f)));
      expect(r.verdict, f).toBe("READY");
      expect(r.score).toBe(100);
    }
  });
  it("WebP is BLOCKED and its score is capped", async () => {
    const r = checkPhoto(await loadPhoto(fixture("clean.webp")));
    expect(r.verdict).toBe("BLOCKED");
    expect(r.score).toBeLessThanOrEqual(25);
  });
  it.each([
    ["busy.jpg", "background"],
    ["cropped.jpg", "crop"],
    ["two-items.jpg", "items"],
    ["dark.jpg", "exposure"],
    ["blurry.jpg", "blur"],
    ["tiny.jpg", "resolution"],
  ])("%s is FIX because of %s, and only that", async (file, id) => {
    const r = checkPhoto(await loadPhoto(fixture(file)));
    expect(r.verdict).toBe("FIX");
    expect(statusOf(r, id)).toBe("fail");
    const otherFails = r.checks.filter((c) => c.status === "fail" && c.id !== id).map((c) => c.id);
    expect(otherFails).toEqual([]);
  });
  it("the cropped photo points at the cut edge", async () => {
    const r = checkPhoto(await loadPhoto(fixture("cropped.jpg")));
    const crop = r.checks.find((c) => c.id === "crop")!;
    expect(crop.point!.x).toBeGreaterThan(0.9);
  });
  it("a SKU-only title turns a clean photo into FIX", async () => {
    const r = checkPhoto(await loadPhoto(fixture("clean.jpg"), "SKU-88412-NV"));
    expect(r.verdict).toBe("FIX");
    expect(statusOf(r, "title")).toBe("fail");
  });
  it("without decoded pixels the quality checks are skipped, not passed", () => {
    const bytes = read("clean.jpg");
    const r = checkPhoto({ head: bytes.subarray(0, 64), byteLength: bytes.length, title: "Navy T-shirt" });
    expect(statusOf(r, "decode")).toBe("skip");
    expect(r.checks.some((c) => c.group === "B" && c.status === "pass")).toBe(false);
  });
});

describe("titles", () => {
  it.each([
    ["", "fail"], [null, "fail"], ["SKU-12345", "fail"], ["A".repeat(121), "fail"],
    ["Summer drop 2026", "warn"], ["Navy striped T-shirt", "pass"], ["Batik kebaya, indigo", "pass"],
  ])("%j → %s", (t, s) => expect(checkTitle(t as string | null).status).toBe(s));
  it("spots SKU-like titles", () => {
    expect(looksLikeSku("TS-0042-BLK")).toBe(true);
    expect(looksLikeSku("Black tee 42")).toBe(false);
  });
  it("suggests a title from colour and garment type", () => {
    expect(suggestTitle("SKU-88412", "Navy")).toMatch(/navy/i);
    expect(suggestTitle("linen shirt", "White")).toMatch(/shirt/i);
  });
});

describe("URL rules", () => {
  it.each([
    "http://example.com/a.jpg", "https://example.com:8443/a.jpg", "https://localhost/a.jpg",
    "https://10.0.0.5/a.jpg", "https://127.0.0.1/a.jpg", "https://[::1]/a.jpg", "https://169.254.169.254/latest",
    "https://0x7f000001/a.jpg", "https://user:pw@example.com/a.jpg", "https://printer.local/a.jpg", "not a url",
  ])("rejects %s with INVALID_IMAGE_URL", (u) => {
    const r = checkUrlSyntax(u);
    expect(r.ok).toBe(false);
    expect(r.check.clothsyCode).toBe("INVALID_IMAGE_URL");
  });
  it("accepts a plain public HTTPS URL, with or without :443", () => {
    expect(checkUrlSyntax("https://cdn.example.com/p/1.jpg").ok).toBe(true);
    expect(checkUrlSyntax("https://cdn.example.com:443/p/1.jpg").ok).toBe(true);
  });
  it.each([
    ["10.1.2.3", true], ["172.20.0.1", true], ["192.168.1.1", true], ["100.64.0.1", true], ["::ffff:127.0.0.1", true],
    ["fd00::1", true], ["fe80::1%eth0", true], ["2002:7f00:1::", true], ["8.8.8.8", false], ["2606:4700::1111", false],
  ])("isPrivateAddress(%s) = %s", (a, p) => expect(isPrivateAddress(a)).toBe(p));
  it("maps fetch outcomes to Clothsy codes", () => {
    expect(checkFetch({ status: 301, location: "https://x", elapsedMs: 80, timedOut: false }).clothsyCode).toBe("IMAGE_DOWNLOAD_FAILED");
    expect(checkFetch({ status: 404, elapsedMs: 80, timedOut: false }).clothsyCode).toBe("IMAGE_DOWNLOAD_FAILED");
    expect(checkFetch({ status: 0, elapsedMs: 12000, timedOut: true }).clothsyCode).toBe("IMAGE_DOWNLOAD_FAILED");
    expect(checkFetch({ status: 0, elapsedMs: 5, timedOut: false, privateAddress: "10.0.0.1" }).clothsyCode).toBe("INVALID_IMAGE_URL");
    expect(checkFetch({ status: 200, elapsedMs: 300, timedOut: false }).status).toBe("pass");
  });
});

describe("verdict", () => {
  it("is READY with no checks failing and sorts failures first", () => {
    expect(decide([]).verdict).toBe("READY");
    const r = decide([
      { id: "a", group: "B", label: "a", status: "pass", value: "", threshold: "", reason: "", remedy: { kind: "none" } },
      { id: "b", group: "B", label: "b", status: "warn", value: "", threshold: "", reason: "", remedy: { kind: "none" } },
    ]);
    expect(r.verdict).toBe("FIX");
    expect(r.checks[0].id).toBe("b");
  });
});

describe("exposure edge cases", () => {
  it("flags a washed-out garment", async () => {
    const washed = await sharp(fs.readFileSync(fixture("clean.jpg"))).linear(0.12, 228).jpeg().toBuffer();
    const r = checkPhoto(await loadPhoto(washed));
    expect(["warn", "fail"]).toContain(statusOf(r, "exposure"));
  });
  it("does not flag a pure white studio backdrop", async () => {
    // The clean shirt pasted on #FFFFFF: the backdrop is bright, the garment is not.
    const shirt = await sharp(fs.readFileSync(fixture("clean.jpg"))).resize(600, 800).toBuffer();
    const white = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#ffffff" } })
      .composite([{ input: shirt, left: 150, top: 200 }]).jpeg().toBuffer();
    const r = checkPhoto(await loadPhoto(white));
    expect(statusOf(r, "exposure")).toBe("pass");
  });
});
