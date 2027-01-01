import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Build once, serve from the CDN: no first-visitor image conversion delays.
const catalog = JSON.parse(await readFile("data/catalog.json", "utf8"));
const sources = [...new Set([
  ...catalog.products.flatMap(p => [p.image, ...(p.additionalImages ?? []).map(v => v.image)]),
  "/brand/elmelegi-collection-hero.webp",
])];
const widths = [64, 96, 256, 384, 640, 960, 1200, 1536];
const manifest = {};
await mkdir("public/catalog/responsive", { recursive: true });
let cursor = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (cursor < sources.length) {
    const source = sources[cursor++];
    const bytes = await readFile(path.join("public", source));
    const hash = createHash("sha256").update(bytes).update("responsive-webp-v1-q82").digest("hex").slice(0, 20);
    const metadata = await sharp(bytes).metadata();
    const sizes = widths.filter(w => w < metadata.width);
    sizes.push(metadata.width);
    manifest[source] = { hash, width: metadata.width };
    for (const width of sizes) {
      const url = `/catalog/responsive/${hash}-${width}.webp`;
      const destination = path.join("public", url);
      if (!await stat(destination).catch(() => null)) {
        await sharp(bytes).resize({ width, withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toFile(destination);
      }
    }
  }
}));
await writeFile("data/responsive-images.json", JSON.stringify(manifest));
console.log(`Prepared responsive images for ${sources.length} assets.`);
