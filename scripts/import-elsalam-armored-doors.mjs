/**
 * Add the elsalam armored doors that are not already on the site.
 *
 * Which ones those are is decided in data/elsalam-armored-decisions.json — a
 * by-eye comparison of every door elsalam lists against the 71 desktop renders,
 * with a reason per door. This script only acts on entries marked "add": it
 * uses the door's own room render where the decisions file records one (the
 * site's earlier composite of this leaf into the same room as the rest of the
 * collection), otherwise fetches elsalam's 1200px photo; keeps the source under
 * data/source-images/armored-elsalam/, renders it on the shared canvas exactly
 * like the desktop doors, and appends it as the next T-1xx code. Either way the
 * elsalam page and photo URLs are kept as provenance. Elsalam's
 * section (Turkish or Egyptian) is ignored: everything is Turkish here, and
 * elsalam's own model numbers are not reused.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { QUALITY, renderOnCanvas } from "./lib/render-canvas.mjs";

const DECISIONS = "data/elsalam-armored-decisions.json";
const CATEGORY = "turkish-armored-doors";
const CATEGORY_NAME = { ar: "أبواب مصفحة تركي", en: "Turkish Armored Doors" };
const DESCRIPTION = { ar: "باب مصفح تركي بتصميم عصري", en: "Contemporary Turkish armored door" };
const OUT_DIR = "public/catalog/branded";
const SRC_DIR = "data/source-images/armored-elsalam";
const BATCH = "2026-08-23-armored-doors-elsalam";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const decisions = JSON.parse(readFileSync(DECISIONS, "utf8"));
const catalog = JSON.parse(readFileSync("data/catalog.json", "utf8"));
mkdirSync(SRC_DIR, { recursive: true });

const toAdd = decisions.doors.filter((d) => d.decision === "add");
// Re-running replaces this script's own doors so a changed render takes effect.
const previous = catalog.products.filter((p) => p.uploadBatch === BATCH);
for (const p of previous) {
  const file = `public${p.image}`;
  if (existsSync(file)) unlinkSync(file);
}
catalog.products = catalog.products.filter((p) => p.uploadBatch !== BATCH);
const already = new Set();
const nextCode = () => {
  const used = catalog.products.filter((p) => p.family === "armored").map((p) => Number(p.code.replace(/^T-/, "")) || 0);
  const excluded = JSON.parse(readFileSync("data/desktop-armored-exclusions.json", "utf8")).excluded.map((e) => Number(e.wouldHaveBeen.replace(/^T-/, "")) || 0);
  const own = previous.map((p) => Number(p.code.replace(/^T-/, "")) || 0);
  // keep the code this script assigned before, so a re-run does not renumber it
  return own.length ? Math.min(...own) : 1 + Math.max(...used, ...excluded);
};

async function fetchBytes(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

const added = [];
for (const door of toAdd) {
  if (already.has(door.code)) {
    console.log(`elsalam ${door.code} already imported, skipping`);
    continue;
  }
  // The product page names its own 1200px image; read it rather than guess.
  const pageUrl = `https://elsalam-decoration.com/en/product/${{ "324": 11, "375": 12, "610": 13, "1422": 10, "2412": 14 }[door.code]}/${door.code}`;
  const page = (await fetchBytes(pageUrl)).toString("utf8");
  const imageName = page.match(/[0-9]+_[0-9a-f]+_1200\.webp/)?.[0];
  if (!imageName) throw new Error(`no 1200px image found on ${pageUrl}`);
  const imageUrl = `https://elsalam-decoration.com/img/products/${imageName}`;
  const bytes = door.render ? readFileSync(door.render) : await fetchBytes(imageUrl);
  const sha = createHash("sha256").update(bytes).digest("hex");
  const id = `te${sha.slice(0, 6)}`;
  const label = `T-${nextCode()}`;

  const { encoded, placement, sourceWidth, sourceHeight, width, height } = await renderOnCanvas(bytes);
  const fileName = `${id}-${createHash("sha256").update(encoded).digest("hex").slice(0, 10)}.webp`;
  writeFileSync(join(OUT_DIR, fileName), encoded);
  const keptSource = door.render ?? `${SRC_DIR}/${id}.webp`;
  if (!door.render) writeFileSync(keptSource, bytes);

  const product = {
    id,
    slug: `${CATEGORY}-${label.toLowerCase()}-${id}`,
    family: "armored",
    category: CATEGORY,
    categoryName: { ...CATEGORY_NAME },
    name: { ar: `باب مصفح تركي ${label}`, en: `Turkish Armored Door ${label}` },
    code: label,
    description: { ...DESCRIPTION },
    image: `/catalog/branded/${fileName}`,
    originalImage: keptSource,
    sourceUrl: pageUrl,
    sourceImageUrl: imageUrl,
    sourceSha256: sha,
    uploadBatch: BATCH,
    elsalamCode: door.code,
    ...(door.render ? { renderSource: "13-elmelegi-flush-v6.webp" } : {}),
    sourceWidth,
    sourceHeight,
    imageWidth: width,
    imageHeight: height,
    placement,
  };
  catalog.products.push(product);
  added.push(product);
  console.log(`elsalam ${door.code} -> ${label}  (${sourceWidth}x${sourceHeight} -> placement ${placement.width}x${placement.height} at ${placement.left},${placement.top}; ${(encoded.length / 1024).toFixed(0)} KB q${QUALITY})`);
}

const slugs = catalog.products.map((p) => p.slug);
if (new Set(slugs).size !== slugs.length) throw new Error("duplicate slug after import");
catalog.generatedAt = new Date().toISOString();
writeFileSync("data/catalog.json", `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`added ${added.length}; skipped by decision: ${decisions.doors.filter((d) => d.decision === "skip").map((d) => d.code).join(", ")}; catalogue now ${catalog.products.length} products, ${catalog.products.filter((p) => p.family === "armored").length} armored`);
