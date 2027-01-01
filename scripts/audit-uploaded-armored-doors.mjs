import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import catalog from "../data/catalog.json" with { type: "json" };
import batch from "../data/uploaded-armored-door-batch.json" with { type: "json" };

const root = process.cwd();
const uploadDirectory = "/var/folders/js/s3t1qm1n20sf9_18m08tvpxm0000gp/T";
const reportPath = path.join(root, "test-results/uploaded-armored-door-deduplication.json");
const contactSheetPath = path.join(root, "test-results/uploaded-armored-door-audit-contact-sheet.png");
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function hammingDistance(left, right) {
  let different = 0;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) different += 1;
  }
  return different / left.length;
}

async function structuralFingerprint(filePath) {
  const image = sharp(filePath).rotate();
  const metadata = await image.metadata();
  const crop = {
    left: Math.round(metadata.width * 0.11),
    top: Math.round(metadata.height * 0.1),
    width: Math.round(metadata.width * 0.78),
    height: Math.round(metadata.height * 0.8),
  };
  const { data, info } = await image
    .extract(crop)
    .resize(49, 96, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const bits = [];
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width - 1; x += 1) {
      bits.push(data[y * info.width + x] > data[y * info.width + x + 1] ? 1 : 0);
    }
  }
  return bits;
}

const existingDoors = catalog.products.filter((product) => product.family === "armored" || product.family === "interior");
const existingFingerprints = [];
for (const product of existingDoors) {
  existingFingerprints.push({
    id: product.id,
    code: product.code,
    slug: product.slug,
    fingerprint: await structuralFingerprint(path.join(root, product.originalImage)),
  });
}

const records = [];
for (const [index, item] of batch.entries()) {
  const sourcePath = path.join(uploadDirectory, item.filename);
  const bytes = await readFile(sourcePath);
  const fingerprint = await structuralFingerprint(sourcePath);
  const earlier = records.map((record) => ({ id: record.code, code: record.code, slug: record.filename, fingerprint: record.fingerprint }));
  const candidates = [...existingFingerprints, ...earlier]
    .map((candidate) => ({
      id: candidate.id,
      code: candidate.code,
      slug: candidate.slug,
      distance: hammingDistance(fingerprint, candidate.fingerprint),
    }))
    .sort((left, right) => left.distance - right.distance);
  const nearest = candidates[0];
  const exactDuplicate = records.some((record) => record.sourceSha256 === sha256(bytes));
  const visualDuplicate = nearest.distance <= 0.045;
  records.push({
    index: index + 1,
    ...item,
    sourcePath,
    sourceSha256: sha256(bytes),
    fingerprint,
    nearestExistingOrUpload: { ...nearest, distance: Number(nearest.distance.toFixed(4)) },
    exactDuplicate,
    visualDuplicate,
    duplicate: exactDuplicate || visualDuplicate,
  });
}

const withoutFingerprint = (record) => {
  const copy = { ...record };
  delete copy.fingerprint;
  return copy;
};

const report = {
  generatedAt: new Date().toISOString(),
  method: "SHA-256 plus normalized central door-face difference hash",
  visualDuplicateThreshold: 0.045,
  existingDoorCount: existingDoors.length,
  uploadedPhotoCount: records.length,
  duplicateCount: records.filter((record) => record.duplicate).length,
  uniqueNewProductCount: records.filter((record) => !record.duplicate).length,
  duplicatePhotos: records.filter((record) => record.duplicate).map(withoutFingerprint),
  records: records.map(withoutFingerprint),
};

await mkdir(path.dirname(reportPath), { recursive: true });
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);

const tileWidth = 240;
const imageHeight = 320;
const labelHeight = 62;
const columns = 6;
const composites = [];
for (const [index, record] of records.entries()) {
  const left = (index % columns) * tileWidth;
  const top = Math.floor(index / columns) * (imageHeight + labelHeight);
  const thumbnail = await sharp(record.sourcePath).rotate().resize(tileWidth, imageHeight, { fit: "cover" }).toBuffer();
  const label = Buffer.from(`<svg width="${tileWidth}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fffdf8"/><text x="10" y="25" font-family="Arial" font-size="17" font-weight="700" fill="#17130f">${record.code}</text><text x="10" y="48" font-family="Arial" font-size="12" fill="${record.duplicate ? "#a52921" : "#17633a"}">${record.duplicate ? "DUPLICATE" : `NEW · nearest ${record.nearestExistingOrUpload.distance}`}</text></svg>`);
  composites.push({ input: thumbnail, left, top }, { input: label, left, top: top + imageHeight });
}
const rows = Math.ceil(records.length / columns);
await sharp({ create: { width: columns * tileWidth, height: rows * (imageHeight + labelHeight), channels: 4, background: "#f4f0e8" } })
  .composite(composites)
  .png()
  .toFile(contactSheetPath);

console.log(JSON.stringify({
  uploaded: report.uploadedPhotoCount,
  duplicates: report.duplicateCount,
  uniqueNew: report.uniqueNewProductCount,
  closestPairDistance: Math.min(...report.records.map((record) => record.nearestExistingOrUpload.distance)),
}, null, 2));
