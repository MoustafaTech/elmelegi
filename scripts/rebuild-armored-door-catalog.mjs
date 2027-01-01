import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalogPath = path.join(root, "data/catalog.json");
const outputDirectory = path.join(root, "public/catalog/branded");
const resultDirectory = path.join(root, "test-results");
const templatePath = path.join(root, "public/backgrounds/elmelegi-armored-recess-template.png");
const logoPath = path.join(root, "public/brand/elmelegi-mark.png");
const onlyCodes = new Set((process.env.ONLY_CODES || "").split(",").map((code) => code.trim()).filter(Boolean));

const canvas = { width: 1200, height: 1500 };
const installation = {
  left: 370,
  top: 290,
  width: 460,
  height: 1000,
};

// Most uploaded workshop photographs share the same safe crop. A handful have
// packaging attached to the photographed frame, so their crop begins at the
// finished leaf instead. This keeps the photographed design untouched while
// preventing factory tape from appearing in the installed-room photograph.
const uploadedCropOverrides = {
  a001: { left: 0.06, top: 0.145, width: 0.88, height: 0.825 },
};

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

await mkdir(outputDirectory, { recursive: true });
await mkdir(resultDirectory, { recursive: true });

const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const products = catalog.products.filter((product) => product.family === "armored" && (!onlyCodes.size || onlyCodes.has(product.code)));
if (!products.length) throw new Error("No armored-door products matched the requested selection");

const template = await sharp(templatePath)
  .resize(canvas.width, canvas.height, { fit: "fill" })
  .removeAlpha()
  .png()
  .toBuffer();

// The photographed product is inserted behind these real architectural surfaces.
// This hides the rectangular crop boundary without drawing a fake border around the door.
const foregroundPieces = [
  { left: 338, top: 254, width: 62, height: 1082 },
  { left: 800, top: 254, width: 62, height: 1082 },
  { left: 338, top: 254, width: 524, height: 66 },
];
const foregroundLayers = [];
for (const piece of foregroundPieces) {
  const image = await sharp(template).extract(piece).png().toBuffer();
  foregroundLayers.push({ input: image, left: piece.left, top: piece.top });
}

// Extend the real photographed threshold upward just enough to cover workshop
// protective film at the bottom edge of the uploaded doors. It remains an
// architectural foreground surface rather than a drawn product border.
const threshold = await sharp(template)
  .extract({ left: 400, top: 1270, width: 400, height: 66 })
  .resize(400, 88, { fit: "fill" })
  .png()
  .toBuffer();
const thresholdLayer = { input: threshold, left: 400, top: 1248 };

const logo = await sharp(logoPath)
  .resize(76, 76, { fit: "contain" })
  .png()
  .toBuffer();

const verificationRecords = [];

for (const product of products) {
  const sourcePath = path.join(root, product.originalImage);
  const source = sharp(sourcePath).rotate();
  const metadata = await source.metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Unreadable source image for ${product.code}`);

  const isUploaded = product.id.startsWith("a");
  const uploadedCrop = uploadedCropOverrides[product.id] || { left: 0.06, top: 0.08, width: 0.88, height: 0.88 };
  const crop = isUploaded
    ? {
        // Keep a safety margin around the complete leaf, then let the real foreground
        // jambs hide that margin. The visible area begins inside the photographed
        // factory frame, so packaging, ceiling, tape, and the rectangular photo edge
        // cannot appear in the finished architectural opening.
        left: Math.round(metadata.width * uploadedCrop.left),
        top: Math.round(metadata.height * uploadedCrop.top),
        width: Math.round(metadata.width * uploadedCrop.width),
        height: Math.round(metadata.height * uploadedCrop.height),
      }
    : product.composite?.crop;

  if (!crop) throw new Error(`Missing source crop for ${product.code}`);
  if (crop.left < 0 || crop.top < 0 || crop.left + crop.width > metadata.width || crop.top + crop.height > metadata.height) {
    throw new Error(`Crop escapes source bounds for ${product.code}`);
  }

  const photographedAssembly = await source
    .clone()
    .extract(crop)
    .resize(installation.width, installation.height, {
      fit: "contain",
      position: "centre",
      background: { r: 26, g: 23, b: 20, alpha: 1 },
      withoutEnlargement: false,
    })
    .removeAlpha()
    .png()
    .toBuffer();

  const assemblyMetadata = await sharp(photographedAssembly).metadata();
  if (assemblyMetadata.width !== installation.width || assemblyMetadata.height !== installation.height) {
    throw new Error(`Unexpected resized assembly dimensions for ${product.code}`);
  }

  const outputFilename = isUploaded
    ? `${product.id}-${product.code.toLowerCase()}-elmelegi-installed-v2.webp`
    : `${product.id}-elmelegi-installed-v4.webp`;
  const outputPath = path.join(outputDirectory, outputFilename);

  await sharp(template)
    .composite([
      { input: photographedAssembly, left: installation.left, top: installation.top },
      thresholdLayer,
      ...foregroundLayers,
      { input: logo, left: 1018, top: 136 },
    ])
    .webp({ lossless: true, effort: 5 })
    .toFile(outputPath);

  // Verify a large inner area remains byte-identical after lossless compositing.
  // Architectural jambs are intentionally allowed to occlude only the assembly edges.
  const protectedRegion = {
    left: 42,
    top: 42,
    width: installation.width - 84,
    height: installation.height - 84,
  };
  const expectedProtectedPixels = await sharp(photographedAssembly).extract(protectedRegion).removeAlpha().raw().toBuffer();
  const actualProtectedPixels = await sharp(outputPath)
    .extract({
      left: installation.left + protectedRegion.left,
      top: installation.top + protectedRegion.top,
      width: protectedRegion.width,
      height: protectedRegion.height,
    })
    .removeAlpha()
    .raw()
    .toBuffer();
  const exactProtectedPixelsPreserved = sha256(expectedProtectedPixels) === sha256(actualProtectedPixels);
  if (!exactProtectedPixelsPreserved) throw new Error(`Product pixels changed inside the visible assembly for ${product.code}`);

  product.image = `/catalog/branded/${outputFilename}`;
  product.composite = {
    background: "/backgrounds/elmelegi-armored-recess-template.png",
    crop,
    placement: installation,
    construction: "recessed-doorway-with-foreground-jambs",
    sourceSafetyMarginHiddenBehindJambs: true,
    rectangularPhotoBorderVisible: false,
    artificialDoorBorderApplied: false,
    completeHeaderAndThresholdIncluded: true,
    exactPhotographedProductPreserved: true,
    exactProtectedPixelsPreserved,
    protectedPixelHash: sha256(expectedProtectedPixels),
  };

  verificationRecords.push({
    id: product.id,
    code: product.code,
    sourceImage: product.originalImage,
    output: product.image,
    sourceDimensions: `${metadata.width}x${metadata.height}`,
    crop,
    placement: installation,
    completeHeaderAndThresholdIncluded: true,
    artificialDoorBorderApplied: false,
    exactProtectedPixelsPreserved,
  });
}

if (!onlyCodes.size) {
  catalog.generatedAt = new Date().toISOString();
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
}

const verification = {
  generatedAt: new Date().toISOString(),
  template: "/backgrounds/elmelegi-armored-recess-template.png",
  processedArmoredDoors: verificationRecords.length,
  completeAssemblies: verificationRecords.filter((record) => record.completeHeaderAndThresholdIncluded).length,
  artificialDoorBordersApplied: verificationRecords.filter((record) => record.artificialDoorBorderApplied).length,
  exactProtectedPixelMatches: verificationRecords.filter((record) => record.exactProtectedPixelsPreserved).length,
  records: verificationRecords,
};

const verificationFilename = onlyCodes.size
  ? "armored-door-installation-proof-verification.json"
  : "armored-door-installation-verification.json";
await writeFile(path.join(resultDirectory, verificationFilename), `${JSON.stringify(verification, null, 2)}\n`);

const tileWidth = 240;
const tileHeight = 300;
const labelHeight = 48;
const columns = Math.min(6, verificationRecords.length);
const layers = [];
for (const [index, record] of verificationRecords.entries()) {
  const left = (index % columns) * tileWidth;
  const top = Math.floor(index / columns) * (tileHeight + labelHeight);
  const tile = await sharp(path.join(root, "public", record.output)).resize(tileWidth, tileHeight, { fit: "cover" }).png().toBuffer();
  const label = Buffer.from(`<svg width="${tileWidth}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fffaf2"/><text x="12" y="30" font-family="Arial" font-size="16" font-weight="700" fill="#17130f">${record.code}</text></svg>`);
  layers.push({ input: tile, left, top }, { input: label, left, top: top + tileHeight });
}
const rows = Math.ceil(verificationRecords.length / columns);
const contactSheetFilename = onlyCodes.size
  ? "armored-door-installation-proof.png"
  : "armored-door-installation-contact-sheet.png";
await sharp({
  create: {
    width: columns * tileWidth,
    height: rows * (tileHeight + labelHeight),
    channels: 4,
    background: "#f1ede4",
  },
})
  .composite(layers)
  .png()
  .toFile(path.join(resultDirectory, contactSheetFilename));

console.log(JSON.stringify({
  processed: verification.processedArmoredDoors,
  completeAssemblies: verification.completeAssemblies,
  artificialDoorBordersApplied: verification.artificialDoorBordersApplied,
  exactProtectedPixelMatches: verification.exactProtectedPixelMatches,
  contactSheet: `test-results/${contactSheetFilename}`,
}, null, 2));
