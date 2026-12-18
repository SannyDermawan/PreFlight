// Makes small JPEG previews of every catalog photo for the grid, so the page doesn't download a
// 5.6 MB PNG just to show a card. The checks always run on the original file, never on a thumbnail.
// Run after replacing any photo in public/demo/catalog: `npm run thumbs`.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.join(import.meta.dirname, "..", "public", "demo");
const file = path.join(root, "catalog.json");
const catalog = JSON.parse(fs.readFileSync(file, "utf8"));
fs.mkdirSync(path.join(root, "thumbs"), { recursive: true });

for (const item of [...catalog.items, { ...catalog.person, id: "person" }]) {
  const src = path.join(root, "..", item.src);
  const out = `/demo/thumbs/${item.id}.jpg`;
  const meta = await sharp(src).metadata();
  // Keep the original pixel size when it's already small, so a low-resolution photo still looks low-resolution.
  await sharp(src).resize({ width: 720, height: 960, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(root, "..", out));
  item.thumb = out;
  item.width = meta.width;
  item.height = meta.height;
  if (item.id === "person") { catalog.person.thumb = out; catalog.person.width = meta.width; catalog.person.height = meta.height; }
}
fs.writeFileSync(file, JSON.stringify(catalog, null, 2) + "\n");
console.log("thumbs written for", catalog.items.length, "items");
