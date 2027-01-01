import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const audit = JSON.parse(await readFile(path.join(root, "test-results/uploaded-door-deduplication.json"), "utf8"));
const normalizeCode = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

assert.equal(audit.uploadedPhotoCount, 39);
assert.equal(audit.duplicateCount, 10);
assert.equal(audit.uniqueNewProductCount, 29);

const interior = catalog.products.filter((product) => product.family === "interior");
const imported = catalog.products.filter((product) => product.sourceUrl.startsWith("customer-upload://"));
assert.equal(interior.length, 49);
assert.equal(imported.length, 29);

const records = [];
for (const item of audit.allPhotos) {
  const matches = interior.filter((product) => normalizeCode(product.code) === item.normalizedCode);
  assert.equal(matches.length, 1, `${item.code} must appear exactly once in the final interior-door catalog`);
  assert.equal(
    matches[0].sourceUrl.startsWith("customer-upload://"),
    !item.duplicate,
    `${item.filename} was assigned to the wrong import decision`,
  );
}

assert.equal(new Set(interior.map((product) => normalizeCode(product.code))).size, interior.length);
assert.equal(new Set(imported.map((product) => product.image)).size, imported.length);

for (const product of imported) {
  const sourcePath = path.join(root, product.originalImage);
  const brandedPath = path.join(root, "public", product.image);
  const metadata = await sharp(brandedPath).metadata();
  assert.equal(metadata.width, 1200, product.slug);
  assert.equal(metadata.height, 1500, product.slug);
  assert.equal(metadata.format, "webp", product.slug);

  const reference = await sharp(sourcePath)
    .rotate()
    .resize(1200, 1500, { fit: "cover", position: "centre" })
    .removeAlpha()
    .raw()
    .toBuffer();
  const branded = await sharp(brandedPath).removeAlpha().raw().toBuffer();
  let difference = 0;
  let comparedChannels = 0;
  for (let y = 0; y < 1360; y += 3) {
    for (let x = 0; x < 1200; x += 3) {
      const offset = (y * 1200 + x) * 3;
      difference += Math.abs(reference[offset] - branded[offset]);
      difference += Math.abs(reference[offset + 1] - branded[offset + 1]);
      difference += Math.abs(reference[offset + 2] - branded[offset + 2]);
      comparedChannels += 3;
    }
  }
  const meanAbsoluteDifference = difference / comparedChannels;
  assert.ok(meanAbsoluteDifference < 5, `${product.slug} changed beyond branding: ${meanAbsoluteDifference}`);
  records.push({
    id: product.id,
    code: product.code,
    slug: product.slug,
    sourceImage: product.originalImage,
    brandedImage: product.image,
    dimensions: `${metadata.width}x${metadata.height}`,
    format: metadata.format,
    sourceIdentityPreserved: true,
    meanAbsoluteDifference: Number(meanAbsoluteDifference.toFixed(3)),
  });
}

const report = {
  generatedAt: new Date().toISOString(),
  uploadedPhotos: audit.uploadedPhotoCount,
  excludedDuplicates: audit.duplicateCount,
  importedUniqueProducts: imported.length,
  finalInteriorDoorProducts: interior.length,
  finalInteriorCodeDuplicates: 0,
  allImportedImagesPassed: true,
  records,
};

await writeFile(
  path.join(root, "test-results/uploaded-door-import-verification.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);

console.log(JSON.stringify({
  imported: report.importedUniqueProducts,
  finalInteriorDoors: report.finalInteriorDoorProducts,
  codeDuplicates: report.finalInteriorCodeDuplicates,
  imagesPassed: report.allImportedImagesPassed,
}, null, 2));
