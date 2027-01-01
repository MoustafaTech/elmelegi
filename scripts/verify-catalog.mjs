import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const failures = [];
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function requestBuffer(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { rejectUnauthorized: false, headers: { "user-agent": "Mozilla/5.0", referer: "https://elsalam-decoration.com/en/" } }, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        resolve(requestBuffer(new URL(response.headers.location, url).toString()));
        return;
      }
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`HTTP ${response.statusCode}: ${url}`));
        return;
      }
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve(Buffer.concat(chunks)));
    }).on("error", reject);
  });
}

function plain(value) {
  return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

function canonicalName(value) {
  return plain(value).toLowerCase().replace(/[^a-z0-9]+/g, "");
}

if (catalog.products.length !== 113) failures.push(`Expected 113 products, found ${catalog.products.length}`);
for (const key of ["id", "slug", "sourceUrl", "sourceImageUrl"]) {
  if (new Set(catalog.products.map((product) => product[key])).size !== catalog.products.length) failures.push(`Duplicate ${key}`);
}

let localSourceMatches = 0;
let remoteSourceMatches = 0;
let sourceRecordMatches = 0;
let brandedImageChecks = 0;

async function verifyProduct(product) {
  try {
    const localPath = path.join(root, product.originalImage);
    const local = await readFile(localPath);
    if (sha256(local) !== product.sourceSha256) throw new Error("local source hash mismatch");
    localSourceMatches += 1;

    const remote = await requestBuffer(product.sourceImageUrl);
    if (sha256(remote) !== product.sourceSha256) throw new Error("remote source hash mismatch");
    remoteSourceMatches += 1;

    const detail = (await requestBuffer(product.sourceUrl)).toString("utf8");
    const nameMatch = detail.match(/<title>[\s\S]*?-\s*([^<]+)<\/title>/i) || detail.match(/product_title=["']\s*([^"']+?)\s*["']/i);
    if (!nameMatch || canonicalName(nameMatch[1]) !== canonicalName(product.name.en)) throw new Error(`product name mismatch: ${plain(nameMatch?.[1] || "missing")}`);
    if (!detail.includes(new URL(product.sourceImageUrl).pathname.split("/").pop())) throw new Error("source image is not linked from product record");
    sourceRecordMatches += 1;

    const brandedPath = path.join(root, "public", product.image);
    await access(brandedPath);
    const metadata = await sharp(brandedPath).metadata();
    if (metadata.width !== 1200 || metadata.height !== 1500 || metadata.format !== "webp") throw new Error("branded image output mismatch");
    brandedImageChecks += 1;
  } catch (error) {
    failures.push(`${product.id} ${product.name.en}: ${error.message}`);
  }
}

for (let index = 0; index < catalog.products.length; index += 6) {
  await Promise.all(catalog.products.slice(index, index + 6).map(verifyProduct));
}

const report = {
  verifiedAt: new Date().toISOString(),
  totalProducts: catalog.products.length,
  uniqueProductRecords: new Set(catalog.products.map((product) => product.id)).size,
  localSourceHashMatches: localSourceMatches,
  remoteSourceHashMatches: remoteSourceMatches,
  sourceNameAndImageMatches: sourceRecordMatches,
  brandedImageChecks,
  productPagesPerLanguage: catalog.products.length,
  localizedProductPages: catalog.products.length * 2,
  failures,
};

await mkdir(path.join(root, "test-results"), { recursive: true });
await writeFile(path.join(root, "test-results/catalog-verification.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
