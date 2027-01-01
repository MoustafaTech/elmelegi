import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

const catalog = JSON.parse(await readFile("data/catalog.json", "utf8"));
const images = JSON.parse(await readFile("data/responsive-images.json", "utf8"));

test("catalogue routes are prerendered, including the interior collections", async () => {
  const manifest = JSON.parse(await readFile(".next/prerender-manifest.json", "utf8"));
  for (const lang of ["ar", "en"]) {
    for (const route of ["products", ...["armored", "interior", "handles", "flooring", "panels"].map(f => `category/${f}`), "collection/wpc-interior-doors", "collection/wooden-interior-doors", "collection/turkish-egyptian-interior-doors", "collection/door-handles"]) {
      assert.ok(manifest.routes[`/${lang}/${route}`], `${lang}/${route} must not render per visitor`);
    }
  }
});

test("every product has smaller prebuilt images and an undistorted detail image", async () => {
  let thumbnails = 0;
  let originals = 0;
  for (const product of catalog.products) {
    const variants = images[product.image];
    assert.ok(variants, product.slug);
    for (const width of [...new Set([96, 384, 640, 1200].map(w => Math.min(w, variants.width)))]) {
      const file = `public/catalog/responsive/${variants.hash}-${width}.webp`;
      const metadata = await sharp(file).metadata();
      assert.equal(metadata.width, width, product.slug);
      assert.ok(Math.abs(metadata.height - width * (product.imageHeight ?? 1500) / (product.imageWidth ?? 1200)) <= 1, product.slug);
    }
    thumbnails += (await stat(`public/catalog/responsive/${variants.hash}-384.webp`)).size;
    originals += (await stat(`public${product.image}`)).size;
  }
  assert.ok(thumbnails < originals * 0.2, "grid images must be substantially lighter than full-size renders");
});
