import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { QUALITY } from "@/lib/checks";
import type { PhotoInput } from "@/lib/checks";

export const fixture = (name: string) => path.join(__dirname, "fixtures", name);

/** Decodes a file the same way the browser does: scale the long side to 512 px, RGBA. */
export async function loadPhoto(file: string | Buffer, title: string | null = "Navy striped T-shirt"): Promise<PhotoInput> {
  const bytes = typeof file === "string" ? fs.readFileSync(file) : file;
  const meta = await sharp(bytes).metadata();
  const { data, info } = await sharp(bytes)
    .resize({ width: QUALITY.analysisMaxSide, height: QUALITY.analysisMaxSide, fit: "inside" })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return {
    head: new Uint8Array(bytes.subarray(0, 64)),
    byteLength: bytes.length,
    pixels: { width: info.width, height: info.height, data: new Uint8ClampedArray(data) },
    original: { width: meta.width!, height: meta.height! },
    title,
  };
}
