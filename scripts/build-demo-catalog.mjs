// Builds the demo catalog from a folder of AI-generated source images (kept outside the repo):
//   node scripts/build-demo-catalog.mjs /path/to/source-folder
// 01.png is a fictional adult model; 02..18.png are garments. Some files are saved in a form that breaks a
// Clothsy rule on purpose (a real WebP, a real 16-bit PNG over 4 MB, a tiny file, a SKU title), so the
// checks run on genuine defects. Photo problems (clutter, dim light, blur, crop, two items) were generated
// that way, not added here. Verdicts are computed in the browser; `expect` is only guarded by a test.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const src = process.argv[2];
if (!src || !fs.existsSync(path.join(src, "01.png"))) {
  console.error("Usage: node scripts/build-demo-catalog.mjs <folder with 01.png..18.png>");
  process.exit(1);
}
const root = path.join(import.meta.dirname, "..", "public", "demo");
const OUT = path.join(root, "catalog");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const S = (n) => path.join(src, `${n}.png`);
const jpeg = (n) => sharp(S(n)).flatten({ background: "#ffffff" }).jpeg({ quality: 90, mozjpeg: true });

const items = [
  { id: "01", from: "12", file: "01-breton-striped-top.jpg", title: "Navy breton striped long-sleeve top", expect: "READY", defect: null, make: () => jpeg("12") },
  { id: "02", from: "03", file: "02-white-oxford-shirt.png", title: "White cotton oxford shirt", expect: "READY", defect: null, make: () => sharp(S("03")).png({ compressionLevel: 9 }) },
  { id: "03", from: "04", file: "03-denim-trucker-jacket.webp", title: "Rinse denim trucker jacket", expect: "BLOCKED", defect: "format", make: () => sharp(S("04")).webp({ quality: 88 }) },
  // A 16-bit PNG exported at 1.2x with light compression, as editing apps sometimes do: over the 4 MB limit.
  { id: "04", from: "05", file: "04-belted-trench-coat.png", title: "Belted cotton trench coat", expect: "BLOCKED", defect: "size", make: () => sharp(S("05")).resize(1303, 1738).toColourspace("rgb16").png({ compressionLevel: 1 }) },
  { id: "05", from: "06", file: "05-red-floral-midi-dress.jpg", title: "Red floral midi dress", expect: "READY", defect: null, make: () => jpeg("06") },
  { id: "06", from: "14", file: "06-denim-jacket-on-bed.jpg", title: "Rinse denim trucker jacket", expect: "FIX", defect: "background", make: () => jpeg("14") },
  { id: "07", from: "15", file: "07-knit-sweater-dim.jpg", title: "Grey crew-neck knit sweater", expect: "FIX", defect: "exposure", make: () => jpeg("15") },
  { id: "08", from: "18", file: "08-tee-with-denim-shirt.jpg", title: "Black crew-neck T-shirt", expect: "FIX", defect: "items", make: () => jpeg("18") },
  { id: "09", from: "16", file: "09-floral-dress-blurred.jpg", title: "Red floral midi dress", expect: "FIX", defect: "blur", make: () => jpeg("16") },
  { id: "10", from: "10", file: "10-black-satin-slip-dress.jpg", title: "Black satin slip dress", expect: "FIX", defect: "resolution", make: () => sharp(S("10")).resize(360, 480).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }) },
  { id: "11", from: "13", file: "11-burgundy-wrap-blouse.jpg", title: "SKU-88412-BRG", expect: "FIX", defect: "title", make: () => jpeg("13") },
  { id: "12", from: "17", file: "12-olive-bomber-cropped.jpg", title: "Olive nylon bomber jacket", expect: "FIX", defect: "crop", make: () => jpeg("17") },
  { id: "13", from: "02", file: "13-black-crew-tee.jpg", title: "Black crew-neck T-shirt", expect: "READY", defect: null, make: () => jpeg("02") },
  { id: "14", from: "07", file: "14-grey-knit-sweater.jpg", title: "Grey crew-neck knit sweater", expect: "READY", defect: null, make: () => jpeg("07") },
  { id: "15", from: "08", file: "15-olive-bomber-jacket.jpg", title: "Olive nylon bomber jacket", expect: "READY", defect: null, make: () => jpeg("08") },
  { id: "16", from: "11", file: "16-cream-cable-cardigan.jpg", title: "Cream cable-knit cardigan", expect: "READY", defect: null, make: () => jpeg("11") },
];

const manifest = [];
for (const it of items) {
  const buf = await (await it.make()).toBuffer();
  fs.writeFileSync(path.join(OUT, it.file), buf);
  const { make: _make, from: _from, ...rest } = it;
  void _make; void _from;
  manifest.push({ ...rest, src: `/demo/catalog/${it.file}`, bytes: buf.length, aiGenerated: true });
  console.log(it.file.padEnd(34), (buf.length / 1024).toFixed(0).padStart(6), "KB");
}

// The model for Live try-on: a fictional adult, AI-generated. Not a real person.
fs.writeFileSync(path.join(root, "person.jpg"), await jpeg("01").toBuffer());

fs.writeFileSync(path.join(root, "catalog.json"), JSON.stringify({
  note: "Demo catalog of AI-generated product images (no real products, no real people). Some files are saved in a form that breaks a Clothsy rule on purpose. Verdicts are computed in the browser, never stored here.",
  person: { src: "/demo/person.jpg", aiGenerated: true },
  items: manifest,
}, null, 2) + "\n");
