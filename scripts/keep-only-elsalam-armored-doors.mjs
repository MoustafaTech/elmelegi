/**
 * Reduce the armored door collection to the models elsalam-decoration.com sells.
 *
 * elsalam lists five armored doors — 324, 375 and 610 under Turkish, 1422 and
 * 2412 under Egyptian (all five now show as Turkish here). The other fifty were
 * uploaded separately as EA-001…EA-050 and their renders carry the artefacts
 * this change is meant to clear out.
 *
 * Provenance is the test: a product is kept only if its sourceUrl points at
 * elsalam. The EA products' slugs all begin turkish-armored-doors-ea-, which is
 * what the redirect in next.config.ts keys on, so this prints a check that the
 * two sets do not overlap.
 */
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";

const SOURCE = /elsalam-decoration\.com/;
const path = "data/catalog.json";
const catalog = JSON.parse(readFileSync(path, "utf8"));

const armored = catalog.products.filter((p) => p.family === "armored");
const keep = armored.filter((p) => SOURCE.test(p.sourceUrl ?? ""));
const drop = armored.filter((p) => !SOURCE.test(p.sourceUrl ?? ""));

if (keep.length === 0) throw new Error("refusing to empty the armored collection");
if (drop.some((p) => !p.slug.startsWith("turkish-armored-doors-ea-"))) {
  throw new Error("a dropped slug falls outside the redirect pattern");
}
if (keep.some((p) => p.slug.startsWith("turkish-armored-doors-ea-"))) {
  throw new Error("a kept slug would be caught by the redirect pattern");
}

const dropped = new Set(drop.map((p) => p.id));
catalog.products = catalog.products.filter((p) => !dropped.has(p.id));

let freed = 0;
for (const product of drop) {
  const file = `public${product.image}`;
  if (!existsSync(file)) continue;
  // Nothing else references these renders once the product is gone.
  if (catalog.products.some((p) => p.image === product.image)) continue;
  freed += 1;
  unlinkSync(file);
}

writeFileSync(path, `${JSON.stringify(catalog, null, 2)}\n`);
writeFileSync("../removed-armored-slugs.json", `${JSON.stringify(drop.map((p) => p.slug), null, 2)}\n`);

console.log(`kept ${keep.length} elsalam doors: ${keep.map((p) => p.code).join(", ")}`);
console.log(`removed ${drop.length} uploaded doors: ${drop[0].code}…${drop[drop.length - 1].code}`);
console.log(`deleted ${freed} render files`);
console.log(`catalogue now ${catalog.products.length} products across ${catalog.categories.length} collections`);
