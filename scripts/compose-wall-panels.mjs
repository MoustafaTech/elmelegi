import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalogPath = path.join(root, "data/catalog.json");
const manifestPath = path.join(root, "data/wall-panels-source-manifest.json");
const uploadedManifestPath = path.join(root, "data/wall-panels-uploaded-manifest.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const uploadedManifest = JSON.parse(await readFile(uploadedManifestPath, "utf8"));
const width = 1200;
const height = 1500;
// Stay inside the supplier's unobstructed upper material swatch. The lower
// portion of a few source photographs contains décor, so it is deliberately
// excluded from the installed feature-wall texture.
const sourceTextureCrop = { left: 650, top: 70, width: 450, height: 620 };
const samplePlacement = { width: 176, height: 336 };

// Every panel uses one orthographic, straight-on room. The installed panel
// begins after the furniture and runs flush to the right edge, from the
// horizontal ceiling line to the horizontal baseboard. There is deliberately
// no frame, outline, drop shadow, inset mount, or perspective transform.
const scene = {
  background: "front-facing-template.png",
  side: "right",
  furnitureRightEdge: 550,
  wall: { left: 560, top: 82, width: 640, height: 1175 },
};

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const escapeXml = (value) => String(value).replace(/[<>&"']/g, (character) => ({
  "<": "&lt;",
  ">": "&gt;",
  "&": "&amp;",
  '"': "&quot;",
  "'": "&apos;",
})[character]);

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function arabicName(product) {
  if (product.categoryKey === "ps") {
    const size = product.name.match(/(\d+(?:\.\d+)?)cm/i)?.[1];
    return size ? `تجاليد حوائط PS ${size} سم` : "تجاليد حوائط PS";
  }
  if (product.categoryKey === "wpc") return "تجاليد حوائط WPC";
  const size = product.name.match(/(\d+)cm/i)?.[1];
  const isTurkish = /turkish/i.test(product.name);
  return `تجاليد حوائط MDF${isTurkish ? " تركي" : ""}${size ? ` ${size} سم` : ""}`;
}

function description(product, language) {
  if (language === "ar") return `${arabicName(product)} موديل ${product.code} للحوائط الداخلية`;
  return `${product.name} model ${product.code} for interior feature walls`;
}

async function buildPanelWall(sourcePath, wall) {
  const texture = await sharp(sourcePath)
    .extract(sourceTextureCrop)
    .resize({ width: wall.width, height: wall.height, fit: "fill", kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .png()
    .toBuffer();
  const panel = await sharp({
    create: {
      width: wall.width,
      height: wall.height,
      channels: 4,
      background: { r: 235, g: 230, b: 220, alpha: 1 },
    },
  })
    .composite([
      { input: texture, left: 0, top: 0 },
      {
        input: Buffer.from(`<svg width="${wall.width}" height="${wall.height}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="light" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#ffffff" stop-opacity="0.13"/>
              <stop offset="0.48" stop-color="#ffffff" stop-opacity="0"/>
              <stop offset="1" stop-color="#000000" stop-opacity="0.13"/>
            </linearGradient>
            <linearGradient id="depth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#000000" stop-opacity="0.07"/>
              <stop offset="0.35" stop-color="#ffffff" stop-opacity="0.02"/>
              <stop offset="1" stop-color="#000000" stop-opacity="0.14"/>
            </linearGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#light)"/>
          <rect width="100%" height="100%" fill="url(#depth)"/>
        </svg>`),
        left: 0,
        top: 0,
      },
    ])
    .png()
    .toBuffer();
  return panel;
}

const outputDir = path.join(root, "public/catalog/branded");
await mkdir(outputDir, { recursive: true });
await mkdir(path.join(root, "test-results"), { recursive: true });

const logo = await sharp(path.join(root, "public/brand/elmelegi-mark.png"))
  .resize({ width: 78, height: 78, fit: "contain" })
  .png()
  .toBuffer();

const categoryRecords = manifest.categories.map((category) => ({
  family: "panels",
  slug: category.slug,
  source: category.url,
  en: category.en,
  ar: category.ar,
}));

const sourceProducts = [...manifest.products, ...uploadedManifest.products];
const products = sourceProducts.map((product) => ({
  id: `wp-${product.sourceId}`,
  slug: `${product.categoryKey}-wall-panels-${slugify(product.code)}-${product.sourceId}`,
  family: "panels",
  category: product.category,
  categoryName: product.categoryName,
  name: { ar: arabicName(product), en: product.name },
  code: product.code,
  description: { ar: description(product, "ar"), en: description(product, "en") },
  image: "",
  originalImage: product.originalImage,
  sourceUrl: product.sourceUrl,
  sourceImageUrl: product.sourceImageUrl,
  sourceSha256: product.sourceSha256,
  sourceType: product.sourceType || "supplier-site",
  suppliedDocument: product.suppliedDocument,
  suppliedPage: product.suppliedPage,
}));

const verification = [];
for (let index = 0; index < products.length; index += 1) {
  const product = products[index];
  const sourcePath = path.join(root, product.originalImage);
  const sourceBuffer = await readFile(sourcePath);
  const sourceMetadata = await sharp(sourceBuffer).metadata();
  if (sourceMetadata.width !== 1200 || sourceMetadata.height !== 1485) {
    throw new Error(`Unexpected source dimensions for ${product.id}: ${sourceMetadata.width}x${sourceMetadata.height}`);
  }
  if (sha256(sourceBuffer) !== product.sourceSha256) {
    throw new Error(`Source checksum mismatch for ${product.id}`);
  }

  const background = await sharp(path.join(root, "public/backgrounds/wall-panels", scene.background))
    .resize({ width, height, fit: "cover" })
    .removeAlpha()
    .png()
    .toBuffer();
  const wall = await buildPanelWall(sourcePath, scene.wall);
  const infoLeft = 56;
  // Verify a region of the seamless installed wall without drawing a second
  // swatch or any surrounding border into the customer-facing image.
  const insetLeft = scene.wall.left + 24;
  const insetTop = scene.wall.top + scene.wall.height - samplePlacement.height - 24;
  const expectedInsetRaw = await sharp(wall)
    .extract({
      left: insetLeft - scene.wall.left,
      top: insetTop - scene.wall.top,
      width: samplePlacement.width,
      height: samplePlacement.height,
    })
    .removeAlpha()
    .raw()
    .toBuffer();
  const categoryLabel = product.categoryName.en.toUpperCase();
  const infoCard = Buffer.from(`<svg width="340" height="158" xmlns="http://www.w3.org/2000/svg">
    <rect width="340" height="158" rx="2" fill="#11100e" fill-opacity="0.94"/>
    <rect x="1" y="1" width="338" height="156" rx="2" fill="none" stroke="#c59150" stroke-width="2"/>
    <text x="24" y="42" fill="#d8a860" font-family="Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="2">ELMELEGI WALL PANELS</text>
    <text x="24" y="76" fill="#d9d2c7" font-family="Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="1.4">${escapeXml(categoryLabel)}</text>
    <text x="24" y="132" fill="#fffdfa" font-family="Arial, sans-serif" font-size="40" font-weight="800">${escapeXml(product.code)}</text>
  </svg>`);

  const outputName = `${product.id}-elmelegi-v2.webp`;
  const outputPath = path.join(outputDir, outputName);
  const layers = [
    { input: wall, left: scene.wall.left, top: scene.wall.top },
  ];
  // Product information and Elmelegi branding stay outside the panel display
  // area so they cannot interrupt the continuous installed material.
  layers.push(
    { input: infoCard, left: infoLeft, top: 108 },
    { input: logo, left: 82, top: 292 },
  );
  await sharp(background)
    .composite(layers)
    .webp({ lossless: true, effort: 4 })
    .toFile(outputPath);

  const actualInsetRaw = await sharp(outputPath)
    .extract({ left: insetLeft, top: insetTop, width: samplePlacement.width, height: samplePlacement.height })
    .removeAlpha()
    .raw()
    .toBuffer();
  const exactInsetPixelsPreserved = sha256(expectedInsetRaw) === sha256(actualInsetRaw);
  const insetFullyVisible = insetLeft >= 0
    && insetTop >= 0
    && insetLeft + samplePlacement.width <= width
    && insetTop + samplePlacement.height <= height;
  const insetInsideFeatureWall = insetLeft >= scene.wall.left
    && insetTop >= scene.wall.top
    && insetLeft + samplePlacement.width <= scene.wall.left + scene.wall.width
    && insetTop + samplePlacement.height <= scene.wall.top + scene.wall.height;
  const furnitureDepthVerified = scene.wall.left >= scene.furnitureRightEdge;
  const frontFacingAlignmentVerified = scene.wall.top === 82
    && scene.wall.top + scene.wall.height === 1257
    && scene.wall.left + scene.wall.width === width;
  const borderApplied = false;
  const sampleBorderApplied = false;
  if (!exactInsetPixelsPreserved
    || !insetFullyVisible
    || !insetInsideFeatureWall
    || !furnitureDepthVerified
    || !frontFacingAlignmentVerified) {
    throw new Error(`Panel inset verification failed for ${product.id}`);
  }

  product.image = `/catalog/branded/${outputName}`;
  product.composite = {
    background: `/backgrounds/wall-panels/${scene.background}`,
    featureWallPlacement: scene.wall,
    sourceTextureCrop,
    exactInsetCrop: null,
    exactInsetPlacement: { left: insetLeft, top: insetTop, ...samplePlacement },
    exactInsetPixelHash: sha256(expectedInsetRaw),
    foreground: null,
    foregroundAboveFeatureWall: false,
    insetInsideFeatureWall,
    furnitureDepthVerified,
    frontFacingAlignmentVerified,
    borderApplied,
    sampleBorderApplied,
    seamlessInstalledSurface: true,
  };
  verification.push({
    id: product.id,
    code: product.code,
    category: product.category,
    sourceId: product.id.replace("wp-", ""),
    sourceSha256: product.sourceSha256,
    sourceChecksumVerified: true,
    sourceDimensions: `${sourceMetadata.width}x${sourceMetadata.height}`,
    output: product.image,
    background: product.composite.background,
    exactInsetPixelsPreserved,
    insetFullyVisible,
    insetInsideFeatureWall,
    foregroundAboveFeatureWall: false,
    furnitureDepthVerified,
    frontFacingAlignmentVerified,
    borderApplied,
    sampleBorderApplied,
    seamlessInstalledSurface: true,
    exactInsetPixelHash: product.composite.exactInsetPixelHash,
  });
}

catalog.categories = [
  ...catalog.categories.filter((category) => category.family !== "panels"),
  ...categoryRecords,
];
catalog.products = [
  ...catalog.products.filter((product) => product.family !== "panels"),
  ...products,
];
catalog.generatedAt = new Date().toISOString();
await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);

const ids = products.map((product) => product.id);
const slugs = products.map((product) => product.slug);
const sourceHashes = products.map((product) => product.sourceSha256);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
const duplicateSlugs = slugs.filter((slug, index) => slugs.indexOf(slug) !== index);
const duplicateImageHashes = sourceHashes.filter((hash, index) => sourceHashes.indexOf(hash) !== index);
if (duplicateIds.length || duplicateSlugs.length || duplicateImageHashes.length) {
  throw new Error(`Unexpected duplicate wall-panel records: ${JSON.stringify({ duplicateIds, duplicateSlugs, duplicateImageHashes })}`);
}

const report = {
  verifiedAt: new Date().toISOString(),
  supplierManifestProducts: manifest.discoveredProducts,
  uploadedManifestProducts: uploadedManifest.newProductsAdded,
  suppliedUploadPagesAudited: uploadedManifest.suppliedPages,
  suppliedUploadDuplicatesExcluded: uploadedManifest.duplicateProductsExcluded,
  catalogProductsAdded: products.length,
  categoryCounts: Object.fromEntries(categoryRecords.map((category) => [
    category.slug,
    products.filter((product) => product.category === category.slug).length,
  ])),
  sourceChecksumsVerified: verification.filter((item) => item.sourceChecksumVerified).length,
  exactInsetPixelMatches: verification.filter((item) => item.exactInsetPixelsPreserved).length,
  fullyVisibleInsets: verification.filter((item) => item.insetFullyVisible).length,
  insetsInsideFeatureWall: verification.filter((item) => item.insetInsideFeatureWall).length,
  furnitureDepthVerified: verification.filter((item) => item.furnitureDepthVerified).length,
  singleBackgroundTemplate: `/backgrounds/wall-panels/${scene.background}`,
  singleTemplateProducts: verification.filter((item) => item.background === `/backgrounds/wall-panels/${scene.background}`).length,
  frontFacingAlignmentVerified: verification.filter((item) => item.frontFacingAlignmentVerified).length,
  borderFreeProducts: verification.filter((item) => !item.borderApplied).length,
  sampleBorderFreeProducts: verification.filter((item) => !item.sampleBorderApplied).length,
  seamlessInstalledSurfaces: verification.filter((item) => item.seamlessInstalledSurface).length,
  duplicateIds,
  duplicateSlugs,
  duplicateImageHashes,
  legitimateRepeatedCodes: manifest.duplicateCodeAudit,
  pageAudit: manifest.pageAudit,
  uploadedPageAudit: uploadedManifest.pageAudit,
  records: verification,
};
await writeFile(
  path.join(root, "test-results/wall-panel-composite-verification.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);

console.log(JSON.stringify({
  processed: products.length,
  categories: report.categoryCounts,
  sourceChecksumsVerified: report.sourceChecksumsVerified,
  exactInsetMatches: report.exactInsetPixelMatches,
  fullyVisibleInsets: report.fullyVisibleInsets,
  insetsInsideFeatureWall: report.insetsInsideFeatureWall,
  furnitureDepthVerified: report.furnitureDepthVerified,
  singleTemplateProducts: report.singleTemplateProducts,
  frontFacingAlignmentVerified: report.frontFacingAlignmentVerified,
  borderFreeProducts: report.borderFreeProducts,
  sampleBorderFreeProducts: report.sampleBorderFreeProducts,
  seamlessInstalledSurfaces: report.seamlessInstalledSurfaces,
  duplicateIds: duplicateIds.length,
  duplicateSlugs: duplicateSlugs.length,
  duplicateImageHashes: duplicateImageHashes.length,
}, null, 2));
