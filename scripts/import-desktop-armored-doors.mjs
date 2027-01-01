/**
 * Replace the armored door collection with the renders in
 * data/source-images/armored-doors-left  and  .../armored-doors-right
 * (formerly the Desktop's "armored doors - left" / "- right" folders).
 *
 * Every PNG in those two folders becomes one product, in folder order (left
 * first, then right), coded T-101 upward. The five elsalam doors are removed.
 *
 * Canvas (scripts/lib/render-canvas.mjs). Every product ships at 1200x1500 so that cards and
 * product pages are the same size everywhere. These sources are a different
 * shape (mostly 2:3, a few odd ones), and nothing may be cropped or stretched,
 * so each is fitted inside the canvas and the gap is filled by clamping the
 * photo's outermost strip outward: every row or column of fill carries exactly
 * the colour of the photo's edge at that row or column, so a wall keeps being
 * a wall and nothing from the interior of the scene leaks into the margin.
 * (Blurring a stretched copy of the whole photo was tried first; it ghosted
 * furniture and ceiling lights into the margins.) A light blur softens the
 * streaks and a gentle outward darkening makes the margin recede. The original
 * pixels sit untouched in the centre; `placement` records where.
 * The ten sub-600px files are enlarged to fit (Lanczos); at native size they
 * would be under 40% of the canvas and the fill would dominate.
 *
 * Encoding. Output is WebP at quality 82 —
 * measured against a lossless reference, that holds the mean per-channel error
 * under 2/255, which is below what the eye picks up, at roughly 100 KB a file.
 * Going to q90 nearly doubles the size for a change that is not visible at 2x
 * zoom on brushed-steel hardware. The ten small 460px files upscale; they were
 * included at the owner's request and will read softer than the rest.
 *
 * Visitors never download these directly — next/image serves ~14 KB AVIF — so
 * the point of the smaller source is deploy weight and optimizer cold-start.
 *
 * Filenames are addressed by a hash of the ENCODED OUTPUT, not of the source.
 * /catalog is served `immutable` for a year, so a URL may never be reused for
 * different bytes — an earlier pass did exactly that and browsers kept showing
 * the previous, cropped render inside a box sized for the new one. Hashing the
 * output means any change to the crop, size or quality necessarily changes the
 * URL, so the immutable promise stays true and re-encoding is always safe.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { QUALITY, renderOnCanvas } from "./lib/render-canvas.mjs";

const FOLDERS = [
  { dir: "data/source-images/armored-doors-left", side: "left" },
  { dir: "data/source-images/armored-doors-right", side: "right" },
];
const CATEGORY = "turkish-armored-doors";
const CATEGORY_NAME = { ar: "أبواب مصفحة تركي", en: "Turkish Armored Doors" };
const DESCRIPTION = { ar: "باب مصفح تركي بتصميم عصري", en: "Contemporary Turkish armored door" };
const OUT_DIR = "public/catalog/branded";
const SRC_DIR = "data/source-images/armored-desktop";
const FIRST_CODE = 101;

// Files deliberately left out (data/desktop-armored-exclusions.json). Matched on
// the source hash prefix so a renamed file is still caught. The code number the
// file would have taken is consumed anyway, so nothing after it renumbers.
const exclusions = JSON.parse(readFileSync("data/desktop-armored-exclusions.json", "utf8")).excluded;
const isExcluded = (sha) => exclusions.some((e) => sha.startsWith(e.sourceSha256));
// A file that replaces an excluded one takes the excluded file's code, wherever
// it happens to sort in the folder, and does not advance the sequence.
const pinnedCode = (sha) => exclusions.find((e) => e.replacedBy && sha.startsWith(e.replacedBy.sourceSha256))?.wouldHaveBeen;

const catalogPath = "data/catalog.json";
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
mkdirSync(SRC_DIR, { recursive: true });

// 1. Retire the current armored doors and their renders.
// Only this script's own doors are replaced; the elsalam import owns the rest.
const retired = catalog.products.filter((p) => p.family === "armored" && p.uploadBatch !== "2026-08-23-armored-doors-elsalam");
const retiredSlugs = retired.map((p) => p.slug);
for (const p of retired) {
  const file = `public${p.image}`;
  if (existsSync(file)) unlinkSync(file);
}
catalog.products = catalog.products.filter((p) => p.family !== "armored");

// 2. Import the desktop renders in folder order.
const sources = FOLDERS.flatMap(({ dir, side }) =>
  readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".png"))
    .sort()
    .map((f) => ({ path: join(dir, f), file: f, side })),
);

const added = [];
let code = FIRST_CODE;
for (const src of sources) {
  const bytes = readFileSync(src.path);
  const sha = createHash("sha256").update(bytes).digest("hex");
  const id = `td${sha.slice(0, 6)}`;
  if (isExcluded(sha)) {
    console.log(`skipping ${src.file} (would have been T-${code}): excluded`);
    code += 1;
    continue;
  }
  const pinned = pinnedCode(sha);
  const label = pinned ?? `T-${code}`;
  if (pinned) console.log(`${src.file} replaces ${pinned}`);
  const { encoded, placement, sourceWidth, sourceHeight, width, height } = await renderOnCanvas(bytes);
  const imageName = `${id}-${createHash("sha256").update(encoded).digest("hex").slice(0, 10)}.webp`;
  writeFileSync(join(OUT_DIR, imageName), encoded);

  // Keep the original beside the others so the provenance chain is intact.
  const keptSource = `${SRC_DIR}/${id}.png`;
  writeFileSync(keptSource, bytes);

  if (!pinned) code += 1;
  added.push({
    id,
    slug: `${CATEGORY}-${label.toLowerCase()}-${id}`,
    family: "armored",
    category: CATEGORY,
    categoryName: { ...CATEGORY_NAME },
    // Descriptive name, bare code — same shape as the wall panels. "Turkish" in the
    // name (not just the category) is what makes a search for it rank doors first.
    name: { ar: `باب مصفح تركي ${label}`, en: `Turkish Armored Door ${label}` },
    code: label,
    description: { ...DESCRIPTION },
    image: `/catalog/branded/${imageName}`,
    originalImage: keptSource,
    sourceUrl: `desktop-upload://2026-08-22-armored-doors-${src.side}/${src.file}`,
    sourceImageUrl: `desktop-upload://2026-08-22-armored-doors-${src.side}/${src.file}`,
    sourceSha256: sha,
    uploadBatch: "2026-08-22-armored-doors-desktop",
    hinge: src.side,
    sourceWidth,
    sourceHeight,
    imageWidth: width,
    imageHeight: height,
    // Where the untouched photo sits on the canvas; everything outside is fill.
    placement,
  });
}

// 3. Sanity before writing anything permanent.
const slugs = catalog.products.map((p) => p.slug).concat(added.map((p) => p.slug));
const dupSlug = slugs.find((s, i) => slugs.indexOf(s) !== i);
if (dupSlug) throw new Error(`duplicate slug: ${dupSlug}`);
const ids = catalog.products.map((p) => p.id).concat(added.map((p) => p.id));
const dupId = ids.find((s, i) => ids.indexOf(s) !== i);
if (dupId) throw new Error(`duplicate id (two identical source files?): ${dupId}`);

catalog.products.push(...added);
catalog.generatedAt = new Date().toISOString();
writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
writeFileSync("../retired-elsalam-armored-slugs.json", `${JSON.stringify(retiredSlugs, null, 2)}\n`);

const totalKb = added.reduce((n, p) => n + readFileSync(`public${p.image}`).length, 0) / 1024;
console.log(`retired ${retired.length} previous desktop doors`);
console.log(`added ${added.length} desktop doors (${added.filter((p) => p.hinge === "left").length} left, ${added.filter((p) => p.hinge === "right").length} right) codes T-${Math.min(...added.map((p) => Number(p.code.slice(2))))}…T-${Math.max(...added.map((p) => Number(p.code.slice(2))))}, ${exclusions.length} excluded`);
console.log(`renders: ${totalKb.toFixed(0)} KB total, ${(totalKb / added.length).toFixed(0)} KB average at q${QUALITY}`);
console.log(`catalogue now ${catalog.products.length} products`);
