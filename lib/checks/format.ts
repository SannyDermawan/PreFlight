import { API_RULES, formatBytes } from "./thresholds";
import type { CheckResult } from "./types";

export type SniffedFormat = "jpeg" | "png" | "webp" | "gif" | "avif" | "heic" | "bmp" | "tiff" | "svg" | "unknown";

const startsWith = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);
const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len));

/** Reads the real format from the first bytes of a file, ignoring its name and declared type. */
export function sniffFormat(bytes: Uint8Array): SniffedFormat {
  if (bytes.length < 4) return "unknown";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  if (ascii(bytes, 0, 4) === "GIF8") return "gif";
  if (startsWith(bytes, [0x42, 0x4d])) return "bmp";
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) return "tiff";
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (brand.startsWith("avi")) return "avif";
    if (["heic", "heix", "hevc", "mif1", "msf1", "heim", "heis"].includes(brand)) return "heic";
  }
  const head = ascii(bytes, 0, Math.min(bytes.length, 256)).trimStart().toLowerCase();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "svg";
  return "unknown";
}

export function checkFormat(bytes: Uint8Array, declaredType?: string): CheckResult {
  const fmt = sniffFormat(bytes);
  const ok = (API_RULES.formats as readonly string[]).includes(fmt);
  const mismatch = declaredType && ok && !declaredType.toLowerCase().includes(fmt === "jpeg" ? "jp" : fmt);
  return {
    id: "format",
    group: "A",
    label: "Format",
    status: ok ? "pass" : "fail",
    value: fmt.toUpperCase(),
    threshold: "JPEG or PNG",
    reason: ok
      ? mismatch
        ? `File bytes are ${fmt.toUpperCase()} (declared "${declaredType}"). Clothsy reads the bytes, so this is accepted.`
        : `Real ${fmt.toUpperCase()} file, read from its first bytes.`
      : fmt === "unknown"
        ? "Not a recognisable image. Clothsy will return UNSUPPORTED_IMAGE."
        : `${fmt.toUpperCase()} → Clothsy will return UNSUPPORTED_IMAGE.`,
    clothsyCode: ok ? undefined : "UNSUPPORTED_IMAGE",
    remedy: ok ? { kind: "none" } : fmt === "unknown" || fmt === "svg" ? { kind: "reshoot", instruction: "Export the product photo as a JPEG." } : { kind: "auto", action: "to-jpeg" },
  };
}

export function checkSize(byteLength: number): CheckResult {
  const ok = byteLength <= API_RULES.maxBytes;
  return {
    id: "size",
    group: "A",
    label: "File size",
    status: ok ? "pass" : "fail",
    value: formatBytes(byteLength),
    threshold: `≤ ${formatBytes(API_RULES.maxBytes)}`,
    reason: ok ? "Within the 4 MB limit." : `${formatBytes(byteLength)} is over 4 MB → Clothsy will return IMAGE_TOO_LARGE.`,
    clothsyCode: ok ? undefined : "IMAGE_TOO_LARGE",
    raw: byteLength,
    remedy: ok ? { kind: "none" } : { kind: "auto", action: "compress" },
  };
}
