import { API_RULES, formatBytes } from "./thresholds";
import type { CheckResult } from "./types";

/** True for loopback, private, link-local, CGNAT, multicast, reserved and unspecified addresses. */
export function isPrivateAddress(address: string): boolean {
  let a = address.trim().toLowerCase();
  if (a.startsWith("[") && a.endsWith("]")) a = a.slice(1, -1);
  const zone = a.indexOf("%");
  if (zone >= 0) a = a.slice(0, zone);

  const v6 = a.includes(":") ? expandIPv6(a) : null;
  if (v6) {
    // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d) addresses carry an IPv4 inside.
    const zero80 = v6.slice(0, 5).every((g) => g === 0);
    if (zero80 && (v6[5] === 0xffff || v6[5] === 0) && !(v6[5] === 0 && v6[6] === 0)) {
      return isPrivateAddress(`${v6[6] >> 8}.${v6[6] & 255}.${v6[7] >> 8}.${v6[7] & 255}`);
    }
    if (v6.every((g) => g === 0)) return true; // ::
    if (v6.slice(0, 7).every((g) => g === 0) && v6[7] === 1) return true; // ::1
    if (zero80 && v6[5] === 0 && v6[6] === 0) return true; // ::/96 remainder
    const first = v6[0];
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
    if ((first & 0xff00) === 0xff00) return true; // multicast
    if (first === 0x2001 && v6[1] === 0x0db8) return true; // documentation
    if (first === 0x0064 && v6[1] === 0xff9b) return true; // NAT64 can reach IPv4 private space
    if (first === 0x2002) return isPrivateAddress(`${v6[1] >> 8}.${v6[1] & 255}.${v6[2] >> 8}.${v6[2] & 255}`); // 6to4
    return false;
  }
  if (a.includes(":")) return true; // unparseable IPv6-looking host: refuse

  const v4 = parseIPv4(a);
  if (v4) {
    const [x, y] = v4;
    return (
      x === 0 || x === 10 || x === 127 ||
      (x === 100 && y >= 64 && y <= 127) ||
      (x === 169 && y === 254) ||
      (x === 172 && y >= 16 && y <= 31) ||
      (x === 192 && y === 168) ||
      (x === 192 && y === 0 && v4[2] === 0) ||
      (x === 192 && y === 0 && v4[2] === 2) ||
      (x === 198 && (y === 18 || y === 19)) ||
      (x === 198 && y === 51 && v4[2] === 100) ||
      (x === 203 && y === 0 && v4[2] === 113) ||
      x >= 224
    );
  }
  return false;
}

/** Expands an IPv6 literal (with optional trailing dotted IPv4) to eight 16-bit groups. */
export function expandIPv6(s: string): number[] | null {
  let str = s;
  const dotted = str.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const v4 = parseIPv4(dotted[2]);
    if (!v4) return null;
    str = `${dotted[1]}${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  }
  if (!/^[0-9a-f:]+$/.test(str)) return null;
  const halves = str.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  if (halves.length === 1 && head.length !== 8) return null;
  const fill = 8 - head.length - tail.length;
  if (fill < 0 || (halves.length === 2 && fill < 1)) return null;
  const groups = [...head, ...Array(halves.length === 2 ? fill : 0).fill("0"), ...tail];
  if (groups.length !== 8 || groups.some((g) => g.length === 0 || g.length > 4)) return null;
  return groups.map((g) => parseInt(g, 16));
}

/** Parses dotted, and also the shorthand forms some resolvers accept (e.g. 127.1, 2130706433, 0x7f.1). */
export function parseIPv4(s: string): [number, number, number, number] | null {
  if (!/^[0-9a-fx.]+$/i.test(s) || s.includes("..") || s.endsWith(".")) return null;
  const parts = s.split(".");
  if (parts.length > 4) return null;
  const nums = parts.map((p) => (/^0x[0-9a-f]+$/i.test(p) ? parseInt(p, 16) : /^0[0-7]+$/.test(p) ? parseInt(p, 8) : /^\d+$/.test(p) ? parseInt(p, 10) : NaN));
  if (nums.some((n) => Number.isNaN(n) || n < 0)) return null;
  let value: number;
  if (nums.length === 1) value = nums[0];
  else if (nums.length === 2) value = nums[0] * 2 ** 24 + nums[1];
  else if (nums.length === 3) value = nums[0] * 2 ** 24 + nums[1] * 2 ** 16 + nums[2];
  else value = nums[0] * 2 ** 24 + nums[1] * 2 ** 16 + nums[2] * 2 ** 8 + nums[3];
  if (value > 0xffffffff) return null;
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
}

const BLOCKED_HOSTS = [/^localhost$/i, /\.localhost$/i, /\.local$/i, /\.internal$/i, /^metadata\.google\.internal$/i];

export interface UrlSyntaxResult {
  ok: boolean;
  url?: URL;
  check: CheckResult;
}

/** The rules Clothsy states for image URLs that can be judged without fetching. */
export function checkUrlSyntax(input: string): UrlSyntaxResult {
  const base = { id: "url", group: "A" as const, label: "Image URL", threshold: "Public HTTPS, default port" };
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, check: { ...base, status: "fail", value: "not a URL", reason: "This is not a valid URL → Clothsy will return INVALID_IMAGE_URL.", clothsyCode: "INVALID_IMAGE_URL", remedy: { kind: "reshoot", instruction: "Paste the direct link to the image file." } } };
  }
  const fail = (value: string, reason: string): UrlSyntaxResult => ({
    ok: false,
    url,
    check: { ...base, status: "fail", value, reason: `${reason} → Clothsy will return INVALID_IMAGE_URL.`, clothsyCode: "INVALID_IMAGE_URL", remedy: { kind: "reshoot", instruction: "Host the image on a public HTTPS URL, or upload the file instead." } },
  });
  if (url.protocol !== "https:") return fail(url.protocol.replace(":", "").toUpperCase(), "The URL is not HTTPS");
  if (url.port !== "" && url.port !== "443") return fail(`port ${url.port}`, `Port ${url.port} is not the default HTTPS port`);
  if (url.username || url.password) return fail("credentials in URL", "The URL carries a user name or password");
  const host = url.hostname.replace(/\.+$/, "").toLowerCase();
  if (BLOCKED_HOSTS.some((r) => r.test(host)) || isPrivateAddress(host)) return fail(host, "The URL points to a private or local address");
  return { ok: true, url, check: { ...base, status: "pass", value: host, reason: "HTTPS on the default port, public host.", remedy: { kind: "none" } } };
}

/** What the server saw when it fetched the URL the way Clothsy does. */
export interface FetchOutcome {
  /** HTTP status, or 0 when no response arrived. */
  status: number;
  /** Redirect target when the server answered 3xx. */
  location?: string;
  elapsedMs: number;
  timedOut: boolean;
  /** Set when DNS pointed to a private address. */
  privateAddress?: string;
  networkError?: string;
  contentType?: string;
  /** Total bytes when known (content-length or counted). */
  byteLength?: number;
}

export function checkFetch(o: FetchOutcome): CheckResult {
  const base = { id: "fetch", group: "A" as const, label: "Download", threshold: `HTTP 200, no redirect, < ${API_RULES.urlTimeoutMs / 1000} s` };
  const reshoot = { kind: "reshoot" as const, instruction: "Use the direct image URL from your CDN, or upload the file." };
  if (o.privateAddress) return { ...base, status: "fail", value: `resolves to ${o.privateAddress}`, reason: "The host resolves to a private address → Clothsy will return INVALID_IMAGE_URL.", clothsyCode: "INVALID_IMAGE_URL", remedy: reshoot };
  if (o.timedOut) return { ...base, status: "fail", value: `> ${(API_RULES.urlTimeoutMs / 1000).toFixed(0)} s`, raw: o.elapsedMs, reason: "No complete answer within 12 s → Clothsy will return IMAGE_DOWNLOAD_FAILED.", clothsyCode: "IMAGE_DOWNLOAD_FAILED", remedy: reshoot };
  if (o.networkError) return { ...base, status: "fail", value: "no response", reason: `${o.networkError} → Clothsy will return IMAGE_DOWNLOAD_FAILED.`, clothsyCode: "IMAGE_DOWNLOAD_FAILED", remedy: reshoot };
  if (o.status >= 300 && o.status < 400) return { ...base, status: "fail", value: `HTTP ${o.status} redirect`, reason: `The URL redirects${o.location ? ` to ${truncate(o.location, 60)}` : ""}. Clothsy does not follow redirects → IMAGE_DOWNLOAD_FAILED.`, clothsyCode: "IMAGE_DOWNLOAD_FAILED", remedy: reshoot };
  if (o.status !== 200) return { ...base, status: "fail", value: `HTTP ${o.status}`, reason: `The server answered HTTP ${o.status}, not 200 → Clothsy will return IMAGE_DOWNLOAD_FAILED.`, clothsyCode: "IMAGE_DOWNLOAD_FAILED", remedy: reshoot };
  const secs = (o.elapsedMs / 1000).toFixed(2);
  const slow = o.elapsedMs > API_RULES.urlTimeoutMs * 0.5;
  return {
    ...base,
    status: slow ? "warn" : "pass",
    value: `HTTP 200 in ${secs} s`,
    raw: o.elapsedMs,
    reason: slow ? `Answered in ${secs} s, over half of Clothsy's 12 s limit. A slower moment could fail.` : `Direct HTTP 200 in ${secs} s${o.byteLength ? `, ${formatBytes(o.byteLength)}` : ""}.`,
    remedy: { kind: "none" },
  };
}

const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
