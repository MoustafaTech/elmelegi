import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalogPath = path.join(root, "data/catalog.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const onlyId = process.env.ONLY_ID || "";

const settings = {
  "turkish-armored-doors": {
    background: "armored-gallery.png",
    crop: { left: 405, top: 225, width: 500, height: 1050 },
    targetHeight: 1000,
    floorY: 1190,
  },
  "turkish-armored-doors-egyptian-legacy": {
    background: "egyptian-armored-gallery.png",
    crop: { left: 405, top: 225, width: 500, height: 1050 },
    targetHeight: 1040,
    floorY: 1260,
  },
  "cpl-interior-doors": {
    background: "cpl-gallery.png",
    crop: { left: 455, top: 45, width: 607, height: 1235 },
    targetHeight: 1100,
    floorY: 1260,
  },
  "melamine-interior-doors": {
    background: "melamine-gallery.png",
    crop: { left: 305, top: 85, width: 530, height: 1185 },
    targetHeight: 1080,
    floorY: 1220,
  },
  "pvc-interior-doors": {
    background: "pvc-gallery.png",
    crop: { left: 340, top: 100, width: 520, height: 1100 },
    targetHeight: 1100,
    floorY: 1260,
  },
};

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const outputDir = path.join(root, "public/catalog/branded");
await mkdir(outputDir, { recursive: true });

const logo = await sharp(path.join(root, "public/brand/elmelegi-mark.png"))
  .resize({ width: 96, height: 96, fit: "contain" })
  .png()
  .toBuffer();

const verification = [];
for (const product of catalog.products.filter((item) => item.family !== "flooring" && (!onlyId || item.id === onlyId))) {
  const setting = settings[product.category];
  const crop = product.id === "21" ? { ...setting.crop, height: 1080 } : setting.crop;
  const sourcePath = path.join(root, product.originalImage);
  const backgroundPath = path.join(root, "public/backgrounds", setting.background);

  const background = await sharp(backgroundPath)
    .resize({ width: 1200, height: 1500, fit: "cover" })
    .removeAlpha()
    .png()
    .toBuffer();

  const door = await sharp(sourcePath)
    .extract(crop)
    .resize({ height: setting.targetHeight, fit: "inside", withoutEnlargement: false })
    .removeAlpha()
    .png()
    .toBuffer();
  const doorMeta = await sharp(door).metadata();
  const left = Math.round((1200 - doorMeta.width) / 2);
  const top = setting.floorY - doorMeta.height;

  const shadow = await sharp({ create: { width: doorMeta.width + 50, height: doorMeta.height + 42, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.48 } } })
    .blur(22)
    .png()
    .toBuffer();

  const outputName = `${product.id}-elmelegi-v2.webp`;
  const outputPath = path.join(outputDir, outputName);
  await sharp(background)
    .composite([
      { input: shadow, left: left - 25, top: top - 12 },
      { input: door, left, top },
      { input: logo, left: 1068, top: 1370 },
    ])
    .webp({ lossless: true, effort: 5 })
    .toFile(outputPath);

  const expectedRaw = await sharp(door).removeAlpha().raw().toBuffer();
  const actualRaw = await sharp(outputPath).extract({ left, top, width: doorMeta.width, height: doorMeta.height }).removeAlpha().raw().toBuffer();
  const expectedHash = sha256(expectedRaw);
  const actualHash = sha256(actualRaw);
  const preserved = expectedHash === actualHash;
  if (!preserved) throw new Error(`Door pixels changed for ${product.id}`);

  product.image = `/catalog/branded/${outputName}`;
  product.composite = {
    background: `/backgrounds/${setting.background}`,
    crop,
    placement: { left, top, width: doorMeta.width, height: doorMeta.height },
    exactDoorPixelHash: expectedHash,
  };
  verification.push({ id: product.id, code: product.code, category: product.category, output: product.image, background: product.composite.background, exactDoorPixelsPreserved: preserved, doorPixelHash: expectedHash });
}

if (!onlyId) {
  catalog.generatedAt = new Date().toISOString();
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
  await mkdir(path.join(root, "test-results"), { recursive: true });
  await writeFile(path.join(root, "test-results/door-composite-verification.json"), `${JSON.stringify({ verifiedAt: new Date().toISOString(), totalDoors: verification.length, exactDoorPixelMatches: verification.filter((item) => item.exactDoorPixelsPreserved).length, records: verification }, null, 2)}\n`);
}

console.log(JSON.stringify({ processed: verification.length, exactMatches: verification.filter((item) => item.exactDoorPixelsPreserved).length, products: verification.map((item) => item.id) }, null, 2));
