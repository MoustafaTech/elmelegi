import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const doors = catalog.products.filter((product) => product.family === "armored" || product.family === "interior");

async function readPixels(filePath) {
  return sharp(filePath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}

function rectangularSeamScore({ data, info }, placement) {
  const channels = info.channels;
  const pixel = (x, y, channel) => data[(y * info.width + x) * channels + channel];
  const difference = (x1, y1, x2, y2) => {
    let total = 0;
    for (let channel = 0; channel < 3; channel += 1) {
      total += Math.abs(pixel(x1, y1, channel) - pixel(x2, y2, channel));
    }
    return total / 3;
  };

  const left = Math.max(1, placement.left);
  const right = Math.min(info.width - 2, placement.left + placement.width - 1);
  const top = Math.max(1, placement.top);
  const bottom = Math.min(info.height - 2, placement.top + placement.height - 1);
  let total = 0;
  let samples = 0;

  for (let y = top + 10; y < bottom - 10; y += 1) {
    total += difference(left - 1, y, left + 1, y);
    total += difference(right - 1, y, right + 1, y);
    samples += 2;
  }
  for (let x = left + 10; x < right - 10; x += 1) {
    total += difference(x, top - 1, x, top + 1);
    total += difference(x, bottom - 1, x, bottom + 1);
    samples += 2;
  }

  return total / samples;
}

const records = [];
for (const product of doors) {
  const placement = product.composite?.placement;
  if (!placement) throw new Error(`Missing prior composite placement for ${product.slug}`);

  const previousPath = path.join(root, "public/catalog/branded", `${product.id}-elmelegi-v2.webp`);
  const currentPath = path.join(root, "public", product.image);
  const [previous, current, metadata] = await Promise.all([
    readPixels(previousPath),
    readPixels(currentPath),
    sharp(currentPath).metadata(),
  ]);
  const previousSeamScore = rectangularSeamScore(previous, placement);
  const currentSeamScore = rectangularSeamScore(current, placement);
  const seamReductionPercent = ((previousSeamScore - currentSeamScore) / previousSeamScore) * 100;
  const seamPass = currentSeamScore < 25 && seamReductionPercent >= 50;

  records.push({
    id: product.id,
    slug: product.slug,
    image: product.image,
    width: metadata.width,
    height: metadata.height,
    format: metadata.format,
    previousSeamScore: Number(previousSeamScore.toFixed(2)),
    currentSeamScore: Number(currentSeamScore.toFixed(2)),
    seamReductionPercent: Number(seamReductionPercent.toFixed(1)),
    seamPass,
  });
}

const report = {
  generatedAt: new Date().toISOString(),
  method: "Four-edge RGB discontinuity measured at the former rectangular composite boundary",
  thresholds: { maximumCurrentSeamScore: 25, minimumReductionPercent: 50 },
  totalDoors: records.length,
  passedDoors: records.filter((record) => record.seamPass).length,
  minimumSeamReductionPercent: Math.min(...records.map((record) => record.seamReductionPercent)),
  maximumCurrentSeamScore: Math.max(...records.map((record) => record.currentSeamScore)),
  records,
};

await mkdir(path.join(root, "test-results"), { recursive: true });
await writeFile(
  path.join(root, "test-results/door-integration-verification.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);

if (report.passedDoors !== report.totalDoors) {
  const failures = records.filter((record) => !record.seamPass).map((record) => record.slug).join(", ");
  throw new Error(`Door integration verification failed: ${failures}`);
}

console.log(`Verified ${report.passedDoors}/${report.totalDoors} door images`);
console.log(`Minimum seam reduction: ${report.minimumSeamReductionPercent}%`);
console.log(`Maximum remaining seam score: ${report.maximumCurrentSeamScore}`);
