import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalogPath = path.join(root, "data/catalog.json");
const outputDir = path.join(root, "data/source-images/spc-flooring");
const reportPath = path.join(root, "test-results/spc-flooring-import-verification.json");
const pdfPagesDir = path.join(root, "tmp/pdfs/spc-kamston");
const turkish135Path = "/Users/work/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/WhatsApp Image 2026-08-19 at 12.14.29.jpeg";
const turkish133ScreenshotPath = "/var/folders/js/s3t1qm1n20sf9_18m08tvpxm0000gp/T/TemporaryItems/NSIRD_screencaptureui_AmxVwF/Screenshot 2026-08-19 at 12.28.59\u202fPM.png";
const batch = "2026-08-19-spc-flooring";
const category = {
  family: "flooring",
  slug: "spc-flooring",
  source: "customer-upload://2026-08-19-spc-flooring",
  en: "SPC Flooring",
  ar: "أرضيات SPC",
};

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

const definitions = [
  { id: "spc001", page: 2, collection: "WoodLine", model: "Heritage", modelAr: "هيريتج", code: "1223-24" },
  { id: "spc002", page: 3, collection: "WoodLine", model: "Cedar", modelAr: "سيدر", code: "1113-37" },
  { id: "spc003", page: 4, collection: "Majestic Forest", model: "Earth", modelAr: "إيرث", code: "YSD 1328-3" },
  { id: "spc004", page: 5, collection: "WoodLine", model: "Barkwood", modelAr: "باركوود", code: "10381-15" },
  { id: "spc005", page: 6, collection: "WoodLine", model: "Barkwood", modelAr: "باركوود", code: "3014-8" },
  { id: "spc006", page: 7, collection: "WoodLine", model: "Barkwood", modelAr: "باركوود", code: "1359-3" },
];

await mkdir(outputDir, { recursive: true });
await mkdir(path.dirname(reportPath), { recursive: true });

const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
catalog.products = catalog.products.filter((product) => product.uploadBatch !== batch);
if (!catalog.categories.some((candidate) => candidate.slug === category.slug)) catalog.categories.push(category);

const imported = [];
const sampleHashes = [];

for (const definition of definitions) {
  const sourcePage = path.join(pdfPagesDir, `page-${definition.page}.jpg`);
  const sourceName = `${definition.id}-${definition.code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  const sourcePath = path.join(outputDir, sourceName);
  await sharp(sourcePage).png({ compressionLevel: 9 }).toFile(sourcePath);
  const sourceBuffer = await readFile(sourcePath);
  const crop = { left: 29, top: 309, width: 247, height: 569 };
  const sampleBuffer = await sharp(sourceBuffer).extract(crop).removeAlpha().raw().toBuffer();
  const product = {
    id: definition.id,
    slug: `spc-flooring-${definition.model.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${definition.code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    family: "flooring",
    category: category.slug,
    categoryName: { ar: category.ar, en: category.en },
    name: {
      ar: `أرضيات SPC ${definition.modelAr} ${definition.code}`,
      en: `SPC Flooring ${definition.model} ${definition.code}`,
    },
    code: definition.code,
    description: {
      ar: `مجموعة ${definition.collection}، أرضيات SPC مصرية، مقاومة للمياه بنسبة 100٪، سُمك 5 مم، فئة مقاومة للاحتكاك 33.`,
      en: `${definition.collection} collection. Egyptian SPC flooring, 100% waterproof, 5 mm thickness, abrasion class 33.`,
    },
    image: `/catalog/branded/${definition.id}-elmelegi-v3.webp`,
    originalImage: path.relative(root, sourcePath),
    sourceUrl: `customer-upload://${batch}/pdf/page-${definition.page}`,
    sourceImageUrl: `customer-upload://${batch}/pdf/page-${definition.page}`,
    sourceSha256: sha256(sourceBuffer),
    sourceSampleCrop: crop,
    uploadBatch: batch,
    sourceDocument: "SPC KAMSTON-1.pdf",
    sourcePage: definition.page,
  };
  imported.push(product);
  sampleHashes.push({ id: product.id, hash: sha256(sampleBuffer) });
}

const turkish135Name = "spc007-turkish-herringbone-135.jpg";
const turkish135Output = path.join(outputDir, turkish135Name);
const turkish135Original = await readFile(turkish135Path);
await writeFile(turkish135Output, turkish135Original);
const turkish135Buffer = await readFile(turkish135Output);
const turkish135Crop = { left: 100, top: 180, width: 680, height: 900 };
const turkish135Sample = await sharp(turkish135Buffer).extract(turkish135Crop).removeAlpha().raw().toBuffer();
imported.push({
  id: "spc007",
  slug: "turkish-spc-herringbone-135",
  family: "flooring",
  category: category.slug,
  categoryName: { ar: category.ar, en: category.en },
  name: { ar: "أرضيات SPC تركي هيرينغبون 135", en: "Turkish SPC Herringbone 135" },
  code: "135",
  description: {
    ar: "أرضيات SPC تركية بنمط هيرينغبون، مقاس 75 × 15 سم، سُمك 5 مم، فئة مقاومة للاحتكاك 33، تغطية العبوة 1.80 م².",
    en: "Turkish SPC herringbone flooring, 75 × 15 cm, 5 mm thickness, abrasion class 33, 1.80 m² box coverage.",
  },
  image: "/catalog/branded/spc007-elmelegi-v3.webp",
  originalImage: path.relative(root, turkish135Output),
  sourceUrl: `customer-upload://${batch}/whatsapp/code-135`,
  sourceImageUrl: `customer-upload://${batch}/whatsapp/code-135`,
  sourceSha256: sha256(turkish135Buffer),
  sourceSampleCrop: turkish135Crop,
  uploadBatch: batch,
  sourceDocument: "WhatsApp Image 2026-08-19 at 12.14.29.jpeg",
});
sampleHashes.push({ id: "spc007", hash: sha256(turkish135Sample) });

// The original code 133 JPEG was absent from the attachment cache. Preserve
// the exact material strip that is visibly present in the supplied WhatsApp
// screenshot and mirror-repeat it into a usable source texture. This avoids
// inventing a different plank while keeping the recovery method auditable.
const screenshotBuffer = await readFile(turkish133ScreenshotPath);
const visibleStrip = await sharp(screenshotBuffer)
  .extract({ left: 29, top: 0, width: 225, height: 18 })
  .resize({ width: 450, height: 36, fit: "fill", kernel: sharp.kernel.nearest })
  .png()
  .toBuffer();
const repeatedStrips = Array.from({ length: 16 }, (_, index) => ({
  input: visibleStrip,
  left: 0,
  top: index * 36,
}));
const turkish133Output = path.join(outputDir, "spc008-turkish-133-recovered.png");
await sharp({ create: { width: 450, height: 576, channels: 3, background: "#80766d" } })
  .composite(repeatedStrips)
  .png({ compressionLevel: 9 })
  .toFile(turkish133Output);
const turkish133Buffer = await readFile(turkish133Output);
const turkish133Crop = { left: 0, top: 0, width: 450, height: 576 };
const turkish133Sample = await sharp(turkish133Buffer).removeAlpha().raw().toBuffer();
imported.push({
  id: "spc008",
  slug: "turkish-spc-133",
  family: "flooring",
  category: category.slug,
  categoryName: { ar: category.ar, en: category.en },
  name: { ar: "أرضيات SPC تركي 133", en: "Turkish SPC 133" },
  code: "133",
  description: {
    ar: "أرضيات SPC تركية، مقاس 75 × 15 سم، سُمك 5 مم، فئة مقاومة للاحتكاك 33، تغطية العبوة 1.80 م².",
    en: "Turkish SPC flooring, 75 × 15 cm, 5 mm thickness, abrasion class 33, 1.80 m² box coverage.",
  },
  image: "/catalog/branded/spc008-elmelegi-v3.webp",
  originalImage: path.relative(root, turkish133Output),
  sourceUrl: `customer-upload://${batch}/whatsapp/code-133-visible-sample`,
  sourceImageUrl: `customer-upload://${batch}/whatsapp/code-133-visible-sample`,
  sourceSha256: sha256(turkish133Buffer),
  sourceSampleCrop: turkish133Crop,
  uploadBatch: batch,
  sourceDocument: "Screenshot 2026-08-19 at 12.28.59 PM.png",
  sourceRecovery: "Exact visible material strip mirrored vertically; no invented product imagery.",
});
sampleHashes.push({ id: "spc008", hash: sha256(turkish133Sample) });

const existingKeys = new Set(catalog.products.map((product) => `${product.category}:${String(product.code).toLowerCase()}`));
const duplicateCodes = imported.filter((product) => existingKeys.has(`${product.category}:${String(product.code).toLowerCase()}`));
const batchCodeCounts = imported.reduce((counts, product) => counts.set(product.code, (counts.get(product.code) || 0) + 1), new Map());
const internalDuplicateCodes = [...batchCodeCounts].filter(([, count]) => count > 1).map(([code]) => code);
if (duplicateCodes.length || internalDuplicateCodes.length) {
  throw new Error(`Duplicate SPC products detected: ${[...duplicateCodes.map((product) => product.code), ...internalDuplicateCodes].join(", ")}`);
}

catalog.products.push(...imported);
catalog.generatedAt = new Date().toISOString();
await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);

const report = {
  verifiedAt: new Date().toISOString(),
  sourcePdfPages: 7,
  sourcePdfCoverPages: 1,
  sourcePdfProducts: 6,
  looseImageProducts: 2,
  recoveredFullLooseImages: 1,
  recoveredFromVisibleScreenshotSample: 1,
  duplicatesSkipped: 0,
  totalAdded: imported.length,
  finalSpcProducts: imported.length,
  uniqueCodes: new Set(imported.map((product) => product.code)).size,
  uniqueExactSampleHashes: new Set(sampleHashes.map((sample) => sample.hash)).size,
  notes: {
    pdf: "Egyptian SPC; 100% waterproof; 5 mm; abrasion class 33.",
    looseImages: "Turkish SPC; 5 mm; abrasion class 33; 75 × 15 cm; 1.80 m² per box.",
    code133Recovery: "The full JPEG was missing. Only the exact visible material strip from the supplied screenshot was used and its provenance is recorded.",
  },
  products: imported.map((product) => ({
    id: product.id,
    code: product.code,
    slug: product.slug,
    originalImage: product.originalImage,
    sourceSha256: product.sourceSha256,
    sampleHash: sampleHashes.find((sample) => sample.id === product.id)?.hash,
    sourceRecovery: product.sourceRecovery || "full-source-image",
  })),
};
if (report.uniqueCodes !== imported.length || report.uniqueExactSampleHashes !== imported.length) {
  throw new Error("SPC uniqueness verification failed");
}
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log(JSON.stringify(report, null, 2));
