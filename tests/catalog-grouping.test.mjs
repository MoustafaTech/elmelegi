import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));

async function loadTs(relative) {
  const source = await readFile(path.join(root, relative), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
}

const { filterCatalogProducts, groupCatalogProducts, normalizeCatalogFilters, filtersFromSearchParams, filterQueryString } =
  await loadTs("lib/catalog-filters.ts");

// lib/i18n.ts imports a type from lib/catalog.ts, which reads the catalog JSON.
// Only the plural helper is needed here, so strip the import before transpiling.
const i18nSource = (await readFile(path.join(root, "lib/i18n.ts"), "utf8")).replace(
  /^import[^;]+;\n/,
  "",
);
const { productCountLabel } = await import(
  `data:text/javascript;base64,${Buffer.from(
    ts.transpileModule(i18nSource, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  ).toString("base64")}`
);

const products = catalog.products.map((p) => ({
  id: p.id,
  family: p.family,
  category: p.category,
}));
const categories = catalog.categories.map((c) => ({ family: c.family, slug: c.slug }));

const groupsFor = (filters) => groupCatalogProducts(filterCatalogProducts(products, filters), filters);

test("no grouping with zero or one filter", () => {
  assert.deepEqual(groupCatalogProducts(products, []), []);
  assert.deepEqual(groupsFor(["armored"]), []);
  assert.deepEqual(groupsFor(["turkish-armored-doors"]), []);
});

const countIn = (category) => products.filter((p) => p.category === category).length;

test("two collections split into two groups that add up", () => {
  const filters = ["turkish-armored-doors", "agt"];
  const groups = groupsFor(filters);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.key), filters, "group order follows filter order");
  assert.equal(groups[0].products.length, countIn("turkish-armored-doors"));
  assert.equal(groups[1].products.length, countIn("agt"));
  assert.equal(
    groups.reduce((n, g) => n + g.products.length, 0),
    filterCatalogProducts(products, filters).length,
  );
});

test("a product matching two filters is placed once, in the more specific group", () => {
  // Other flooring brands remain in the family group.
  const filters = ["flooring", "agt"];
  const visible = filterCatalogProducts(products, filters);
  const groups = groupsFor(filters);

  const seen = groups.flatMap((g) => g.products.map((p) => p.id));
  assert.equal(seen.length, new Set(seen).size, "no product appears in two groups");
  assert.equal(seen.length, visible.length, "every visible product is grouped");

  const collection = groups.find((g) => g.key === "agt");
  const family = groups.find((g) => g.key === "flooring");
  assert.equal(collection.products.length, countIn("agt"));
  assert.ok(
    collection.products.every((p) => p.category === "agt"),
    "specific group holds only its own collection",
  );
  assert.ok(
    family.products.every(p => p.category !== "agt"),
    "other brands stay in the family group",
  );
});

test("mixed families and collections across three filters stay consistent", () => {
  const filters = ["flooring", "agt", "turkish-armored-doors"];
  const visible = filterCatalogProducts(products, filters);
  const groups = groupsFor(filters);
  const seen = groups.flatMap((g) => g.products.map((p) => p.id));

  assert.deepEqual(groups.map((g) => g.key), filters);
  assert.equal(seen.length, new Set(seen).size);
  assert.equal(seen.length, visible.length);
  assert.equal(groups.find((g) => g.key === "agt").products.length, countIn("agt"));
});

test("filters that match nothing are dropped rather than shown empty", () => {
  // camsan-flooring is a real category with zero products.
  const groups = groupsFor(["agt", "camsan-flooring"]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].key, "agt");
});

test("every combination of two collections groups without loss or duplication", () => {
  const slugs = categories.map((c) => c.slug);
  let checked = 0;
  for (let i = 0; i < slugs.length; i += 1) {
    for (let j = i + 1; j < slugs.length; j += 1) {
      const filters = [slugs[i], slugs[j]];
      const visible = filterCatalogProducts(products, filters);
      const seen = groupsFor(filters).flatMap((g) => g.products.map((p) => p.id));
      assert.equal(seen.length, new Set(seen).size, `duplicate in ${filters.join("+")}`);
      assert.equal(seen.length, visible.length, `lost products in ${filters.join("+")}`);
      checked += 1;
    }
  }
  const expected = (slugs.length * (slugs.length - 1)) / 2;
  assert.equal(checked, expected, `expected every pair of ${slugs.length} categories`);
});

test("every combination of two families groups without loss or duplication", () => {
  const families = ["armored", "interior", "handles", "flooring", "panels"];
  for (let i = 0; i < families.length; i += 1) {
    for (let j = i + 1; j < families.length; j += 1) {
      const filters = [families[i], families[j]];
      const visible = filterCatalogProducts(products, filters);
      const groups = groupsFor(filters);
      const seen = groups.flatMap((g) => g.products.map((p) => p.id));
      assert.equal(groups.length, 2);
      assert.equal(seen.length, new Set(seen).size);
      assert.equal(seen.length, visible.length);
    }
  }
});

test("all five families selected covers the whole catalogue exactly once", () => {
  const filters = ["armored", "interior", "handles", "flooring", "panels"];
  const groups = groupsFor(filters);
  const seen = groups.flatMap((g) => g.products.map((p) => p.id));
  assert.equal(seen.length, products.length);
  assert.equal(new Set(seen).size, products.length);
  assert.deepEqual(
    groups.map((g) => g.products.length),
    [70, 189, 18, 257, 94],
  );
});

test("grouping ignores filters the normaliser would have rejected", () => {
  const filters = normalizeCatalogFilters(
    ["armored", "not-a-real-filter", "agt"],
    categories,
    true,
  );
  assert.deepEqual(filters, ["armored", "agt"]);
  const groups = groupsFor(filters);
  assert.deepEqual(groups.map((g) => g.key), ["armored", "agt"]);
});

test("Arabic product counts use the right singular, dual and plural forms", () => {
  assert.equal(productCountLabel(1, "ar"), "منتج واحد");
  assert.equal(productCountLabel(2, "ar"), "منتجان");
  assert.equal(productCountLabel(3, "ar"), "3 منتجات");
  assert.equal(productCountLabel(10, "ar"), "10 منتجات");
  assert.equal(productCountLabel(11, "ar"), "11 منتج");
  assert.equal(productCountLabel(294, "ar"), "294 منتج");
});

test("English product counts are singular only at one", () => {
  assert.equal(productCountLabel(0, "en"), "0 products");
  assert.equal(productCountLabel(1, "en"), "1 product");
  assert.equal(productCountLabel(2, "en"), "2 products");
  assert.equal(productCountLabel(294, "en"), "294 products");
});

test("filters survive the trip through a query string", () => {
  // One filter arrives as a bare string, several as an array; both have to work,
  // because the pages read this straight off the request.
  assert.deepEqual(filtersFromSearchParams({}), []);
  assert.deepEqual(filtersFromSearchParams({ filter: "agt" }), ["agt"]);
  assert.deepEqual(
    filtersFromSearchParams({ filter: ["agt", "turkish-armored-doors"] }),
    ["agt", "turkish-armored-doors"],
  );
  assert.deepEqual(filtersFromSearchParams({ other: "x" }), []);

  assert.equal(filterQueryString([]), "");
  assert.equal(filterQueryString(["agt"]), "?filter=agt");
  assert.equal(
    filterQueryString(["agt", "turkish-armored-doors"]),
    "?filter=agt&filter=turkish-armored-doors",
  );

  // The round trip is what keeps a language switch on the same selection.
  for (const filters of [[], ["agt"], ["turkish-armored-doors", "agt"]]) {
    const query = filterQueryString(filters);
    const params = Object.fromEntries(
      [...new URLSearchParams(query.slice(1)).keys()].map((key) => [
        key,
        new URLSearchParams(query.slice(1)).getAll(key),
      ]),
    );
    assert.deepEqual(filtersFromSearchParams(params), filters);
  }
});

test("a query string only ever selects real filters", () => {
  const slugs = catalog.categories.map((c) => c.slug);
  assert.deepEqual(
    normalizeCatalogFilters(filtersFromSearchParams({ filter: ["not-a-filter", "armored"] }), catalog.categories),
    ["armored"],
  );
  // Families are rejected on pages that only offer collections, so a hand-edited
  // URL cannot select something the page has no control for.
  assert.deepEqual(
    normalizeCatalogFilters(filtersFromSearchParams({ filter: ["armored", slugs[0]] }), catalog.categories, false),
    [slugs[0]],
  );
});
