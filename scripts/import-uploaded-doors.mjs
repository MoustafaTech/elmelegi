import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import catalog from "../data/catalog.json" with { type: "json" };
import batch from "../data/uploaded-door-batch.json" with { type: "json" };

const root = process.cwd();
const downloads = "/Users/work/Downloads";
const sourceDirectory = path.join(root, "data/source-images");
const brandedDirectory = path.join(root, "public/catalog/branded");
const logoPath = path.join(root, "public/brand/elmelegi-mark.png");
const normalizeCode = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
const slugify = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const collectionByFinish = {
  CPL: {
    slug: "cpl-interior-doors",
    en: "CPL Interior Doors",
    ar: "أبواب داخلية CPL",
    descriptionEn: "CPL Interior Door",
    descriptionAr: "باب داخلي CPL",
  },
  Melamine: {
    slug: "melamine-interior-doors",
    en: "Melamine Interior Doors",
    ar: "أبواب داخلية ميلامين",
    descriptionEn: "Melamine Interior Door",
    descriptionAr: "باب داخلي ميلامين",
  },
  PVC: {
    slug: "pvc-interior-doors",
    en: "PVC Interior Doors",
    ar: "أبواب داخلية PVC",
    descriptionEn: "PVC Interior Door",
    descriptionAr: "باب داخلي PVC",
  },
  "PVC UKR": {
    slug: "pvc-ukr-interior-doors",
    en: "PVC UKR Interior Doors",
    ar: "أبواب داخلية PVC أوكراني",
    descriptionEn: "PVC UKR Interior Door",
    descriptionAr: "باب داخلي PVC أوكراني",
  },
};

await fs.mkdir(sourceDirectory, { recursive: true });
await fs.mkdir(brandedDirectory, { recursive: true });

const originalProducts = catalog.products.filter((product) => !product.sourceUrl.startsWith("customer-upload://"));
const existingDoorCodes = new Set(
  originalProducts.filter((product) => product.family === "interior").map((product) => normalizeCode(product.code)),
);
const seenBatchCodes = new Set();
const uniqueBatch = batch.filter((item) => {
  const normalized = normalizeCode(item.code);
  if (existingDoorCodes.has(normalized) || seenBatchCodes.has(normalized)) return false;
  seenBatchCodes.add(normalized);
  return true;
});

if (uniqueBatch.length !== 29) {
  throw new Error(`Expected 29 unique uploaded products, found ${uniqueBatch.length}`);
}

const logo = await sharp(logoPath)
  .resize(92, 92, { fit: "contain" })
  .png()
  .toBuffer();
const importedProducts = [];

for (const [index, item] of uniqueBatch.entries()) {
  const collection = collectionByFinish[item.finish];
  if (!collection) throw new Error(`Unknown finish: ${item.finish}`);

  const id = `u${String(index + 1).padStart(3, "0")}`;
  const safeCode = slugify(item.code);
  const slug = `${collection.slug}-${safeCode}-${id}`;
  const sourceFilename = `${id}-${safeCode}.jpg`;
  const brandedFilename = `${id}-${safeCode}-elmelegi-v1.webp`;
  const inputPath = path.join(downloads, item.filename);
  const originalImagePath = path.join(sourceDirectory, sourceFilename);
  const brandedImagePath = path.join(brandedDirectory, brandedFilename);

  const sourceBytes = await fs.readFile(inputPath);
  await fs.writeFile(originalImagePath, sourceBytes);
  const sourceSha256 = createHash("sha256").update(sourceBytes).digest("hex");

  await sharp(sourceBytes)
    .rotate()
    .resize(1200, 1500, { fit: "cover", position: "centre" })
    .composite([{ input: logo, left: 1080, top: 1384 }])
    .webp({ quality: 91, effort: 6 })
    .toFile(brandedImagePath);

  importedProducts.push({
    id,
    slug,
    family: "interior",
    category: collection.slug,
    categoryName: { ar: collection.ar, en: collection.en },
    name: { ar: item.code, en: item.code },
    code: item.code,
    description: { ar: collection.descriptionAr, en: collection.descriptionEn },
    image: `/catalog/branded/${brandedFilename}`,
    originalImage: `data/source-images/${sourceFilename}`,
    sourceUrl: `customer-upload://${encodeURIComponent(item.filename)}`,
    sourceImageUrl: `customer-upload://${encodeURIComponent(item.filename)}`,
    sourceSha256,
    uploadBatch: "2026-08-18-interior-doors",
  });
}

const pvcUkr = collectionByFinish["PVC UKR"];
const categories = catalog.categories.filter((category) => category.slug !== pvcUkr.slug);
const pvcIndex = categories.findIndex((category) => category.slug === "pvc-interior-doors");
categories.splice(pvcIndex + 1, 0, {
  family: "interior",
  slug: pvcUkr.slug,
  source: "customer-upload://2026-08-18-interior-doors",
  en: pvcUkr.en,
  ar: pvcUkr.ar,
});

const nextCatalog = {
  ...catalog,
  generatedAt: new Date().toISOString(),
  categories,
  products: [...originalProducts, ...importedProducts],
};

await fs.writeFile(path.join(root, "data/catalog.json"), `${JSON.stringify(nextCatalog, null, 2)}\n`);

console.log(JSON.stringify({
  imported: importedProducts.length,
  totalProducts: nextCatalog.products.length,
  totalInteriorDoors: nextCatalog.products.filter((product) => product.family === "interior").length,
  importedCodes: importedProducts.map((product) => product.code),
}, null, 2));
