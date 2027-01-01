import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import https from "node:https";
import sharp from "sharp";

const root = process.cwd();
const sourceRoot = "https://elsalam-decoration.com";
const categories = [
  { family: "armored", slug: "turkish-armored-doors", source: "/en/products/17/13/Armored-Doors/Turkish-Armored-Doors", en: "Turkish Armored Doors", ar: "أبواب مصفحة تركي" },
  { family: "interior", slug: "cpl-interior-doors", source: "/en/products/10/10/Interior-Doors/CPL", en: "CPL Interior Doors", ar: "أبواب داخلية CPL" },
  { family: "interior", slug: "melamine-interior-doors", source: "/en/products/11/10/Interior-Doors/Melamine", en: "Melamine Interior Doors", ar: "أبواب داخلية ميلامين" },
  { family: "interior", slug: "pvc-interior-doors", source: "/en/products/12/10/Interior-Doors/PVC", en: "PVC Interior Doors", ar: "أبواب داخلية PVC" },
  { family: "flooring", slug: "agt-flooring", source: "/en/products/18/11/Laminate-flooring/AGT", en: "AGT Flooring", ar: "أرضيات AGT" },
  { family: "flooring", slug: "classen-flooring", source: "/en/products/19/11/Laminate-flooring/CLASSEN", en: "CLASSEN Flooring", ar: "أرضيات CLASSEN" },
  { family: "flooring", slug: "camsan-flooring", source: "/en/products/20/11/Laminate-flooring/Camsan", en: "Camsan Flooring", ar: "أرضيات Camsan" },
  { family: "flooring", slug: "terraclick-flooring", source: "/en/products/21/11/Laminate-flooring/TerraClick", en: "TerraClick Flooring", ar: "أرضيات TerraClick" },
  { family: "flooring", slug: "varioclic-flooring", source: "/en/products/22/11/Laminate-flooring/VarioClic", en: "VarioClic Flooring", ar: "أرضيات VarioClic" },
];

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

function requestBuffer(url, referer = `${sourceRoot}/en/`) {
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
        reject(new Error(`Request failed ${response.statusCode}: ${url}`));
        return;
      }
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve(Buffer.concat(chunks)));
    }).on("error", reject);
  });
}

async function requestText(url) {
  return (await requestBuffer(url)).toString("utf8");
}

function canonicalImage(source) {
  const normalized = source.replace("/en/../", "/").replace(/^\.\.\//, "/");
  return new URL(normalized, sourceRoot).toString();
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function parseProducts(html) {
  const cards = html.split(/itemscope itemtype="https:\/\/schema\.org\/Product"/i).slice(1);
  const products = [];
  for (const card of cards) {
    const href = card.match(/href="(https:\/\/elsalam-decoration\.com\/en\/product\/([0-9]+)\/[^"?#]+)"/i);
    const image = card.match(/<img[^>]+src="([^"]*\/img\/products\/[^"]+)"[^>]*itemprop="image"/i);
    const title = card.match(/class="car__item__title[^"']*"[^>]*itemprop="name"[^>]*>([\s\S]*?)<\/div>/i);
    const code = card.match(/Code\s*:\s*([^<]+)/i);
    if (!href || !image || !title) continue;
    products.push({
      sourceId: href[2],
      detailUrl: href[1],
      sourceImage: canonicalImage(image[1]),
      sourceName: decode(title[1]),
      code: decode(code?.[1] || title[1]),
    });
  }
  return [...new Map(products.map((item) => [item.sourceId, item])).values()];
}

async function productDetails(product) {
  const html = await requestText(product.detailUrl);
  const description = html.match(/class=['"]data_desc['"][^>]*itemprop=['"]description_en['"][^>]*>([\s\S]*?)<\/div>/i);
  const largeImage = html.match(/src=['"]([^'"]*\/img\/products\/[^'"]+_1200\.webp)['"]/i);
  return {
    description: decode(description?.[1] || ""),
    sourceImage: largeImage ? canonicalImage(largeImage[1]) : product.sourceImage,
  };
}

async function createBrandedImage(inputPath, outputPath, family) {
  const input = sharp(inputPath);
  const metadata = await input.metadata();
  let image = input;
  if (family === "flooring") {
    image = image.extract({ left: 0, top: 0, width: metadata.width, height: Math.max(1, Math.round(metadata.height * 0.60)) });
  } else if (family === "interior") {
    // The source files place a supplier watermark across the bottom edge. Crop
    // only that marked edge while preserving the photographed door unchanged.
    image = image.extract({ left: 0, top: 0, width: metadata.width, height: Math.max(1, Math.round(metadata.height * 0.86)) });
  }
  const logo = await sharp(path.join(root, "public/brand/elmelegi-mark.png"))
    .resize({ width: 112, height: 112, fit: "contain" })
    .png()
    .toBuffer();
  const photo = await image
    .resize({ width: 1080, height: 1320, fit: "contain", background: "#ece5da" })
    .webp({ quality: 94 })
    .toBuffer();
  await sharp({ create: { width: 1200, height: 1500, channels: 4, background: "#171513" } })
    .composite([
      { input: photo, left: 60, top: 60 },
      { input: logo, left: 1028, top: 1352 },
    ])
    .webp({ quality: 92 })
    .toFile(outputPath);
}

const originalDir = path.join(root, "data/source-images");
const brandedDir = path.join(root, "public/catalog/branded");
const dataDir = path.join(root, "data");
await Promise.all([mkdir(originalDir, { recursive: true }), mkdir(brandedDir, { recursive: true }), mkdir(dataDir, { recursive: true })]);

const manifest = [];
for (const category of categories) {
  const categoryUrl = new URL(category.source, sourceRoot).toString();
  const categoryHtml = await requestText(categoryUrl);
  const parsed = parseProducts(categoryHtml);
  for (const product of parsed) {
    const detail = await productDetails(product);
    const imageBuffer = await requestBuffer(detail.sourceImage, product.detailUrl);
    const extension = detail.sourceImage.includes(".webp") ? "webp" : "jpg";
    const originalName = `${product.sourceId}.${extension}`;
    const brandedName = `${product.sourceId}-elmelegi.webp`;
    const originalPath = path.join(originalDir, originalName);
    const brandedPath = path.join(brandedDir, brandedName);
    await writeFile(originalPath, imageBuffer);
    await createBrandedImage(originalPath, brandedPath, category.family);
    const slugBase = slugify(`${category.slug}-${product.sourceName || product.code}`) || `${category.slug}-${product.sourceId}`;
    manifest.push({
      id: product.sourceId,
      slug: `${slugBase}-${product.sourceId}`,
      family: category.family,
      category: category.slug,
      categoryName: { ar: category.ar, en: category.en },
      name: { ar: product.sourceName, en: product.sourceName },
      code: product.code,
      description: { ar: category.ar, en: detail.description || category.en },
      image: `/catalog/branded/${brandedName}`,
      originalImage: `data/source-images/${originalName}`,
      sourceUrl: product.detailUrl,
      sourceImageUrl: detail.sourceImage,
      sourceSha256: createHash("sha256").update(imageBuffer).digest("hex"),
    });
  }
  process.stdout.write(`${category.slug}: ${parsed.length}\n`);
}

const unique = [...new Map(manifest.map((item) => [item.id, item])).values()];
await writeFile(path.join(dataDir, "catalog.json"), `${JSON.stringify({ generatedAt: new Date().toISOString(), categories, products: unique }, null, 2)}\n`);
process.stdout.write(`TOTAL_PRODUCTS=${unique.length}\n`);
