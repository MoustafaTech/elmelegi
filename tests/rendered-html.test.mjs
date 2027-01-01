import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
const rootPageSource = await readFile(path.join(root, "app/page.tsx"), "utf8");
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const searchIndex = JSON.parse(await readFile(path.join(root, "data/search-index.json"), "utf8"));
const doorCompositeReport = JSON.parse(
  await readFile(path.join(root, "test-results/door-composite-verification.json"), "utf8"),
);
const doorIntegrationReport = JSON.parse(
  await readFile(path.join(root, "test-results/door-integration-verification.json"), "utf8"),
);
const uploadedDoorReport = JSON.parse(
  await readFile(path.join(root, "test-results/uploaded-door-import-verification.json"), "utf8"),
);
const flooringCompositeReport = JSON.parse(
  await readFile(path.join(root, "test-results/flooring-composite-verification.json"), "utf8"),
);
const spcFlooringImportReport = JSON.parse(
  await readFile(path.join(root, "test-results/spc-flooring-import-verification.json"), "utf8"),
);
const wallPanelCompositeReport = JSON.parse(
  await readFile(path.join(root, "test-results/wall-panel-composite-verification.json"), "utf8"),
);
const wallPanelComposerSource = await readFile(path.join(root, "scripts/compose-wall-panels.mjs"), "utf8");
const searchSource = await readFile(path.join(root, "lib/search.ts"), "utf8");
const searchJavaScript = ts.transpileModule(searchSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { normalizeSearchText, searchProducts } = await import(`data:text/javascript;base64,${Buffer.from(searchJavaScript).toString("base64")}`);
const filterSource = (await readFile(path.join(root, "lib/catalog-filters.ts"), "utf8"))
  .replace('import type { CatalogDisplayCategory, Family } from "@/lib/catalog";', "");
const filterJavaScript = ts.transpileModule(filterSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { filterCatalogProducts, normalizeCatalogFilters } = await import(`data:text/javascript;base64,${Buffer.from(filterJavaScript).toString("base64")}`);
const orderSource = await readFile(path.join(root, "lib/catalog-order.ts"), "utf8");
const orderJavaScript = ts.transpileModule(orderSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { orderCatalogProducts } = await import(`data:text/javascript;base64,${Buffer.from(orderJavaScript).toString("base64")}`);

test("root domain defaults to Arabic", () => {
  assert.match(rootPageSource, /redirect\(["']\/ar["']\)/);
  assert.doesNotMatch(rootPageSource, /redirect\(["']\/en["']\)/);
});

test("catalog contains every unique source product", () => {
  assert.equal(catalog.products.length, 628);
  assert.equal(new Set(catalog.products.map((product) => product.id)).size, catalog.products.length);
  assert.equal(new Set(catalog.products.map((product) => product.slug)).size, catalog.products.length);
  assert.deepEqual(
    Object.fromEntries(["armored", "interior", "handles", "flooring", "panels"].map((family) => [family, catalog.products.filter((product) => product.family === family).length])),
    { armored: 70, interior: 189, handles: 18, flooring: 257, panels: 94 },
  );
  const flooring = catalog.products.filter(p => p.family === "flooring");
  assert.equal(flooring.length, 257);
  assert.ok(flooring.every(p => p.agt || p.flooring));

});

test("every product collection uses a stable Elmelegi-specific display order", () => {
  const orderedOnce = orderCatalogProducts(catalog.products);
  const orderedTwice = orderCatalogProducts(catalog.products);
  assert.deepEqual(orderedOnce.map((product) => product.id), orderedTwice.map((product) => product.id));
  assert.deepEqual(
    new Set(orderedOnce.map((product) => product.id)),
    new Set(catalog.products.map((product) => product.id)),
  );

  const sourceCategoryOrder = [...new Set(catalog.products.map((product) => product.category))];
  const displayCategoryOrder = [...new Set(orderedOnce.map((product) => product.category))];
  assert.notDeepEqual(displayCategoryOrder, sourceCategoryOrder);

  for (const category of catalog.categories) {
    const sourceIds = catalog.products.filter((product) => product.category === category.slug).map((product) => product.id);
    const displayIds = orderedOnce.filter((product) => product.category === category.slug).map((product) => product.id);
    if (sourceIds.length > 1) assert.notDeepEqual(displayIds, sourceIds, category.slug);
    assert.deepEqual(new Set(displayIds), new Set(sourceIds), category.slug);
  }
});

test("each source file matches its recorded checksum", async () => {
  for (const product of catalog.products) {
    const file = await readFile(path.join(root, product.originalImage));
    assert.equal(createHash("sha256").update(file).digest("hex"), product.sourceSha256, product.slug);
  }
});

test("each branded image has the required web dimensions", async () => {
  const files = await readdir(path.join(root, "public/catalog/branded"), { recursive: true });
  assert.ok(files.length >= catalog.products.filter(p => p.image.startsWith("/catalog/branded/")).length);
  assert.equal(new Set(catalog.products.map((product) => product.image)).size, catalog.products.length);
  for (const product of catalog.products) {
    const file = path.join(root, "public", product.image);
    const metadata = await sharp(file).metadata();
    // One canvas for the whole catalogue, so every card and product page is the
    // same size. Sources of another shape are fitted inside it, never cropped.
    assert.equal(metadata.width, product.imageWidth ?? 1200, product.slug);
    assert.equal(metadata.height, product.imageHeight ?? 1500, product.slug);
    if (product.family === "armored") {
      assert.equal(product.imageWidth, 1200, product.slug);
      assert.equal(product.imageHeight, 1500, product.slug);
      const { placement } = product;
      assert.ok(placement, `${product.slug} has no placement`);
      const sourceRatio = product.sourceWidth / product.sourceHeight;
      assert.ok(Math.abs(placement.width / placement.height - sourceRatio) < 0.002, `${product.slug} was cropped or stretched`);
      assert.ok(placement.width === 1200 || placement.height === 1500, `${product.slug} does not fill the canvas on either axis`);
      assert.ok(Math.abs(placement.left * 2 + placement.width - 1200) <= 1, `${product.slug} is off-centre`);
      assert.ok(Math.abs(placement.top * 2 + placement.height - 1500) <= 1, `${product.slug} is off-centre`);
    }
    if (product.family === "armored") {
      const { size } = await stat(file);
      assert.ok(size < 200 * 1024, `${product.slug} render is ${Math.round(size / 1024)} KB; armored renders are budgeted under 200 KB`);
    }
    assert.equal(metadata.format, "webp", product.slug);
  }
});

test("all door products retain their verified source identity and pass seamless room integration", async () => {
  const doors = catalog.products.filter((product) => (product.family === "armored" || product.family === "interior") && !product.sourceUrl.startsWith("customer-upload://"));
  const supplierInteriorDoors = doors.filter((product) => product.family === "interior");
  const armoredDoors = catalog.products.filter((product) => product.family === "armored");
  const uploadedDoors = catalog.products.filter((product) => product.uploadBatch === "2026-08-18-interior-doors");
  const uploadedArmoredDoors = catalog.products.filter((product) => product.uploadBatch === "2026-08-19-armored-doors");
  const uploadedArmoredDoorsBatchTwo = catalog.products.filter((product) => product.uploadBatch === "2026-08-19-armored-doors-2");
  // 20 supplier interior doors + 71 desktop armored renders + 1 elsalam door
  assert.equal(doors.length, 70);
  assert.equal(uploadedDoors.length, 0);
  // Armored doors: the desktop renders (71 files, two excluded as duplicates,
  // so 69 — 32 left-hinged, 37 right) plus the elsalam doors not already among
  // them — one, the 610, per data/elsalam-armored-decisions.json, shown in the
  // site's own room render of that leaf. The EA-001…EA-050 uploads are gone.
  assert.equal(uploadedArmoredDoors.length, 0);
  assert.equal(uploadedArmoredDoorsBatchTwo.length, 0);
  assert.equal(armoredDoors.length, 70);
  const desktopDoors = armoredDoors.filter((product) => product.uploadBatch === "2026-08-22-armored-doors-desktop");
  const elsalamDoors = armoredDoors.filter((product) => product.uploadBatch === "2026-08-23-armored-doors-elsalam");
  assert.equal(desktopDoors.length, 69);
  assert.equal(elsalamDoors.length, 1);
  assert.equal(elsalamDoors[0].renderSource, "13-elmelegi-flush-v6.webp", "the 610 uses the site's room render, not elsalam's photo");
  // The excluded file consumed its code, so nothing after it renumbered.
  const exclusions = JSON.parse(await readFile(path.join(root, "data/desktop-armored-exclusions.json"), "utf8")).excluded;
  for (const excluded of exclusions) {
    assert.ok(!armoredDoors.some((p) => p.sourceSha256.startsWith(excluded.sourceSha256)), `${excluded.file} should not be imported`);
    const holder = armoredDoors.find((p) => p.code === excluded.wouldHaveBeen);
    if (excluded.replacedBy) {
      // The replacement sits under the retired file's code, and only it does.
      assert.ok(holder, `${excluded.wouldHaveBeen} should be held by the replacement`);
      assert.ok(holder.sourceSha256.startsWith(excluded.replacedBy.sourceSha256), `${excluded.wouldHaveBeen} is not the replacement file`);
    } else {
      assert.ok(!holder, `${excluded.wouldHaveBeen} should be absent`);
    }
  }
  // No landscape sources remain; every door is at least as tall as it is wide.
  assert.ok(armoredDoors.every((p) => p.sourceHeight >= p.sourceWidth), "a landscape source is back");
  assert.ok(armoredDoors.some((p) => p.code === "T-130") && armoredDoors.some((p) => p.code === "T-122"), "codes after each gap keep their numbers");
  assert.deepEqual(elsalamDoors.map((product) => product.elsalamCode), ["610"]);
  assert.ok(elsalamDoors.every((product) => product.category === "turkish-armored-doors"), "elsalam doors are listed as Turkish");
  assert.ok(elsalamDoors.every((product) => !/610|324|375|1422|2412/.test(product.code)), "elsalam model numbers are not reused as codes");
  const decisions = JSON.parse(await readFile(path.join(root, "data/elsalam-armored-decisions.json"), "utf8"));
  assert.deepEqual(decisions.doors.filter((d) => d.decision === "add").map((d) => d.code), ["610"]);
  for (const skipped of decisions.doors.filter((d) => d.decision === "skip")) {
    for (const match of skipped.matches) assert.ok(armoredDoors.some((p) => p.code === match), `decision for ${skipped.code} names ${match}, which is not in the catalogue`);
  }
  assert.equal(doorCompositeReport.totalDoors, 25);
  assert.equal(doorCompositeReport.exactDoorPixelMatches, 25);
  assert.equal(doorIntegrationReport.totalDoors, 25);
  assert.equal(doorIntegrationReport.passedDoors, 25);

  const verifiedById = new Map(doorCompositeReport.records.map((record) => [record.id, record]));
  const integratedById = new Map(doorIntegrationReport.records.map((record) => [record.id, record]));
  for (const product of supplierInteriorDoors) {
    const record = verifiedById.get(product.id);
    const integration = integratedById.get(product.id);
    assert.ok(record, `missing composite verification for ${product.slug}`);
    assert.ok(integration, `missing integration verification for ${product.slug}`);
    assert.equal(record.exactDoorPixelsPreserved, true, product.slug);
    assert.equal(record.doorPixelHash, product.composite?.exactDoorPixelHash, product.slug);
    assert.equal(record.background, product.composite?.background, product.slug);
    assert.equal(integration.seamPass, true, product.slug);
    assert.ok(integration.seamReductionPercent >= 50, product.slug);
    assert.ok(integration.currentSeamScore < 25, product.slug);
    assert.match(product.image, /-elmelegi-v3\.webp$/, product.slug);
  }

  assert.equal(uploadedDoorReport.uploadedPhotos, 39);
  assert.equal(uploadedDoorReport.excludedDuplicates, 10);
  assert.equal(uploadedDoorReport.importedUniqueProducts, 29);
  assert.equal(uploadedDoorReport.finalInteriorDoorProducts, 49);
  assert.equal(uploadedDoorReport.finalInteriorCodeDuplicates, 0);
  assert.equal(uploadedDoorReport.allImportedImagesPassed, true);
  assert.equal(uploadedDoorReport.records.length, 29);
  for (const product of uploadedDoors) {
    const record = uploadedDoorReport.records.find((candidate) => candidate.id === product.id);
    assert.ok(record, `missing upload verification for ${product.slug}`);
    assert.equal(record.sourceIdentityPreserved, true, product.slug);
    assert.match(product.image, /-elmelegi-v1\.webp$/, product.slug);
  }


  // Every armored render is the 1200x1500 catalogue frame, is a WebP, and keeps
  // its source on disk with a matching checksum so provenance can be re-checked.
  // The size cap is the performance promise: the old renders averaged 1.3 MB;
  // these are q82 WebP and must stay well under that.
  assert.equal(armoredDoors.filter((p) => p.hinge === "left").length, 32);
  assert.equal(armoredDoors.filter((p) => p.hinge === "right").length, 37);
  assert.equal(new Set(armoredDoors.map((p) => p.code)).size, 70);
  assert.equal(new Set(armoredDoors.map((p) => p.sourceSha256)).size, 70, "no two doors share a source file");
  assert.ok(armoredDoors.every((p) => /^T-1[0-7]\d$/.test(p.code)), "codes run T-101…T-172");
  for (const product of armoredDoors) {
    // Filename carries a hash of the encoded bytes: /catalog is immutable for a
    // year, so re-encoding must produce a new URL rather than reuse an old one.
    assert.match(product.image, /^\/catalog\/branded\/t[de][0-9a-f]{6}-[0-9a-f]{10}\.webp$/, product.slug);
    if (product.uploadBatch === "2026-08-23-armored-doors-elsalam") {
      assert.match(product.originalImage, /^data\/source-images\/armored-elsalam\/(te[0-9a-f]{6}|\d+-room-render)\.webp$/, product.slug);
      assert.match(product.sourceUrl, /^https:\/\/elsalam-decoration\.com\/en\/product\/\d+\/\d+$/, product.slug);
    } else {
      assert.match(product.originalImage, /^data\/source-images\/armored-desktop\/td[0-9a-f]{6}\.png$/, product.slug);
      assert.match(product.sourceUrl, /^desktop-upload:\/\/2026-08-22-armored-doors-(left|right)\//, product.slug);
    }
  }

});

test("all wall panels are complete, unique, borderless, front-facing and preserve their material", async () => {
  const panels = catalog.products.filter((product) => product.family === "panels");
  const uploadedPanels = panels.filter((product) => product.sourceType === "uploaded-pdf");
  assert.equal(panels.length, 94);
  assert.equal(uploadedPanels.length, 11);
  assert.equal(wallPanelCompositeReport.supplierManifestProducts, 83);
  assert.equal(wallPanelCompositeReport.uploadedManifestProducts, 11);
  assert.equal(wallPanelCompositeReport.suppliedUploadPagesAudited, 73);
  assert.equal(wallPanelCompositeReport.suppliedUploadDuplicatesExcluded, 62);
  assert.equal(wallPanelCompositeReport.catalogProductsAdded, 94);
  assert.deepEqual(wallPanelCompositeReport.categoryCounts, {
    "ps-wall-panels": 64,
    "wpc-wall-panels": 12,
    "mdf-wall-panels": 18,
  });
  assert.deepEqual(
    wallPanelCompositeReport.pageAudit.map(({ category, expectedProducts, pages }) => [category, expectedProducts, pages.map((page) => page.products)]),
    [["ps", 53, [24, 24, 5]], ["wpc", 12, [12]], ["mdf", 18, [18]]],
  );
  assert.equal(wallPanelCompositeReport.uploadedPageAudit.length, 73);
  assert.equal(wallPanelCompositeReport.uploadedPageAudit.filter((record) => record.status === "duplicate-excluded").length, 62);
  assert.equal(wallPanelCompositeReport.uploadedPageAudit.filter((record) => record.status === "new-added").length, 11);
  assert.ok(wallPanelCompositeReport.uploadedPageAudit.every((record) => record.nameCompared && record.productShapeCompared));
  assert.equal(wallPanelCompositeReport.sourceChecksumsVerified, 94);
  assert.equal(wallPanelCompositeReport.exactInsetPixelMatches, 94);
  assert.equal(wallPanelCompositeReport.fullyVisibleInsets, 94);
  assert.equal(wallPanelCompositeReport.insetsInsideFeatureWall, 94);
  assert.equal(wallPanelCompositeReport.furnitureDepthVerified, 94);
  assert.equal(wallPanelCompositeReport.singleBackgroundTemplate, "/backgrounds/wall-panels/front-facing-template.png");
  assert.equal(wallPanelCompositeReport.singleTemplateProducts, 94);
  assert.equal(wallPanelCompositeReport.frontFacingAlignmentVerified, 94);
  assert.equal(wallPanelCompositeReport.borderFreeProducts, 94);
  assert.equal(wallPanelCompositeReport.sampleBorderFreeProducts, 94);
  assert.equal(wallPanelCompositeReport.seamlessInstalledSurfaces, 94);
  assert.equal(new Set(wallPanelCompositeReport.records.map((record) => record.background)).size, 1);
  assert.doesNotMatch(wallPanelComposerSource, /wallShadow|panelFrame|insetMount|insetShadow|rawInset/);
  assert.deepEqual(wallPanelCompositeReport.duplicateIds, []);
  assert.deepEqual(wallPanelCompositeReport.duplicateSlugs, []);
  assert.deepEqual(wallPanelCompositeReport.duplicateImageHashes, []);
  assert.equal(new Set(panels.map((product) => product.sourceSha256)).size, 94);
  assert.deepEqual(
    uploadedPanels.map((product) => product.code),
    ["AM 1325-3", "AM 1335-4", "AM 1325-9", "AM 1308-11", "AM 1335-1", "AM 1308-8", "AM 1308-9", "1212-30", "AM 1308-10", "AM 1335-5", "101-5"],
  );

  const codeCounts = Object.fromEntries([...new Set(panels.map((product) => product.code))].map((code) => [
    code,
    panels.filter((product) => product.code === code).length,
  ]));
  assert.equal(codeCounts.D45, 2);
  assert.equal(codeCounts.D47, 2);
  assert.equal(Object.values(codeCounts).filter((count) => count > 1).length, 2);

  const verifiedById = new Map(wallPanelCompositeReport.records.map((record) => [record.id, record]));
  for (const product of panels) {
    const record = verifiedById.get(product.id);
    const placement = product.composite?.exactInsetPlacement;
    const wall = product.composite?.featureWallPlacement;
    assert.ok(record, `missing wall-panel verification for ${product.slug}`);
    assert.ok(placement, `missing exact wall-panel inset for ${product.slug}`);
    assert.ok(wall, `missing feature-wall placement for ${product.slug}`);
    assert.equal(record.sourceChecksumVerified, true, product.slug);
    assert.equal(record.exactInsetPixelsPreserved, true, product.slug);
    assert.equal(record.insetFullyVisible, true, product.slug);
    assert.equal(record.insetInsideFeatureWall, true, product.slug);
    assert.equal(record.furnitureDepthVerified, true, product.slug);
    assert.equal(record.frontFacingAlignmentVerified, true, product.slug);
    assert.equal(record.borderApplied, false, product.slug);
    assert.equal(record.sampleBorderApplied, false, product.slug);
    assert.equal(record.seamlessInstalledSurface, true, product.slug);
    assert.equal(product.composite?.insetInsideFeatureWall, true, product.slug);
    assert.equal(product.composite?.furnitureDepthVerified, true, product.slug);
    assert.equal(product.composite?.frontFacingAlignmentVerified, true, product.slug);
    assert.equal(product.composite?.borderApplied, false, product.slug);
    assert.equal(product.composite?.sampleBorderApplied, false, product.slug);
    assert.equal(product.composite?.seamlessInstalledSurface, true, product.slug);
    assert.equal(record.exactInsetPixelHash, product.composite?.exactInsetPixelHash, product.slug);
    assert.equal(record.background, product.composite?.background, product.slug);
    assert.ok(placement.left + placement.width <= 1200, product.slug);
    assert.ok(placement.top + placement.height <= 1500, product.slug);
    assert.ok(placement.left >= wall.left, product.slug);
    assert.ok(placement.top >= wall.top, product.slug);
    assert.ok(placement.left + placement.width <= wall.left + wall.width, product.slug);
    assert.ok(placement.top + placement.height <= wall.top + wall.height, product.slug);
    assert.match(product.image, /-elmelegi-v2\.webp$/, product.slug);

    const inset = await sharp(path.join(root, "public", product.image))
      .extract(placement)
      .removeAlpha()
      .raw()
      .toBuffer();
    assert.equal(createHash("sha256").update(inset).digest("hex"), record.exactInsetPixelHash, product.slug);
  }
});

test("flooring replacement removes every retired product from the public catalogue", async () => {
  const retired = JSON.parse(await readFile("data/retired-flooring-2026-10-05.json", "utf8"));
  const active = new Set(catalog.products.map(p => p.slug));
  for (const product of retired.products) assert.ok(!active.has(product.slug), product.slug);
});

test("catalog search handles codes, bilingual terms, transliterations, and typing mistakes", () => {
  // Armored codes are T-101…T-171. The hyphen is stripped by normalisation, so every
  // way a customer might type one has to land on the same door.
  for (const typed of ["T-135", "t-135", "T135", "t 135"]) {
    assert.equal(searchProducts(catalog.products, typed, "en")[0].product.code, "T-135", typed);
  }
  assert.equal(searchProducts(catalog.products, "T-135", "ar")[0].product.code, "T-135", "code on the Arabic UI");
  assert.ok(searchProducts(catalog.products, "T-13", "en").slice(0, 5).every(({ product }) => product.family === "armored"), "prefix typing");
  // "turkish" is in the door *name*, not only its category, so doors outrank the two
  // Turkish SPC flooring products that carry the word in theirs.
  assert.ok(searchProducts(catalog.products, "turkish", "en").slice(0, 5).every(({ product }) => product.family === "armored"));
  assert.ok(searchProducts(catalog.products, "باب مصفح تركي", "ar").slice(0, 5).every(({ product }) => product.family === "armored"));
  // A bare number still prefers the product whose code *is* that number.
  assert.equal(searchProducts(catalog.products, "103", "en")[0].product.code, "103");
  // The retired elsalam doors must not come back as the top hit for their old codes.
  assert.notEqual(searchProducts(catalog.products, "610", "en")[0]?.product.code, "610");
  assert.ok(searchProducts(catalog.products, "armored doors", "en").slice(0, 5).every(({ product }) => product.family === "armored"));
  assert.ok(searchProducts(catalog.products, "ابواب داخليه", "ar").slice(0, 5).every(({ product }) => product.family === "interior"));
  assert.ok(searchProducts(catalog.products, "door handles", "en").slice(0, 5).every(({ product }) => product.family === "handles"));
  assert.ok(searchProducts(catalog.products, "مقابض الأبواب", "ar").slice(0, 5).every(({ product }) => product.family === "handles"));
  assert.equal(searchProducts(catalog.products, "701 bronze", "en")[0].product.code, "701 BRONZE");
  assert.equal(searchProducts(catalog.products, "interor doors", "en").filter(({ product }) => product.family !== "interior").length, 0);
  assert.ok(searchProducts(catalog.products, "parkih", "en").slice(0, 5).every(({ product }) => product.family === "flooring"));
  assert.ok(searchProducts(catalog.products, "wall panels", "en").slice(0, 5).every(({ product }) => product.family === "panels"));
  assert.ok(searchProducts(catalog.products, "بانوهات", "ar").slice(0, 5).every(({ product }) => product.family === "panels"));
  assert.equal(searchProducts(catalog.products, "D71-17", "en")[0].product.code, "D71-17");
  assert.ok(searchProducts(catalog.products, "marco polo", "en").some(({ product }) => product.code === "919"));
  assert.equal(searchProducts(catalog.products, "928", "en")[0].product.code, "928");
  assert.equal(searchProducts(catalog.products, "zzqxvnotaproduct", "en").length, 0);
  assert.equal(normalizeSearchText("أَبْوَاب دَاخِلِيَّة"), "ابواب داخليه");
});

test("catalog search handles one-character name and model prefixes in the client index", () => {
  const mResults = searchProducts(searchIndex, "m", "en");
  const mNames = new Set(mResults.map(({ product }) => product.name.en));
  for (const expected of ["Marco Polo 919", "Marco Polo 918", "Marco Polo 921"]) assert.ok(mNames.has(expected), expected);
  assert.ok(mResults.every(({ product }) => {
    const name = normalizeSearchText(product.name.en);
    const otherName = normalizeSearchText(product.name.ar);
    const code = normalizeSearchText(product.code);
    return name.startsWith("m") || otherName.startsWith("m") || code.startsWith("m");
  }));

  const sixResults = searchProducts(searchIndex, "6", "en");
  assert.ok(sixResults.length > 0);
  assert.ok(sixResults.every(({ product }) => (
    normalizeSearchText(product.name.en).startsWith("6")
    || normalizeSearchText(product.name.ar).startsWith("6")
    || normalizeSearchText(product.code).startsWith("6")
  )));

  const searchableInitials = new Set(searchIndex.flatMap((product) => [
    normalizeSearchText(product.name.en)[0],
    normalizeSearchText(product.name.ar)[0],
    normalizeSearchText(product.code)[0],
  ]).filter(Boolean));
  for (const initial of searchableInitials) {
    assert.ok(searchProducts(searchIndex, initial, "en").length > 0, `missing prefix results for ${initial}`);
  }

  const arabicMeemResults = searchProducts(searchIndex, "م", "ar");
  assert.ok(arabicMeemResults.length > 0);
  assert.ok(arabicMeemResults.some(({ product }) => product.family === "armored"));
  assert.ok(arabicMeemResults.every(({ product }) => (
    product.family === "armored"
    || normalizeSearchText(product.categoryName.ar).split(" ").some((token) => token.startsWith("م"))
    || normalizeSearchText(product.name.ar).split(/\s+/).some((token) => token.startsWith("م"))
  )));
});

test("catalog search expands relevance as the query becomes more specific", () => {
  const marcoNames = new Set(searchProducts(searchIndex, "marco", "en").map(({ product }) => product.name.en));
  assert.ok(marcoNames.has("Marco Polo 919"));
  assert.ok(marcoNames.has("Marco Polo 918"));
  assert.ok(searchProducts(searchIndex, "tu", "en").every(({ product }) => (
    normalizeSearchText(product.categoryName.en).includes("tu")
    || product.name.en.toLowerCase().split(/\s+/).some((token) => token.startsWith("tu"))
  )));
  assert.equal(searchProducts(searchIndex, "908", "en")[0].product.code, "908");
  assert.ok(searchProducts(searchIndex, "أبواب داخلية", "ar").slice(0, 5).every(({ product }) => product.family === "interior"));
  assert.ok(searchProducts(searchIndex, "أكر", "ar").slice(0, 5).every(({ product }) => product.family === "handles"));
});

test("catalog filters combine selections independently and preserve remaining choices", () => {
  const twoFamilies = filterCatalogProducts(catalog.products, ["armored", "interior"]);
  assert.equal(twoFamilies.length, 259);
  assert.ok(twoFamilies.every((product) => product.family === "armored" || product.family === "interior"));

  const afterRemovingArmored = filterCatalogProducts(catalog.products, ["interior"]);
  assert.equal(afterRemovingArmored.length, 189);
  assert.ok(afterRemovingArmored.every((product) => product.family === "interior"));

  const twoCollections = filterCatalogProducts(catalog.products, ["agt", "turkish-armored-doors"]);
  assert.equal(twoCollections.length, 135);
  assert.ok(twoCollections.every((product) => product.category === "agt" || product.category === "turkish-armored-doors"));

  assert.deepEqual(
    normalizeCatalogFilters(["armored", "armored", "not-a-filter", "agt"], catalog.categories),
    ["armored", "agt"],
  );
  assert.deepEqual(
    normalizeCatalogFilters(["flooring", "agt"], catalog.categories.filter((category) => category.family === "flooring"), false),
    ["agt"],
  );
  assert.equal(filterCatalogProducts(catalog.products, []).length, catalog.products.length);
});

test("customer-facing code contains contact and catalog routes without supplier references", async () => {
  const paths = [
    "app/[lang]/page.tsx",
    "app/[lang]/products/page.tsx",
    "app/[lang]/category/[family]/page.tsx",
    "app/[lang]/collection/[collection]/page.tsx",
    "app/[lang]/product/[slug]/page.tsx",
    "components/SiteHeader.tsx",
    "components/SiteFooter.tsx",
    "components/ProductCard.tsx",
    "components/CatalogSearch.tsx",
    "app/[lang]/search/page.tsx",
    "lib/search.ts",
    "lib/i18n.ts",
    "lib/social.ts",
    "lib/location.ts",
    "lib/structured-data.tsx",
    "components/SocialIcons.tsx",
  ];
  const source = (await Promise.all(paths.map((file) => readFile(path.join(root, file), "utf8")))).join("\n");
  assert.match(source, /201043469147/);
  assert.doesNotMatch(source, /201029332389|102 933 2389/, "the retired phone number should be gone");
  assert.match(source, /المليجي للديكور/);
  assert.match(source, /Elmelegi decorations/i);
  assert.match(source, /generateStaticParams/);
  assert.doesNotMatch(source, /elsalam|EL_SALAM/i);
  // The published address is the Hesham Labib one, with the map pinned at the
  // exact coordinates in both the embed and the structured data — and no trace
  // of the old Abou Dawoud Al Zaheri address anywhere.
  assert.match(source, /هشام لبيب/);
  assert.match(source, /Hesham Labib/);
  assert.match(source, /مدينة نصر/);
  assert.match(source, /Nasr City/);
  assert.match(source, /google\.com\/maps/);
  assert.match(source, /30\.05422/);
  assert.match(source, /31\.349825/);
  assert.match(source, /PostalAddress/);
  assert.match(source, /hasMap/);
  for (const trace of [/389J%2B9HQ/, /Zaheri/i, /الظاهري/, /Refka/i, /رفكا/]) {
    assert.doesNotMatch(source, trace, `old address detail ${trace} should not be in customer-facing code`);
  }
  // Both social profiles are reachable from the site.
  assert.match(source, /instagram\.com\/elmelegi\.decor\//);
  assert.match(source, /facebook\.com\/elmelegi\.decor\//);
});
