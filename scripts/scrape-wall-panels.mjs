import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const sourceDir = path.join(root, "data/source-images/wall-panels");
const manifestPath = path.join(root, "data/wall-panels-source-manifest.json");
const origin = "https://elsalam-decoration.com";
const userAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

const categories = [
  {
    key: "ps",
    depart: "15",
    slug: "ps-wall-panels",
    en: "PS Wall Panels",
    ar: "تجاليد حوائط PS",
    url: `${origin}/en/products/15/12/Wall-panels/PS`,
  },
  {
    key: "wpc",
    depart: "14",
    slug: "wpc-wall-panels",
    en: "WPC Wall Panels",
    ar: "تجاليد حوائط WPC",
    url: `${origin}/en/products/14/12/Wall-panels/WPC`,
  },
  {
    key: "mdf",
    depart: "13",
    slug: "mdf-wall-panels",
    en: "MDF Wall Panels",
    ar: "تجاليد حوائط MDF",
    url: `${origin}/en/products/13/12/Wall-panels/MDF`,
  },
];

function browser(...args) {
  return execFileSync("agent-browser", args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }).trim();
}

function browserEval(source) {
  const result = spawnSync("agent-browser", ["eval", "--stdin"], {
    encoding: "utf8",
    input: source,
    maxBuffer: 30 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || "agent-browser eval failed");
  const outer = JSON.parse(result.stdout.trim());
  return typeof outer === "string" ? JSON.parse(outer) : outer;
}

function parseCode(text) {
  const match = text.match(/Code\s*:\s*(.+?)(?:\s+\+\s+1\s+-\s+Buy|$)/i);
  if (!match) throw new Error(`Could not parse code from: ${text}`);
  return match[1].trim();
}

function productNameFromUrl(url) {
  const tail = decodeURIComponent(new URL(url).pathname.split("/").pop() || "Wall Panel");
  return tail.replace(/^-+/, "").replaceAll("-", " ").replace(/\s+/g, " ").trim();
}

function fullSizeImage(thumbnailUrl) {
  return thumbnailUrl.replace(/_480\.webp$/i, "_1200.webp");
}

async function download(product) {
  const target = path.join(sourceDir, `${product.categoryKey}-${product.sourceId}.webp`);
  const result = spawnSync(
    "curl",
    ["-fsSL", "--retry", "3", "-A", userAgent, "-e", product.sourceUrl, "-o", target, product.sourceImageUrl],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(`Download failed for ${product.sourceImageUrl}: ${result.stderr}`);
  const bytes = await readFile(target);
  return {
    ...product,
    originalImage: path.relative(root, target),
    sourceSha256: createHash("sha256").update(bytes).digest("hex"),
    sourceBytes: bytes.length,
  };
}

await mkdir(sourceDir, { recursive: true });
const records = [];
const pageAudit = [];

for (const category of categories) {
  browser("open", category.url);
  browser("wait", "--load", "networkidle");
  const extracted = browserEval(`
    (async () => {
      const compact = (value) => value.replace(/\\s+/g, " ").trim();
      const extract = (root) => Array.from(root.querySelectorAll('a[href*="/en/product/"]')).map((anchor) => {
        const card = anchor.closest('.col-lg-3,.col-lg-4,.col-md-4,.col-sm-6,.col-6,.product-item,.item') || anchor.parentElement?.parentElement?.parentElement;
        return {
          href: anchor.href || anchor.getAttribute('href'),
          image: anchor.querySelector('img')?.src || anchor.querySelector('img')?.getAttribute('src'),
          text: compact(card?.textContent || ''),
        };
      }).filter((value, index, all) => value.href && value.image && all.findIndex((item) => item.href === value.href) === index);

      const totalPages = Number(document.querySelector('#total_con')?.textContent || 1);
      const totalRows = Number(document.querySelector('#total_rows')?.textContent || 0);
      const pages = [{ page: 1, products: extract(document) }];
      for (let page = 2; page <= totalPages; page += 1) {
        const start = (page - 1) * 24;
        const end = page * 23;
        const body = new URLSearchParams({
          cat: '', search: '', table: 'products', start: String(start), end: String(end),
          num_rows: '24', cat_id: '', cat_name: '', comp: '', load_type: 'article', depart: '${category.depart}',
        });
        const html = await fetch('/en/load_products.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
          body,
        }).then((response) => response.text());
        const documentPage = new DOMParser().parseFromString(html, 'text/html');
        pages.push({ page, products: extract(documentPage) });
      }
      return JSON.stringify({ totalPages, totalRows, pages });
    })()
  `);

  const flat = extracted.pages.flatMap((page) => page.products);
  if (flat.length !== extracted.totalRows) {
    throw new Error(`${category.key}: expected ${extracted.totalRows} products, extracted ${flat.length}`);
  }
  pageAudit.push({
    category: category.key,
    expectedProducts: extracted.totalRows,
    pages: extracted.pages.map((page) => ({ page: page.page, products: page.products.length })),
  });

  for (const item of flat) {
    const sourceId = new URL(item.href).pathname.split("/")[3];
    records.push({
      sourceId,
      categoryKey: category.key,
      category: category.slug,
      categoryName: { en: category.en, ar: category.ar },
      name: productNameFromUrl(item.href),
      code: parseCode(item.text),
      sourceUrl: item.href,
      sourceImageUrl: fullSizeImage(item.image),
      sourcePage: category.url,
      sourceCardText: item.text,
    });
  }
}

const duplicateIds = records.filter((record, index) => records.findIndex((item) => item.sourceId === record.sourceId) !== index);
const duplicateCodes = records.filter((record, index) => records.findIndex((item) => item.categoryKey === record.categoryKey && item.code === record.code) !== index);
if (duplicateIds.length) throw new Error(`Duplicate supplier IDs: ${duplicateIds.map((item) => item.sourceId).join(", ")}`);

const products = [];
for (let index = 0; index < records.length; index += 1) {
  products.push(await download(records[index]));
  process.stdout.write(`\rDownloaded ${index + 1}/${records.length}`);
}
process.stdout.write("\n");

const manifest = {
  generatedAt: new Date().toISOString(),
  source: `${origin}/en/products/0/12/Wall-panels/0`,
  discoveredCategories: categories.length,
  discoveredProducts: products.length,
  duplicateCodeAudit: duplicateCodes.map((item) => ({ category: item.categoryKey, code: item.code, sourceId: item.sourceId })),
  pageAudit,
  categories: categories.map(({ key, depart, slug, en, ar, url }) => ({ key, depart, slug, en, ar, url })),
  products,
};

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Saved ${products.length} verified wall-panel products to ${path.relative(root, manifestPath)}`);
