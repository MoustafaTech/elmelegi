import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalogPath = path.join(root, "data/catalog.json");
const sourceDirectory = path.join(root, "data/source-images");
const category = {
  family: "flooring",
  slug: "agt-flooring",
  en: "AGT Flooring",
  ar: "أرضيات AGT",
};

// The supplier catalogue paginates AGT after 24 records. These are the exact
// 23 records returned by page two, in source order.
const pageTwoProducts = [
  ["57", "Talya", "508", "-Talya", "49_68c176b8f127a"],
  ["56", "Selge", "504", "-Selge", "48_68c1767bba3c2"],
  ["55", "Trend oak", "501", "-Trend-oak", "47_68c1763d3260f"],
  ["54", "Teos", "230", "-Teos", "46_68c175ba12642"],
  ["53", "Termessos", "229", "-Termessos", "45_68c1757bc4f94"],
  ["52", "Patrica", "228", "-Patrica", "44_68c175350b510"],
  ["51", "Patara", "214", "-Patara", "43_68c174f6f014e"],
  ["50", "Limppos oak", "208", "-Limppos-oak", "42_68c174bc34ce6"],
  ["49", "Silyon oak", "206", "-Silyon-oak", "41_68c1746ee0518"],
  ["48", "Natura oak", "204", "-Natura-oak", "40_68c1741d62ef2"],
  ["47", "Siraz oak", "200", "-Siraz-oak", "39_68c173cf77e16"],
  ["46", "Gardenia", "109", "-Gardenia", "38_68c172806739e"],
  ["45", "Daphne", "108", "-Daphne", "37_68c1723434827"],
  ["44", "Frezya", "105", "-Frezya", "36_68c171a8b1db5"],
  ["43", "Faba", "809", "-Faba", "35_68c170a306fab"],
  ["42", "Vega", "808", "-Vega", "34_68c17067c854f"],
  ["41", "Astera", "807", "-Astera", "33_68c16fcd01be7"],
  ["40", "Perle", "806", "-Perle", "32_68c16f83af5fb"],
  ["39", "Molette", "805", "--Molette", "31_68c16f4682e82"],
  ["38", "Albana", "804", "-Albana", "30_68c16f06a40bb"],
  ["37", "pigato", "803", "pigato", "29_68c16eb7c82e9"],
  ["36", "kaleo", "802", "-kaleo", "28_68c16e7cc145a"],
  ["35", "anita", "801", "-anita", "28_68c16dc13671e"],
].map(([id, name, code, sourceSlug, imageStem]) => ({ id, name, code, sourceSlug, imageStem }));

function requestBuffer(url, referer = "https://elsalam-decoration.com/en/") {
  return new Promise((resolve, reject) => {
    https.get(url, {
      rejectUnauthorized: false,
      headers: { "user-agent": "Mozilla/5.0", referer },
    }, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        resolve(requestBuffer(new URL(response.headers.location, url).toString(), referer));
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

function decode(value = "") {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

await mkdir(sourceDirectory, { recursive: true });
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const existingIds = new Set(catalog.products.map((product) => product.id));
const additions = [];

for (const product of pageTwoProducts) {
  if (existingIds.has(product.id)) continue;

  const sourceUrl = `https://elsalam-decoration.com/en/product/${product.id}/${product.sourceSlug}`;
  const sourceImageUrl = `https://elsalam-decoration.com/img/products/${product.imageStem}_1200.webp`;
  const [detailBuffer, imageBuffer] = await Promise.all([
    requestBuffer(sourceUrl),
    requestBuffer(sourceImageUrl, sourceUrl),
  ]);
  const detailHtml = detailBuffer.toString("utf8");
  const descriptionMatch = detailHtml.match(/class=['"]data_desc['"][^>]*itemprop=['"]description_en['"][^>]*>([\s\S]*?)<\/div>/i);
  const sourceFilename = `${product.id}.webp`;
  const sourcePath = path.join(sourceDirectory, sourceFilename);
  const metadata = await sharp(imageBuffer).metadata();

  if (metadata.width !== 1200 || metadata.height < 1200) {
    throw new Error(`Unexpected source dimensions for ${product.id}: ${metadata.width}x${metadata.height}`);
  }
  if (!detailHtml.includes(`${product.imageStem}_1200.webp`)) {
    throw new Error(`Product ${product.id} does not link to its recorded source image`);
  }

  await writeFile(sourcePath, imageBuffer);
  additions.push({
    id: product.id,
    slug: `${slugify(`${category.slug}-${product.name}`)}-${product.id}`,
    family: category.family,
    category: category.slug,
    categoryName: { ar: category.ar, en: category.en },
    name: { ar: product.name, en: product.name },
    code: product.code,
    description: {
      ar: category.ar,
      en: decode(descriptionMatch?.[1] || category.en),
    },
    image: `/catalog/branded/${product.id}-elmelegi-v3.webp`,
    originalImage: `data/source-images/${sourceFilename}`,
    sourceUrl,
    sourceImageUrl,
    sourceSha256: createHash("sha256").update(imageBuffer).digest("hex"),
  });
  process.stdout.write(`${product.id} ${product.name}\n`);
}

if (additions.length) {
  const lastAgtIndex = catalog.products.findLastIndex((product) => product.category === category.slug);
  catalog.products.splice(lastAgtIndex + 1, 0, ...additions);
  catalog.generatedAt = new Date().toISOString();
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
}

const agtProducts = catalog.products.filter((product) => product.category === category.slug);
if (agtProducts.length !== 47) throw new Error(`Expected 47 AGT products, found ${agtProducts.length}`);
console.log(JSON.stringify({ added: additions.length, totalAgtProducts: agtProducts.length }, null, 2));
