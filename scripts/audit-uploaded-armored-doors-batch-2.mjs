import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import catalog from "../data/catalog.json" with { type: "json" };
import batch from "../data/uploaded-armored-door-batch-2.json" with { type: "json" };
import decisions from "../data/uploaded-armored-door-batch-2-decisions.json" with { type: "json" };

const root = process.cwd();
const uploadDirectory = "/var/folders/js/s3t1qm1n20sf9_18m08tvpxm0000gp/T";
const reportPath = path.join(root, "test-results/uploaded-armored-door-batch-2-deduplication.json");
const contactSheetPath = path.join(root, "test-results/uploaded-armored-door-batch-2-audit-contact-sheet.png");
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
    left: Math.round(metadata.width * 0.08),
    top: Math.round(metadata.height * 0.07),
    width: Math.round(metadata.width * 0.84),
    height: Math.round(metadata.height * 0.86),
  };
  const { data, info } = await image
    .extract(crop)
    .resize(49, 96, { fit: "fill" })
    .greyscale()
    .normalise()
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

const existingDoors = catalog.products.filter((product) => product.family === "armored");
if (decisions.length !== batch.length) throw new Error("Every batch-two photo needs one visual duplicate decision");
if (new Set(decisions.map((decision) => decision.candidateCode)).size !== batch.length) {
  throw new Error("Batch-two decisions contain missing or repeated candidate codes");
}
const decisionByCandidate = new Map(decisions.map((decision) => [decision.candidateCode, decision]));
const existingDoorByCode = new Map(existingDoors.map((product) => [product.code, product]));
const existingFingerprints = [];
for (const product of existingDoors) {
  existingFingerprints.push({
    id: product.id,
    code: product.code,
    slug: product.slug,
    sourcePath: path.join(root, product.originalImage),
    sourceSha256: product.sourceSha256 || sha256(await readFile(path.join(root, product.originalImage))),
    fingerprint: await structuralFingerprint(path.join(root, product.originalImage)),
  });
}

const records = [];
for (const [index, item] of batch.entries()) {
  const sourcePath = path.join(uploadDirectory, item.filename);
  const bytes = await readFile(sourcePath);
  const fingerprint = await structuralFingerprint(sourcePath);
  const earlier = records.map((record) => ({
    id: record.candidateCode,
    code: record.candidateCode,
    slug: record.filename,
    sourcePath: record.sourcePath,
    sourceSha256: record.sourceSha256,
    fingerprint: record.fingerprint,
  }));
  const candidates = [...existingFingerprints, ...earlier]
    .map((candidate) => ({
      id: candidate.id,
      code: candidate.code,
      slug: candidate.slug,
      sourcePath: candidate.sourcePath,
      exactSha256: candidate.sourceSha256 === sha256(bytes),
      distance: hammingDistance(fingerprint, candidate.fingerprint),
    }))
    .sort((left, right) => Number(right.exactSha256) - Number(left.exactSha256) || left.distance - right.distance);
  const candidateCode = `B2-${String(index + 1).padStart(3, "0")}`;
  const decision = decisionByCandidate.get(candidateCode);
  if (!decision) throw new Error(`Missing visual decision for ${candidateCode}`);
  if (decision.status === "duplicate" && !existingDoorByCode.has(decision.duplicateOf)) {
    throw new Error(`Unknown duplicate target ${decision.duplicateOf} for ${candidateCode}`);
  }
  records.push({
    index: index + 1,
    candidateCode,
    ...item,
    decision,
    sourcePath,
    sourceSha256: sha256(bytes),
    fingerprint,
    nearestMatches: candidates.slice(0, 4).map((candidate) => ({
      ...candidate,
      distance: Number(candidate.distance.toFixed(4)),
    })),
  });
}

const withoutFingerprint = (record) => {
  const copy = { ...record };
  delete copy.fingerprint;
  return copy;
};

const report = {
  generatedAt: new Date().toISOString(),
  method: "SHA-256 and normalized central door-face difference hash, followed by side-by-side visual confirmation of the complete door design",
  existingArmoredDoorCount: existingDoors.length,
  uploadedPhotoCount: records.length,
  duplicateCount: records.filter((record) => record.decision.status === "duplicate").length,
  uniqueNewProductCount: records.filter((record) => record.decision.status === "unique").length,
  duplicatePhotos: records
    .filter((record) => record.decision.status === "duplicate")
    .map((record) => ({ filename: record.filename, duplicateOf: record.decision.duplicateOf })),
  uniquePhotos: records
    .filter((record) => record.decision.status === "unique")
    .map((record) => ({ filename: record.filename, assignedCode: record.decision.code })),
  records: records.map(withoutFingerprint),
};

await mkdir(path.dirname(reportPath), { recursive: true });
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);

const tileWidth = 440;
const imageHeight = 520;
const labelHeight = 90;
const columns = 4;
const composites = [];
for (const [index, record] of records.entries()) {
  const left = (index % columns) * tileWidth;
  const top = Math.floor(index / columns) * (imageHeight + labelHeight);
  const newImage = await sharp(record.sourcePath).rotate().resize(tileWidth / 2, imageHeight, { fit: "cover" }).toBuffer();
  const nearest = record.nearestMatches[0];
  const visualMatch = record.decision.status === "duplicate"
    ? existingFingerprints.find((candidate) => candidate.code === record.decision.duplicateOf)
    : nearest;
  const matchImage = await sharp(visualMatch.sourcePath).rotate().resize(tileWidth / 2, imageHeight, { fit: "cover" }).toBuffer();
  const status = record.decision.status === "duplicate"
    ? `DUPLICATE OF ${record.decision.duplicateOf}`
    : `UNIQUE · ${record.decision.code}`;
  const statusColor = record.decision.status === "duplicate" ? "#9b312f" : "#25714b";
  const label = Buffer.from(`<svg width="${tileWidth}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fffdf8"/><text x="10" y="27" font-family="Arial" font-size="18" font-weight="700" fill="${statusColor}">${record.candidateCode} · ${status}</text><text x="10" y="53" font-family="Arial" font-size="13" fill="#51473c">uploaded left · ${record.decision.status === "duplicate" ? "confirmed catalog match" : `nearest automated match ${nearest.code}`} right</text><text x="10" y="76" font-family="Arial" font-size="12" fill="#76695b">visual design decision confirmed after structural audit</text></svg>`);
  composites.push(
    { input: newImage, left, top },
    { input: matchImage, left: left + tileWidth / 2, top },
    { input: label, left, top: top + imageHeight },
  );
}
const rows = Math.ceil(records.length / columns);
await sharp({ create: { width: columns * tileWidth, height: rows * (imageHeight + labelHeight), channels: 4, background: "#f4f0e8" } })
  .composite(composites)
  .png()
  .toFile(contactSheetPath);

console.log(JSON.stringify({
  uploaded: records.length,
  existingArmoredDoors: existingDoors.length,
  duplicates: report.duplicateCount,
  uniqueNewProducts: report.uniqueNewProductCount,
  exactMatches: records.filter((record) => record.nearestMatches[0].exactSha256).length,
  distances: records.map((record) => ({
    code: record.candidateCode,
    nearest: record.nearestMatches[0].code,
    exact: record.nearestMatches[0].exactSha256,
    distance: record.nearestMatches[0].distance,
  })),
}, null, 2));
