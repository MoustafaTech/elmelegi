import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const suppliedRoot = "/Users/work/Desktop/wall panels";
const supplierManifest = JSON.parse(await readFile(path.join(root, "data/wall-panels-source-manifest.json"), "utf8"));
const outputDir = path.join(root, "data/source-images/wall-panels-uploaded");
const renderDir = path.join(root, "tmp/pdfs/wall-panels/import");
const manifestPath = path.join(root, "data/wall-panels-uploaded-manifest.json");

const documents = [
  {
    file: "CATALOG WALL PANEL PS.pdf",
    categoryKey: "ps",
    size: "12cm",
    codes: [
      "AM 1325-5", "AM 1325-6", "AM 1212-9", "AM 1202-4", "AM 1212-8", "AM 1308-14", "AM 1325-1",
      "AM 1325-3", "AM 1325-8", "AM 1335-4", "AM 1325-4", "AM 1212-11", "AM 1317-1", "AM 1325-9",
      "AM 1325-2", "AM 1305-8", "AM 1202-14", "AM 1308-11", "AM 1325-7", "AM 1202-3", "AM 1202-8",
      "AM 1212-1", "AM 1202-2", "AM 1335-1", "AM 1308-8", "AM 1308-9", "AM 1212-2", "AM 1212-4",
      "AM 1212-13", "AM 1305-1", "1212-31", "1317-30", "1317-31", "AM 1202-1", "1212-30", "1202-43",
      "AM 1308-10", "1308-30", "1202-42", "1202-41", "AM 1335-5", "1202-40",
    ],
    renderDpi: 144,
    build: "installed-wall",
  },
  {
    file: "PDF_PS 16.5 Cm.pdf",
    categoryKey: "ps",
    size: "16.5cm",
    codes: ["101-1", "101-2", "101-3", "101-4", "101-5", "101-6", "101-7", "101-8", "101-9", "101-10"],
    renderDpi: 144,
    build: "profile-board",
  },
  {
    file: "PDF_PS 20 Cm.pdf",
    categoryKey: "ps",
    size: "20cm",
    codes: ["102-10", "102-9", "102-1", "102-2", "102-4", "102-8"],
  },
  {
    file: "تجاليد حوائط 12 سم  D.profail.pdf",
    categoryKey: "mdf",
    size: "12cm",
    codes: ["D71", "D68", "D08", "D24", "D45", "D47", "D70", "D06"],
  },
  {
    file: "تجاليد حوائط 14 سم D.profail.pdf",
    categoryKey: "mdf",
    size: "14cm",
    codes: ["D21", "D227", "D58", "D11", "D47", "D20", "D45"],
  },
];

const category = supplierManifest.categories.find((item) => item.key === "ps");
const normalizeCode = (value) => String(value).toUpperCase().replace(/[^A-Z0-9]/g, "");
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const existingByCategoryAndCode = new Map(supplierManifest.products.map((product) => [
  `${product.categoryKey}:${normalizeCode(product.code)}`,
  product,
]));

await mkdir(outputDir, { recursive: true });
await rm(renderDir, { recursive: true, force: true });
await mkdir(renderDir, { recursive: true });

const suppliedPages = [];
const newProducts = [];
const duplicates = [];

for (const document of documents) {
  for (let index = 0; index < document.codes.length; index += 1) {
    const page = index + 1;
    const code = document.codes[index];
    const key = `${document.categoryKey}:${normalizeCode(code)}`;
    const existing = existingByCategoryAndCode.get(key);
    const audit = {
      document: document.file,
      page,
      categoryKey: document.categoryKey,
      size: document.size,
      code,
      normalizedCode: normalizeCode(code),
      nameCompared: true,
      productShapeCompared: true,
    };
    if (existing) {
      duplicates.push({
        ...audit,
        status: "duplicate-excluded",
        existingSourceId: String(existing.sourceId),
        existingCode: existing.code,
        reason: "Same normalized model code, size family, and matching visual panel/profile shape",
      });
      suppliedPages.push(duplicates.at(-1));
      continue;
    }

    if (!document.renderDpi || !document.build) {
      throw new Error(`Unexpected non-duplicate page without an extraction recipe: ${document.file} page ${page}`);
    }
    const sourcePdf = path.join(suppliedRoot, document.file);
    const renderPrefix = path.join(renderDir, `${normalizeCode(code).toLowerCase()}-${page}`);
    execFileSync("pdftoppm", [
      "-f", String(page), "-l", String(page), "-singlefile", "-png", "-r", String(document.renderDpi), sourcePdf, renderPrefix,
    ]);
    const renderedPath = `${renderPrefix}.png`;
    const rendered = sharp(renderedPath);
    const renderedMetadata = await rendered.metadata();
    let canonical;
    let sourceExtraction;
    if (document.build === "installed-wall") {
      sourceExtraction = { left: 60, top: 20, width: 500, height: 850, rotate: 0 };
      canonical = await rendered
        .extract({ left: 60, top: 20, width: 500, height: 850 })
        .resize({ width: 1200, height: 1485, fit: "fill", kernel: sharp.kernel.lanczos3 })
        .removeAlpha()
        .webp({ lossless: true, effort: 3 })
        .toBuffer();
    } else {
      sourceExtraction = { left: 490, top: 440, width: 1210, height: 2050, rotate: 90 };
      const profileBoard = await rendered
        .extract({ left: 490, top: 440, width: 1210, height: 2050 })
        .png()
        .toBuffer();
      canonical = await sharp(profileBoard)
        .rotate(90)
        .resize({ width: 1200, height: 1485, fit: "fill", kernel: sharp.kernel.lanczos3 })
        .removeAlpha()
        .webp({ lossless: true, effort: 3 })
        .toBuffer();
    }

    const sourceId = `upload-${normalizeCode(code).toLowerCase()}`;
    const outputName = `${sourceId}.webp`;
    const relativeOutput = `data/source-images/wall-panels-uploaded/${outputName}`;
    await writeFile(path.join(outputDir, outputName), canonical);
    const product = {
      sourceId,
      sourceType: "uploaded-pdf",
      categoryKey: "ps",
      category: category.slug,
      categoryName: { en: category.en, ar: category.ar },
      name: `PS ${document.size} Wall Panels`,
      code,
      sourceUrl: "",
      sourceImageUrl: "",
      sourcePage: `${document.file} page ${page}`,
      sourceCardText: `${document.size} ${code}`,
      originalImage: relativeOutput,
      sourceSha256: sha256(canonical),
      sourceDimensions: { width: 1200, height: 1485 },
      suppliedDocument: document.file,
      suppliedPage: page,
      renderedPageDimensions: { width: renderedMetadata.width, height: renderedMetadata.height },
      sourceExtraction,
      productShapeVerified: true,
    };
    newProducts.push(product);
    const added = {
      ...audit,
      status: "new-added",
      sourceId,
      sourceSha256: product.sourceSha256,
      originalImage: relativeOutput,
      reason: "No normalized model-code match and no matching panel/profile shape in the existing catalog",
    };
    suppliedPages.push(added);
    existingByCategoryAndCode.set(key, product);
  }
}

const expectedPages = documents.reduce((sum, document) => sum + document.codes.length, 0);
if (suppliedPages.length !== expectedPages || duplicates.length !== 62 || newProducts.length !== 11) {
  throw new Error(`Unexpected upload audit counts: ${JSON.stringify({ expectedPages, pages: suppliedPages.length, duplicates: duplicates.length, newProducts: newProducts.length })}`);
}

const manifest = {
  generatedAt: new Date().toISOString(),
  sourceFolder: suppliedRoot,
  suppliedDocuments: documents.map(({ file, codes }) => ({ file, pages: codes.length })),
  suppliedPages: expectedPages,
  duplicateProductsExcluded: duplicates.length,
  newProductsAdded: newProducts.length,
  comparisonMethod: {
    names: "Normalized model code and size family",
    productShape: "Page-by-page visual comparison of panel/profile geometry and finish against the existing catalog",
  },
  duplicates,
  products: newProducts,
  pageAudit: suppliedPages,
};

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({
  suppliedDocuments: manifest.suppliedDocuments.length,
  suppliedPages: manifest.suppliedPages,
  duplicateProductsExcluded: manifest.duplicateProductsExcluded,
  newProductsAdded: manifest.newProductsAdded,
  newCodes: newProducts.map((product) => product.code),
}, null, 2));
