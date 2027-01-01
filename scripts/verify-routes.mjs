import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const baseUrl = process.env.SITE_URL || "http://localhost:3000";
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const activeCollections = catalog.categories.filter((category) => catalog.products.some((product) => product.category === category.slug));
const routes = [];

for (const lang of ["ar", "en"]) {
  routes.push(
    { path: `/${lang}`, kind: "page" },
    { path: `/${lang}/products`, kind: "page" },
    { path: `/${lang}/search?q=610`, kind: "search" },
  );
  for (const family of ["armored", "interior", "handles", "flooring", "panels"]) routes.push({ path: `/${lang}/category/${family}`, kind: "page" });
  for (const collection of activeCollections) routes.push({ path: `/${lang}/collection/${collection.slug}`, kind: "page" });
  for (const product of catalog.products) routes.push({ path: `/${lang}/product/${product.slug}`, kind: "product", product, lang });
}

const failures = [];
let pagesWithExpectedContent = 0;
let productMetadataChecks = 0;

async function verifyRoute(route) {
  try {
    const response = await fetch(`${baseUrl}${route.path}`);
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const expectedBrand = route.path.startsWith("/ar") ? "المليجي" : "Elmelegi";
    const pageTitle = html.match(/<title>([^<]+)<\/title>/i)?.[1] || "";
    if (!pageTitle.includes(expectedBrand)) throw new Error(`localized title missing: ${pageTitle || "no title"}`);
    if (/ELSALAM|elsalam-decoration|EL_SALAM/i.test(html)) throw new Error("supplier reference is exposed");
    if (/(?:EGP|جنيه|product-price|class=["'][^"']*price)/i.test(html)) throw new Error("price is exposed");
    if (route.kind === "product") {
      if (!html.includes(route.product.name[route.lang])) throw new Error("product name missing");
      if (!html.includes(route.product.code)) throw new Error("product code missing");
      if (!html.includes(route.product.image)) throw new Error("matching branded image missing");
      const ogImage = html.match(/property="og:image" content="([^"]+)"/i)?.[1] || "";
      if (!ogImage.includes(route.product.image)) throw new Error("product-specific social image missing");
      productMetadataChecks += 1;
    }
    if (route.kind === "search") {
      if (!html.includes("610")) throw new Error("search query missing");
      if (!html.includes("turkish-armored-doors-610-13")) throw new Error("expected search result missing");
    }
    pagesWithExpectedContent += 1;
  } catch (error) {
    failures.push(`${route.path}: ${error.message}`);
  }
}

for (let index = 0; index < routes.length; index += 16) {
  await Promise.all(routes.slice(index, index + 16).map(verifyRoute));
}

const report = {
  verifiedAt: new Date().toISOString(),
  baseUrl,
  totalRoutesChecked: routes.length,
  pagesWithExpectedContent,
  localizedProductRoutesChecked: catalog.products.length * 2,
  productMetadataChecks,
  collectionRoutesChecked: activeCollections.length * 2,
  failures,
};

await mkdir(path.join(root, "test-results"), { recursive: true });
await writeFile(path.join(root, "test-results/route-verification.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
