import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const requestedCodes = new Set(
  (process.argv.find((argument) => argument.startsWith("--codes="))?.slice(8) ?? "")
    .split(",")
    .filter(Boolean),
);
const products = catalog.products.filter(
  (product) => product.family === "armored" && /^a\d{3}$/.test(product.id),
).filter((product) => requestedCodes.size === 0 || requestedCodes.has(product.code));

const targetWidth = 1200;
const targetHeight = 1500;
const report = [];

function strongestVerticalEdge(data, width, height, fromRatio, toRatio) {
  const yStart = Math.round(height * 0.08);
  const yEnd = Math.round(height * 0.92);
  const xStart = Math.max(2, Math.round(width * fromRatio));
  const xEnd = Math.min(width - 2, Math.round(width * toRatio));
  let best = { x: xStart, score: -Infinity };

  for (let x = xStart; x <= xEnd; x += 1) {
    let score = 0;
    for (let y = yStart; y < yEnd; y += 2) {
      const offset = y * width + x;
      score += Math.abs(data[offset + 1] - data[offset - 1]);
    }
    if (score > best.score) best = { x, score };
  }
  return best;
}

async function normalizeProduct(product) {
  const filename = `${product.id}-${product.code.toLowerCase()}-elmelegi-restored-v3.webp`;
  const outputPath = path.join(root, "public/catalog/branded", filename);
  const source = await sharp(outputPath).rotate().toBuffer();
  const metadata = await sharp(source).metadata();

  if (metadata.width === targetWidth && metadata.height === targetHeight) {
    return { code: product.code, mode: "already-normalized", width: targetWidth, height: targetHeight };
  }

  const sourceRatio = metadata.width / metadata.height;
  if (Math.abs(sourceRatio - targetWidth / targetHeight) < 0.012) {
    const normalized = await sharp(source)
      .resize(targetWidth, targetHeight, { fit: "fill", kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 92, effort: 6 })
      .toBuffer();
    await writeFile(outputPath, normalized);
    return {
      code: product.code,
      mode: "proportional-resize",
      input: `${metadata.width}x${metadata.height}`,
      width: targetWidth,
      height: targetHeight,
    };
  }

  const heightNormalized = await sharp(source)
    .resize({ height: targetHeight, fit: "inside", withoutEnlargement: false, kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 94, effort: 6 })
    .toBuffer();
  const heightMetadata = await sharp(heightNormalized).metadata();
  const grayscale = await sharp(heightNormalized).greyscale().raw().toBuffer({ resolveWithObject: true });
  const width = heightMetadata.width;
  const leftEdge = strongestVerticalEdge(grayscale.data, width, targetHeight, 0.05, 0.28);
  const rightEdge = strongestVerticalEdge(grayscale.data, width, targetHeight, 0.72, 0.95);

  if (rightEdge.x - leftEdge.x < width * 0.48) {
    throw new Error(`${product.code}: detected frame is too narrow (${leftEdge.x}..${rightEdge.x} of ${width})`);
  }

  const centerWidth = rightEdge.x - leftEdge.x + 1;
  const remaining = targetWidth - centerWidth;
  if (remaining < 2) {
    throw new Error(`${product.code}: central door assembly exceeds target width`);
  }

  const originalLeft = leftEdge.x;
  const originalRight = width - rightEdge.x - 1;
  const sideTotal = Math.max(1, originalLeft + originalRight);
  let targetLeft = Math.round(remaining * (originalLeft / sideTotal));
  targetLeft = Math.max(1, Math.min(remaining - 1, targetLeft));
  const targetRight = remaining - targetLeft;

  const left = await sharp(heightNormalized)
    .extract({ left: 0, top: 0, width: originalLeft, height: targetHeight })
    .resize(targetLeft, targetHeight, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .toBuffer();
  const center = await sharp(heightNormalized)
    .extract({ left: leftEdge.x, top: 0, width: centerWidth, height: targetHeight })
    .toBuffer();
  const right = await sharp(heightNormalized)
    .extract({ left: rightEdge.x + 1, top: 0, width: originalRight, height: targetHeight })
    .resize(targetRight, targetHeight, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .toBuffer();

  const normalized = await sharp({
    create: { width: targetWidth, height: targetHeight, channels: 3, background: "#ece8e1" },
  })
    .composite([
      { input: left, left: 0, top: 0 },
      { input: center, left: targetLeft, top: 0 },
      { input: right, left: targetLeft + centerWidth, top: 0 },
    ])
    .webp({ quality: 92, effort: 6 })
    .toBuffer();

  await writeFile(outputPath, normalized);
  return {
    code: product.code,
    mode: "room-side-extension",
    input: `${metadata.width}x${metadata.height}`,
    heightNormalized: `${width}x${targetHeight}`,
    detectedFrame: { left: leftEdge.x, right: rightEdge.x },
    preservedDoorAssemblyWidth: centerWidth,
    outputRoomWidths: { left: targetLeft, right: targetRight },
    width: targetWidth,
    height: targetHeight,
  };
}

for (const product of products) {
  report.push(await normalizeProduct(product));
}

await writeFile(
  path.join(root, "test-results/armored-door-normalization-audit.json"),
  `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    products: report.length,
    target: `${targetWidth}x${targetHeight}`,
    method: "The complete door assembly is preserved at its natural proportions; only room regions outside the detected outer frame are extended.",
    records: report,
  }, null, 2)}\n`,
);

console.log(JSON.stringify({ normalized: report.length, records: report }, null, 2));
