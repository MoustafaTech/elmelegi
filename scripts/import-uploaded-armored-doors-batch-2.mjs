import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import batch from "../data/uploaded-armored-door-batch-2.json" with { type: "json" };
import decisions from "../data/uploaded-armored-door-batch-2-decisions.json" with { type: "json" };

const root = process.cwd();
const uploadDirectory = "/var/folders/js/s3t1qm1n20sf9_18m08tvpxm0000gp/T";
const batchName = "2026-08-19-armored-doors-2";
const sourceDirectory = path.join(root, "data/source-images");
const brandedDirectory = path.join(root, "public/catalog/branded");
const backgroundPath = path.join(root, "public/backgrounds/elmelegi-armored-entry-template.png");
const catalogPath = path.join(root, "data/catalog.json");
const auditPath = path.join(root, "test-results/uploaded-armored-door-batch-2-deduplication.json");
const verificationPath = path.join(root, "test-results/uploaded-armored-door-batch-2-import-verification.json");
const contactSheetPath = path.join(root, "test-results/uploaded-armored-door-batch-2-composites.png");
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

const audit = JSON.parse(await readFile(auditPath, "utf8"));
const uniqueDecisions = decisions.filter((decision) => decision.status === "unique");
if (
  audit.uploadedPhotoCount !== batch.length
  || audit.duplicateCount !== decisions.filter((decision) => decision.status === "duplicate").length
  || audit.uniqueNewProductCount !== uniqueDecisions.length
) {
  throw new Error("Batch-two audit and visual decisions must agree before import");
}

const decisionByCandidate = new Map(decisions.map((decision) => [decision.candidateCode, decision]));
const selectedUploads = batch.flatMap((item, index) => {
  const candidateCode = `B2-${String(index + 1).padStart(3, "0")}`;
  const decision = decisionByCandidate.get(candidateCode);
  return decision?.status === "unique" ? [{ ...item, ...decision, candidateCode }] : [];
});
if (selectedUploads.length !== uniqueDecisions.length) throw new Error("Unique upload selection is incomplete");

const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const originalProducts = catalog.products.filter((product) => product.uploadBatch !== batchName);
const existingIds = new Set(originalProducts.map((product) => product.id));
const existingCodes = new Set(originalProducts.map((product) => product.code.toUpperCase().replace(/[^A-Z0-9]/g, "")));
const background = await sharp(backgroundPath).resize(1200, 1500, { fit: "cover" }).removeAlpha().png().toBuffer();
const logo = await sharp(path.join(root, "public/brand/elmelegi-mark.png")).resize(82, 82, { fit: "contain" }).png().toBuffer();

await mkdir(sourceDirectory, { recursive: true });
await mkdir(brandedDirectory, { recursive: true });

const importedProducts = [];
const verificationRecords = [];
for (const item of selectedUploads) {
  const sequence = Number(item.code.replace("EA-", ""));
  const id = `a${String(sequence).padStart(3, "0")}`;
  if (existingIds.has(id)) throw new Error(`Duplicate product id: ${id}`);
  const normalizedCode = item.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (existingCodes.has(normalizedCode)) throw new Error(`Duplicate product code: ${item.code}`);

  const inputPath = path.join(uploadDirectory, item.filename);
  const sourceFilename = `${id}-${item.code.toLowerCase()}.jpg`;
  const sourcePath = path.join(sourceDirectory, sourceFilename);
  const outputFilename = `${id}-${item.code.toLowerCase()}-elmelegi-v1.webp`;
  const outputPath = path.join(brandedDirectory, outputFilename);
  await copyFile(inputPath, sourcePath);

  const oriented = sharp(inputPath).rotate();
  const metadata = await oriented.metadata();
  const crop = {
    left: Math.round(metadata.width * 0.055),
    top: Math.round(metadata.height * 0.065),
    width: Math.round(metadata.width * 0.89),
    height: Math.round(metadata.height * 0.89),
  };
  const door = await oriented.extract(crop).resize({ height: 1180, fit: "inside" }).removeAlpha().png().toBuffer();
  const doorMetadata = await sharp(door).metadata();
  const placement = {
    left: Math.round((1200 - doorMetadata.width) / 2),
    top: 1328 - doorMetadata.height,
    width: doorMetadata.width,
    height: doorMetadata.height,
  };
  const shadow = await sharp({
    create: { width: doorMetadata.width + 44, height: doorMetadata.height + 30, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.36 } },
  }).blur(18).png().toBuffer();

  await sharp(background)
    .composite([
      { input: shadow, left: placement.left - 22, top: placement.top + 4 },
      { input: door, left: placement.left, top: placement.top },
      { input: logo, left: 1088, top: 1392 },
    ])
    .webp({ lossless: true, effort: 5 })
    .toFile(outputPath);

  const expectedPixels = await sharp(door).removeAlpha().raw().toBuffer();
  const actualPixels = await sharp(outputPath).extract(placement).removeAlpha().raw().toBuffer();
  const exactDoorPixelHash = sha256(expectedPixels);
  const exactDoorPixelsPreserved = exactDoorPixelHash === sha256(actualPixels);
  if (!exactDoorPixelsPreserved) throw new Error(`Door pixels changed during compositing: ${item.code}`);

  const sourceBytes = await readFile(sourcePath);
  const product = {
    id,
    slug: `turkish-armored-doors-${item.code.toLowerCase()}-${id}`,
    family: "armored",
    category: "turkish-armored-doors",
    categoryName: { ar: "أبواب مصفحة تركي", en: "Turkish Armored Doors" },
    name: { ar: `باب مصفح ${item.code}`, en: `Armored Door ${item.code}` },
    code: item.code,
    description: { ar: "باب مصفح بتصميم عصري", en: "Contemporary armored entrance door" },
    image: `/catalog/branded/${outputFilename}`,
    originalImage: `data/source-images/${sourceFilename}`,
    sourceUrl: `customer-upload://${encodeURIComponent(item.filename)}`,
    sourceImageUrl: `customer-upload://${encodeURIComponent(item.filename)}`,
    sourceSha256: sha256(sourceBytes),
    uploadBatch: batchName,
    composite: {
      background: "/backgrounds/elmelegi-armored-entry-template.png",
      crop,
      placement,
      exactDoorPixelHash,
      exactDoorPixelsPreserved,
      borderApplied: false,
      exactPhotographedDoorPreserved: true,
    },
  };
  importedProducts.push(product);
  verificationRecords.push({
    id,
    candidateCode: item.candidateCode,
    code: item.code,
    sourceImage: product.originalImage,
    brandedImage: product.image,
    sourceSha256: product.sourceSha256,
    crop,
    placement,
    exactDoorPixelHash,
    exactDoorPixelsPreserved,
    borderApplied: false,
    dimensions: "1200x1500",
  });
}

const nextCatalog = {
  ...catalog,
  generatedAt: new Date().toISOString(),
  products: [...originalProducts, ...importedProducts],
};
await writeFile(catalogPath, `${JSON.stringify(nextCatalog, null, 2)}\n`);

const verification = {
  generatedAt: new Date().toISOString(),
  uploadedPhotos: batch.length,
  excludedDuplicates: audit.duplicateCount,
  importedUniqueProducts: importedProducts.length,
  finalArmoredDoorProducts: nextCatalog.products.filter((product) => product.family === "armored").length,
  finalDoorProducts: nextCatalog.products.filter((product) => product.family === "armored" || product.family === "interior").length,
  exactDoorPixelMatches: verificationRecords.filter((record) => record.exactDoorPixelsPreserved).length,
  artificialBordersApplied: verificationRecords.filter((record) => record.borderApplied).length,
  duplicatePhotos: audit.duplicatePhotos,
  records: verificationRecords,
};
await writeFile(verificationPath, `${JSON.stringify(verification, null, 2)}\n`);

const tileWidth = 240;
const tileHeight = 300;
const labelHeight = 52;
const columns = 6;
const sheetLayers = [];
for (const [index, product] of importedProducts.entries()) {
  const left = (index % columns) * tileWidth;
  const top = Math.floor(index / columns) * (tileHeight + labelHeight);
  const image = await sharp(path.join(root, "public", product.image)).resize(tileWidth, tileHeight, { fit: "cover" }).toBuffer();
  const label = Buffer.from(`<svg width="${tileWidth}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fffdf8"/><text x="10" y="31" font-family="Arial" font-size="17" font-weight="700" fill="#17130f">${product.code}</text></svg>`);
  sheetLayers.push({ input: image, left, top }, { input: label, left, top: top + tileHeight });
}
const rows = Math.ceil(importedProducts.length / columns);
await sharp({ create: { width: columns * tileWidth, height: rows * (tileHeight + labelHeight), channels: 4, background: "#f4f0e8" } })
  .composite(sheetLayers)
  .png()
  .toFile(contactSheetPath);

console.log(JSON.stringify({
  reviewed: batch.length,
  excludedDuplicates: verification.excludedDuplicates,
  imported: verification.importedUniqueProducts,
  finalArmoredDoors: verification.finalArmoredDoorProducts,
  finalDoorProducts: verification.finalDoorProducts,
  exactDoorPixelMatches: verification.exactDoorPixelMatches,
  artificialBordersApplied: verification.artificialBordersApplied,
}, null, 2));
