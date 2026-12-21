import { afterEach, describe, expect, it } from "vitest";
import { liveConfig } from "@/lib/server/live";

const KEYS = ["CLOTHSY_API_KEY", "DEMO_PASSCODE", "LIVE_TRYON_CAP", "LIVE_CREDIT_FLOOR"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

describe("Live config", () => {
  it("is off without a Clothsy key", () => {
    delete process.env.CLOTHSY_API_KEY;
    expect(liveConfig().configured).toBe(false);
  });

  it("turns on with the key alone, no passcode needed", () => {
    process.env.CLOTHSY_API_KEY = "test-key";
    delete process.env.DEMO_PASSCODE;
    expect(liveConfig().configured).toBe(true);
  });

  it("keeps Live closed by default: cap 0, floor 30", () => {
    process.env.CLOTHSY_API_KEY = "test-key";
    delete process.env.LIVE_TRYON_CAP;
    delete process.env.LIVE_CREDIT_FLOOR;
    expect(liveConfig()).toMatchObject({ cap: 0, floor: 30 });
  });

  it("reads the cap and the credit floor", () => {
    process.env.CLOTHSY_API_KEY = "test-key";
    process.env.LIVE_TRYON_CAP = "3";
    process.env.LIVE_CREDIT_FLOOR = "40";
    expect(liveConfig()).toMatchObject({ cap: 3, floor: 40 });
  });

  it("ignores a negative or non-numeric cap", () => {
    process.env.CLOTHSY_API_KEY = "test-key";
    process.env.LIVE_TRYON_CAP = "-2";
    process.env.LIVE_CREDIT_FLOOR = "lots";
    expect(liveConfig()).toMatchObject({ cap: 0, floor: 30 });
  });
});
