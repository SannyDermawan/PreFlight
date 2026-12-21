import { describe, expect, it } from "vitest";
import path from "node:path";
import { castGains, correctExposure } from "@/lib/client/autofix";
import { emulateFix } from "@/lib/node/photo";

const demo = (f: string) => path.join(__dirname, "..", "public", "demo", "catalog", f);

describe("auto-fix plan", () => {
  it("never promises to fix what needs a reshoot", async () => {
    const { plan } = await emulateFix(demo("09-floral-dress-blurred.jpg"), "Red floral midi dress");
    expect(plan.reshoot.map((r) => r.check)).toContain("Sharpness");
    expect(plan.actions).not.toContain("exposure");
  });

  it("always ends in a JPEG export", async () => {
    const { plan } = await emulateFix(demo("01-breton-striped-top.jpg"), "Navy breton striped long-sleeve top");
    expect(plan.actions.slice(-2)).toEqual(["to-jpeg", "compress"]);
  });

  it("turns WebP into a JPEG that passes the format rule", async () => {
    const { report, after } = await emulateFix(demo("03-denim-trucker-jacket.webp"), "Rinse denim trucker jacket");
    expect(report.verdict).toBe("BLOCKED");
    expect(after.checks.find((c) => c.id === "format")?.status).toBe("pass");
    expect(after.verdict).not.toBe("BLOCKED");
  });

  it("brings an oversized PNG under 4 MB", async () => {
    const { report, after, out } = await emulateFix(demo("04-belted-trench-coat.png"), "Belted cotton trench coat");
    expect(report.checks.find((c) => c.id === "size")?.status).toBe("fail");
    expect(out.length).toBeLessThan(4 * 1024 * 1024);
    expect(after.checks.find((c) => c.id === "size")?.status).toBe("pass");
  });

  it("brightens the underexposed sweater", async () => {
    const { report, plan, after } = await emulateFix(demo("07-knit-sweater-dim.jpg"), "Grey crew-neck knit sweater");
    expect(report.checks.find((c) => c.id === "exposure")?.status).toBe("fail");
    expect(plan.actions).toContain("exposure");
    expect(after.checks.find((c) => c.id === "exposure")?.status).toBe("pass");
    // Brightening reveals what the dark hid: the sweater lies on a creased sheet. That is honest, and needs a reshoot.
    expect(after.verdict).not.toBe("BLOCKED");
  });

  it("suggests a real title for a SKU", async () => {
    const { plan, after } = await emulateFix(demo("11-burgundy-wrap-blouse.jpg"), "SKU-88412-BRG");
    expect(plan.title).toBeTruthy();
    expect(plan.title).not.toMatch(/SKU/);
    expect(after.checks.find((c) => c.id === "title")?.status).not.toBe("fail");
  });
});

describe("correctExposure", () => {
  it("does nothing on a well exposed photo", () => {
    const d = new Uint8ClampedArray([10, 20, 30, 255]);
    expect(correctExposure(d, { p99: 240, garmentP05: 40 })).toBeNull();
    expect([...d]).toEqual([10, 20, 30, 255]);
  });
  it("darkens a washed-out photo without touching alpha", () => {
    const d = new Uint8ClampedArray([230, 230, 230, 128]);
    correctExposure(d, { p99: 255, garmentP05: 225 });
    expect(d[0]).toBeLessThan(230);
    expect(d[3]).toBe(128);
  });

  const hueSat = (r: number, g: number, b: number) => {
    const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
    let h = 0;
    if (c) h = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    return { hue: (h * 60 + 360) % 360, sat: max ? c / max : 0 };
  };
  /** A dark photo: a neutral grey backdrop with a coloured garment patch in the middle. */
  const darkPhoto = (garment: [number, number, number], backdrop: [number, number, number]) => {
    const d = new Uint8ClampedArray(100 * 4);
    for (let p = 0; p < 100; p++) d.set([...(p >= 40 && p < 60 ? garment : backdrop), 255], p * 4);
    return d;
  };

  it("brightens a dark photo and keeps each colour's hue and saturation", () => {
    const d = darkPhoto([40, 20, 10], [30, 30, 30]);
    const before = hueSat(40, 20, 10);
    correctExposure(d, { p99: 50, garmentP05: 10 });
    const at = 50 * 4;
    expect(d[at]).toBeGreaterThan(100);
    const after = hueSat(d[at], d[at + 1], d[at + 2]);
    expect(Math.abs(after.hue - before.hue)).toBeLessThan(3);
    expect(Math.abs(after.sat - before.sat)).toBeLessThan(0.05);
    expect(d[at + 3]).toBe(255);
  });

  it("never clips one channel on its own, so a bright red stays red", () => {
    const d = darkPhoto([90, 12, 12], [40, 40, 40]);
    correctExposure(d, { p99: 90, garmentP05: 10 });
    const at = 50 * 4;
    expect(hueSat(d[at], d[at + 1], d[at + 2]).hue).toBeLessThan(3);
  });

  it("reduces a warm lamp cast on a grey garment instead of making it obvious", () => {
    // The sweater case: grey garment and backdrop, both tinted yellow-green by the light.
    const d = darkPhoto([38, 38, 33], [50, 45, 37]);
    const before = hueSat(38, 38, 33).sat;
    expect(correctExposure(d, { p99: 57, garmentP05: 23 })).toMatch(/colour cast reduced/);
    const at = 50 * 4;
    expect(hueSat(d[at], d[at + 1], d[at + 2]).sat).toBeLessThan(before);
  });

  it("caps the cast correction at ±10% per channel", () => {
    const g = castGains(darkPhoto([60, 10, 10], [60, 10, 10]));
    for (const x of g) { expect(x).toBeGreaterThanOrEqual(0.9); expect(x).toBeLessThanOrEqual(1.1); }
  });
});
