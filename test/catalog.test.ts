import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkPhoto } from "@/lib/checks";
import { loadPhoto } from "./helpers";

const root = path.join(__dirname, "..", "public");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "demo", "catalog.json"), "utf8")) as {
  items: { id: string; src: string; title: string; expect: string; defect: string | null }[];
};

// Guards the demo: each AI-generated catalog photo must earn the verdict its card is meant to show,
// and the defect it was made to show must be flagged (as a fail, or a warn for warn-only checks).
describe("demo catalog", () => {
  it.each(catalog.items.map((i) => [i.id, i] as const))("item %s gets its intended verdict", async (_, item) => {
    const r = checkPhoto(await loadPhoto(path.join(root, item.src), item.title));
    expect(r.verdict).toBe(item.expect);
    const fails = r.checks.filter((c) => c.status === "fail").map((c) => c.id);
    const flagged = r.checks.filter((c) => c.status === "fail" || c.status === "warn").map((c) => c.id);
    if (item.defect) expect(flagged).toContain(item.defect);
    else expect(fails).toEqual([]);
  });
});
