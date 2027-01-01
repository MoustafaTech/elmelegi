import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import catalog from "../data/catalog.json" with { type: "json" };
import batch from "../data/uploaded-door-batch.json" with { type: "json" };

const workspace = process.cwd();
const downloads = "/Users/work/Downloads";
const resultsDirectory = path.join(workspace, "test-results");
const normalizeCode = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
const escapeXml = (value) => value.replace(/[<>&'"]/g, (character) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", "\"": "&quot;",
})[character]);

await fs.mkdir(resultsDirectory, { recursive: true });

const existingDoors = catalog.products.filter((product) => product.family === "interior");
const existingByCode = new Map(existingDoors.map((product) => [normalizeCode(product.code), product]));
const seenBatchCodes = new Map();
const audit = [];

for (const [index, item] of batch.entries()) {
  const sourcePath = path.join(downloads, item.filename);
  const stat = await fs.stat(sourcePath);
  const metadata = await sharp(sourcePath).metadata();
  const normalizedCode = normalizeCode(item.code);
  const existing = existingByCode.get(normalizedCode);
  const earlierUpload = seenBatchCodes.get(normalizedCode);
  const duplicate = Boolean(existing || earlierUpload);
  const duplicateOf = existing
    ? { kind: "existing-catalog", id: existing.id, slug: existing.slug, code: existing.code }
    : earlierUpload
      ? { kind: "uploaded-batch", filename: earlierUpload.filename, code: earlierUpload.code }
      : null;

  audit.push({
    batchIndex: index + 1,
    ...item,
    sourcePath,
    bytes: stat.size,
    width: metadata.width,
    height: metadata.height,
    normalizedCode,
    duplicate,
    duplicateOf,
    decision: duplicate ? "excluded-as-duplicate" : "add-to-catalog",
  });

  if (!seenBatchCodes.has(normalizedCode)) seenBatchCodes.set(normalizedCode, item);
}

const report = {
  generatedAt: new Date().toISOString(),
  existingInteriorDoorCount: existingDoors.length,
  uploadedPhotoCount: audit.length,
  duplicateCount: audit.filter((item) => item.duplicate).length,
  uniqueNewProductCount: audit.filter((item) => !item.duplicate).length,
  duplicatePhotos: audit.filter((item) => item.duplicate),
  newProducts: audit.filter((item) => !item.duplicate),
  allPhotos: audit,
};

await fs.writeFile(
  path.join(resultsDirectory, "uploaded-door-deduplication.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);

const tileWidth = 280;
const imageHeight = 280;
const labelHeight = 82;
const columns = 5;
const rows = Math.ceil(audit.length / columns);
const sheet = sharp({
  create: {
    width: tileWidth * columns,
    height: (imageHeight + labelHeight) * rows,
    channels: 4,
    background: "#f4f0e8",
  },
});

const composites = [];
for (const [index, item] of audit.entries()) {
  const left = (index % columns) * tileWidth;
  const top = Math.floor(index / columns) * (imageHeight + labelHeight);
  const thumbnail = await sharp(item.sourcePath)
    .resize(tileWidth, imageHeight, { fit: "cover", position: "centre" })
    .toBuffer();
  const status = item.duplicate ? "DUPLICATE" : "NEW";
  const statusColor = item.duplicate ? "#a52921" : "#17633a";
  const label = Buffer.from(`
    <svg width="${tileWidth}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#fffdf8"/>
      <text x="12" y="25" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="#1a1712">${escapeXml(`${item.finish} ${item.code}`)}</text>
      <text x="12" y="49" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="${statusColor}">${status}</text>
      <text x="12" y="70" font-family="Arial, sans-serif" font-size="12" fill="#5c554c">${escapeXml(item.filename.replace("PHOTO-2026-08-18-", ""))}</text>
    </svg>
  `);
  composites.push({ input: thumbnail, left, top });
  composites.push({ input: label, left, top: top + imageHeight });
}

await sheet
  .composite(composites)
  .png()
  .toFile(path.join(resultsDirectory, "uploaded-door-audit-contact-sheet.png"));

console.log(JSON.stringify({
  uploaded: report.uploadedPhotoCount,
  duplicates: report.duplicateCount,
  uniqueNew: report.uniqueNewProductCount,
  duplicateFilenames: report.duplicatePhotos.map((item) => item.filename),
}, null, 2));
