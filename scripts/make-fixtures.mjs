// Generates the small test images in test/fixtures. Every image is drawn here from shapes and noise;
// none comes from the internet. Run: node scripts/make-fixtures.mjs
import sharp from "sharp";
import fs from "node:fs";

const OUT = new URL("../test/fixtures/", import.meta.url);
fs.mkdirSync(OUT, { recursive: true });

// A simple T-shirt silhouette (our own drawing), striped so it has real texture.
const shirt = (dx = 0, dy = 0, scale = 1, color = "#1f2a52") => `
  <g transform="translate(${dx} ${dy}) scale(${scale})">
    <defs><pattern id="s${dx}${dy}" width="14" height="14" patternUnits="userSpaceOnUse">
      <rect width="14" height="14" fill="${color}"/><rect width="14" height="3" fill="#e8e8e8" opacity="0.55"/>
    </pattern></defs>
    <path d="M300 160 L380 140 Q450 190 520 140 L600 160 L720 300 L640 360 L600 320 L600 860 L300 860 L300 320 L260 360 L180 300 Z"
      fill="url(#s${dx}${dy})" stroke="#0b0b0b" stroke-width="3"/>
  </g>`;

const svg = (w, h, bg, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/>${body}</svg>`);

function busyBackground(w, h) {
  let s = "";
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const c = `hsl(${Math.floor(rnd() * 360)},${50 + Math.floor(rnd() * 40)}%,${30 + Math.floor(rnd() * 50)}%)`;
    s += `<rect x="${Math.floor(rnd() * w)}" y="${Math.floor(rnd() * h)}" width="${20 + Math.floor(rnd() * 160)}" height="${20 + Math.floor(rnd() * 160)}" fill="${c}"/>`;
  }
  return s;
}

const W = 900, H = 1200;
const jpeg = (buf, name, q = 88) => sharp(buf).jpeg({ quality: q }).toFile(new URL(name, OUT).pathname);

await jpeg(svg(W, H, "#ececec", shirt(0, 90)), "clean.jpg");
await jpeg(svg(W, H, "#ececec", busyBackground(W, H) + shirt(0, 90)), "busy.jpg");
await jpeg(svg(W, H, "#ececec", shirt(330, 260, 1.05)), "cropped.jpg");
await jpeg(svg(W, H, "#ececec", shirt(-30, 200, 0.62) + shirt(420, 220, 0.6, "#7a1f2b")), "two-items.jpg");
await sharp(svg(W, H, "#ececec", shirt(0, 90))).linear(0.22, 0).jpeg({ quality: 88 }).toFile(new URL("dark.jpg", OUT).pathname);
await sharp(svg(W, H, "#ececec", shirt(0, 90))).blur(9).jpeg({ quality: 88 }).toFile(new URL("blurry.jpg", OUT).pathname);
await sharp(svg(W, H, "#ececec", shirt(0, 90))).resize(300, 400).jpeg({ quality: 88 }).toFile(new URL("tiny.jpg", OUT).pathname);
await sharp(svg(W, H, "#ececec", shirt(0, 90))).webp({ quality: 80 }).toFile(new URL("clean.webp", OUT).pathname);
await sharp(svg(W, H, "#ececec", shirt(0, 90))).png().toFile(new URL("clean.png", OUT).pathname);
console.log("fixtures written to", OUT.pathname);
