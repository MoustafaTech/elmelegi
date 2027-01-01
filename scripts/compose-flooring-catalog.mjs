import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalogPath = path.join(root, "data/catalog.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const onlyId = process.env.ONLY_ID || "";
const width = 1200;
const height = 1500;
const sampleCrop = { left: 698, top: 701, width: 427, height: 577 };
const samplePlacement = { left: 840, top: 980, width: 300, height: 405 };

const settings = {
  "agt-flooring": [
    { background: "agt-room-a.png", floorStart: 620 },
    { background: "agt-room-b.png", floorStart: 625 },
  ],
  "classen-flooring": [
    { background: "classen-room-a.png", floorStart: 660 },
    { background: "classen-room-b.png", floorStart: 690 },
  ],
  "terraclick-flooring": [
    { background: "terraclick-room-a.png", floorStart: 685 },
    { background: "terraclick-room-b.png", floorStart: 675 },
  ],
  "varioclic-flooring": [
    { background: "varioclic-room-a.png", floorStart: 590 },
    { background: "varioclic-room-b.png", floorStart: 650 },
  ],
  "spc-flooring": [
    { background: "agt-room-b.png", floorStart: 625 },
    { background: "varioclic-room-a.png", floorStart: 590 },
  ],
};

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const clamp = (value, min = 0, max = 255) => Math.max(min, Math.min(max, value));
const escapeXml = (value) => String(value).replace(/[<>&"']/g, (character) => ({
  "<": "&lt;",
  ">": "&gt;",
  "&": "&amp;",
  '"': "&quot;",
  "'": "&apos;",
})[character]);

function wrappedCoordinate(value, size) {
  return Math.floor(((value % size) + size) % size);
}

function mirroredCoordinate(value, size) {
  const tile = Math.floor(value / size);
  const offset = ((value % size) + size) % size;
  return tile % 2 === 0 ? Math.floor(offset) : Math.max(0, size - 1 - Math.floor(offset));
}

async function buildFloorScene(backgroundPath, textureBuffer, floorStart) {
  const background = await sharp(backgroundPath)
    .resize({ width, height, fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer();
  const textureMetadata = await sharp(textureBuffer).metadata();
  const insetX = textureMetadata.width > 32 ? Math.min(8, Math.floor((textureMetadata.width - 1) / 4)) : 0;
  const insetY = textureMetadata.height > 16 ? Math.min(4, Math.floor((textureMetadata.height - 1) / 4)) : 0;
  const { data: texture, info: textureInfo } = await sharp(textureBuffer)
    .extract({
      left: insetX,
      top: insetY,
      width: Math.max(1, textureMetadata.width - insetX * 2),
      height: Math.max(1, textureMetadata.height - insetY * 2),
    })
    .resize({ width: 512, height: 692, fit: "fill", kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const scene = Buffer.from(background);

  let lightTotal = 0;
  let lightSamples = 0;
  for (let y = floorStart; y < height; y += 16) {
    for (let x = 0; x < width; x += 16) {
      const index = (y * width + x) * 3;
      lightTotal += background[index] * 0.2126 + background[index + 1] * 0.7152 + background[index + 2] * 0.0722;
      lightSamples += 1;
    }
  }
  const averageLight = lightTotal / lightSamples;
  const vanishingPointX = width * 0.51;
  const horizontalPerspective = 720;
  const depthPerspective = textureInfo.height * 700;

  for (let y = floorStart; y < height; y += 1) {
    const progress = (y - floorStart) / Math.max(1, height - floorStart - 1);
    const distanceFromHorizon = Math.max(10, y - floorStart + 10);
    const textureY = depthPerspective / distanceFromHorizon;
    const fade = Math.min(1, progress / 0.075);

    for (let x = 0; x < width; x += 1) {
      // Pinhole projection of a flat floor plane. Constant texture-X lines
      // converge as straight lines at the horizon instead of bending.
      const textureX = ((x - vanishingPointX) * horizontalPerspective) / distanceFromHorizon;
      const sourceX = wrappedCoordinate(textureX, textureInfo.width);
      const sourceY = mirroredCoordinate(textureY, textureInfo.height);
      const textureIndex = (sourceY * textureInfo.width + sourceX) * 3;
      const outputIndex = (y * width + x) * 3;
      const backgroundLight = background[outputIndex] * 0.2126 + background[outputIndex + 1] * 0.7152 + background[outputIndex + 2] * 0.0722;
      const lightModulation = clamp(0.96 + ((backgroundLight - averageLight) / 255) * 0.42, 0.72, 1.18);
      const distanceShade = 0.86 + progress * 0.14;
      const alpha = 0.94 * fade;

      for (let channel = 0; channel < 3; channel += 1) {
        const flooring = clamp(texture[textureIndex + channel] * lightModulation * distanceShade);
        scene[outputIndex + channel] = Math.round(flooring * alpha + background[outputIndex + channel] * (1 - alpha));
      }
    }
  }

  return sharp(scene, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

const outputDir = path.join(root, "public/catalog/branded");
await mkdir(outputDir, { recursive: true });
const logo = await sharp(path.join(root, "public/brand/elmelegi-mark.png"))
  .resize({ width: 92, height: 92, fit: "contain" })
  .png()
  .toBuffer();

const flooringProducts = catalog.products.filter((product) => product.family === "flooring");
const categoryIndices = new Map();
const verification = [];

for (const product of flooringProducts) {
  if (onlyId && product.id !== onlyId) continue;
  const positionInCategory = categoryIndices.get(product.category) || 0;
  categoryIndices.set(product.category, positionInCategory + 1);
  const variants = settings[product.category];
  if (!variants) throw new Error(`Missing flooring settings for ${product.category}`);
  const setting = variants[positionInCategory % variants.length];
  const sourcePath = path.join(root, product.originalImage);
  const backgroundPath = path.join(root, "public/backgrounds/flooring", setting.background);

  const productSampleCrop = product.sourceSampleCrop || sampleCrop;
  const exactSample = await sharp(sourcePath).extract(productSampleCrop).removeAlpha().png().toBuffer();
  const placedSample = await sharp(exactSample)
    .resize({ width: samplePlacement.width, height: samplePlacement.height, fit: "fill", kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .png()
    .toBuffer();
  const scene = await buildFloorScene(backgroundPath, exactSample, setting.floorStart);
  const sampleShadow = await sharp({
    create: {
      width: samplePlacement.width + 36,
      height: samplePlacement.height + 36,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0.45 },
    },
  }).blur(18).png().toBuffer();
  const sampleMount = await sharp({
    create: {
      width: samplePlacement.width + 18,
      height: samplePlacement.height + 18,
      channels: 4,
      background: { r: 248, g: 244, b: 235, alpha: 1 },
    },
  }).png().toBuffer();
  const codeCard = Buffer.from(`<svg width="430" height="122" xmlns="http://www.w3.org/2000/svg">
    <rect width="430" height="122" fill="#11110f" fill-opacity="0.92"/>
    <text x="26" y="40" fill="#e8b66f" font-family="Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="2">ELMELEGI FLOORING</text>
    <text x="26" y="91" fill="#fffdfa" font-family="Arial, sans-serif" font-size="38" font-weight="800">${escapeXml(product.code)}</text>
  </svg>`);

  const outputName = `${product.id}-elmelegi-v3.webp`;
  const outputPath = path.join(outputDir, outputName);
  await sharp(scene)
    .composite([
      { input: codeCard, left: 46, top: 44 },
      { input: sampleShadow, left: samplePlacement.left - 18, top: samplePlacement.top - 8 },
      { input: sampleMount, left: samplePlacement.left - 9, top: samplePlacement.top - 9 },
      { input: placedSample, left: samplePlacement.left, top: samplePlacement.top },
      { input: logo, left: 52, top: 1356 },
    ])
    .webp({ lossless: true, effort: 6 })
    .toFile(outputPath);

  const expectedSampleRaw = await sharp(placedSample).removeAlpha().raw().toBuffer();
  const actualSampleRaw = await sharp(outputPath)
    .extract(samplePlacement)
    .removeAlpha()
    .raw()
    .toBuffer();
  const expectedSampleHash = sha256(expectedSampleRaw);
  const actualSampleHash = sha256(actualSampleRaw);
  const samplePreserved = expectedSampleHash === actualSampleHash;
  const sampleFullyVisible = (
    samplePlacement.left >= 0
    && samplePlacement.top >= 0
    && samplePlacement.left + samplePlacement.width <= width
    && samplePlacement.top + samplePlacement.height <= height
  );
  if (!samplePreserved || !sampleFullyVisible) throw new Error(`Flooring sample verification failed for ${product.id}`);

  product.image = `/catalog/branded/${outputName}`;
  product.composite = {
    background: `/backgrounds/flooring/${setting.background}`,
    floorStart: setting.floorStart,
    sampleCrop: productSampleCrop,
    samplePlacement,
    exactSamplePixelHash: expectedSampleHash,
  };
  verification.push({
    id: product.id,
    code: product.code,
    category: product.category,
    output: product.image,
    background: product.composite.background,
    exactSamplePixelsPreserved: samplePreserved,
    sampleFullyVisible,
    samplePixelHash: expectedSampleHash,
  });
}

if (!onlyId) {
  catalog.generatedAt = new Date().toISOString();
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
  await mkdir(path.join(root, "test-results"), { recursive: true });
  await writeFile(
    path.join(root, "test-results/flooring-composite-verification.json"),
    `${JSON.stringify({
      verifiedAt: new Date().toISOString(),
      totalFlooringProducts: verification.length,
      exactSamplePixelMatches: verification.filter((item) => item.exactSamplePixelsPreserved).length,
      fullyVisibleSamples: verification.filter((item) => item.sampleFullyVisible).length,
      records: verification,
    }, null, 2)}\n`,
  );
}

console.log(JSON.stringify({
  processed: verification.length,
  exactSampleMatches: verification.filter((item) => item.exactSamplePixelsPreserved).length,
  fullyVisibleSamples: verification.filter((item) => item.sampleFullyVisible).length,
  products: verification.map((item) => item.id),
}, null, 2));
