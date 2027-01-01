/**
 * Fold "Egyptian Armored Doors" into "Turkish Armored Doors".
 *
 * The showroom sells armored doors as a single line, so the split into two
 * collections was a distinction customers did not act on. Every Egyptian
 * product moves across: category, category name, the two descriptions that
 * named a nationality, and the slug prefix.
 *
 * Slugs change, so the old product URLs are redirected in next.config.ts.
 * The mapping this prints is the record of what those redirects have to cover.
 */
import { readFileSync, writeFileSync } from "node:fs";

const FROM = "egyptian-armored-doors";
const TO = "turkish-armored-doors";
const NAME = { ar: "أبواب مصفحة تركي", en: "Turkish Armored Doors" };
const DESC = { ar: "أبواب مصفحة تركي", en: "Turkish Armored Door" };
const OLD_AR_NAMES = new Set(["أبواب مصفحة مصري"]);
const OLD_EN_NAMES = new Set(["Egyptian Armored Doors", "Egyptian Armored Door"]);

const path = "data/catalog.json";
const catalog = JSON.parse(readFileSync(path, "utf8"));

const target = catalog.categories.find((category) => category.slug === TO);
if (!target) throw new Error(`missing destination category ${TO}`);

const before = catalog.products.filter((product) => product.category === FROM).length;
const renames = [];

for (const product of catalog.products) {
  if (product.category !== FROM) continue;

  product.category = TO;
  product.categoryName = { ...NAME };

  // Only rewrite descriptions that actually named a nationality; the 50 products
  // carrying the generic "باب مصفح بتصميم عصري" keep their own copy.
  if (OLD_AR_NAMES.has(product.description?.ar)) product.description.ar = DESC.ar;
  if (OLD_EN_NAMES.has(product.description?.en)) product.description.en = DESC.en;

  const previous = product.slug;
  product.slug = product.slug.replace(new RegExp(`^${FROM}-`), `${TO}-`);
  if (previous !== product.slug) renames.push([previous, product.slug]);
}

catalog.categories = catalog.categories.filter((category) => category.slug !== FROM);

const slugs = catalog.products.map((product) => product.slug);
const duplicates = slugs.filter((slug, index) => slugs.indexOf(slug) !== index);
if (duplicates.length) throw new Error(`duplicate slugs produced: ${duplicates.join(", ")}`);

writeFileSync(path, `${JSON.stringify(catalog, null, 2)}\n`);

console.log(`moved ${before} products from ${FROM} to ${TO}`);
console.log(`renamed ${renames.length} slugs`);
console.log(`categories now: ${catalog.categories.length}`);
console.log(`armored total: ${catalog.products.filter((p) => p.family === "armored").length}`);
writeFileSync("../armored-slug-renames.json", `${JSON.stringify(renames, null, 2)}\n`);
