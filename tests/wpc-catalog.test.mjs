import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const manifest = JSON.parse(await readFile('data/wpc-door-import.json', 'utf8'));
const products = catalog.products.filter(p => p.category === 'wpc-interior-doors');
test('WPC replacement includes the Downloads doors and every PDF model exactly once', async () => {
  assert.equal(catalog.categories.find(c => c.slug === 'wpc-interior-doors').family, 'interior');
  assert.equal(products.length, 17);
  assert.deepEqual(new Set(products.map(p => p.code)), new Set(manifest.doors.map(d => d.code)));
  assert.equal(manifest.downloadedImageCount, 17);
  assert.equal(manifest.uniqueDownloadedFileCount, 14);
  assert.equal(manifest.doors.filter(d => d.sourceType === 'download').length, 13);
  assert.deepEqual(manifest.doors.filter(d => d.sourceType === 'pdf').map(d => d.code), ['328-1', '328-2', '74', '79']);
  assert.ok(manifest.downloads.every(d => products.some(p => p.code === d.productCode)), 'Every downloaded photo must map to a listed door.');
  assert.equal(products.filter(p => p.code === '218').length, 1);
  for (const p of products) {
    const source = manifest.doors.find(d => d.code === p.code);
    assert.equal(p.sourceSha256, source.sourceSha256);
    assert.equal(p.family, 'interior');
    for (const image of [p.image, ...(p.additionalImages ?? []).map(v => v.image)]) {
      const m = await sharp(`public${image}`).metadata();
      assert.equal(m.width, 1200, image);
      assert.equal(m.height, 1500, image);
      assert.equal(m.format, 'webp', image);
    }
  }
});

test('retired WPC models are absent from the public catalogue and search while other products stay identical', async () => {
  const retired = JSON.parse(await readFile('data/retired-wpc-doors-2026-10-30.json', 'utf8'));
  const search = JSON.parse(await readFile('data/search-index.json', 'utf8'));
  const retiredIds = new Set(retired.products.map(p => p.id));
  assert.equal(retiredIds.size, 46);
  assert.ok(catalog.products.every(p => !retiredIds.has(p.id)));
  assert.ok(!retired.products.some(p => JSON.stringify(search).includes(p.slug)));
  // Snapshot after the removal of duplicate wooden doors 913-170 and 06-EM.
  const preserved = catalog.products.filter(p => p.category !== 'turkish-egyptian-interior-doors' && p.category !== 'wpc-interior-doors' && p.family !== 'flooring');
  assert.equal(createHash('sha256').update(JSON.stringify(preserved)).digest('hex'), 'a1d0cbdb6626894c49638512583a8d1890eb336cf7286fb66ee206f1ac865c5e');
  assert.ok(manifest.doors.filter(d => !d.sourceCode).every(d => /^WPC-S\d{2}$/.test(d.code)));
});

test('shared links to every retired WPC model lead to the replacement collection', async () => {
  const retired = JSON.parse(await readFile('data/retired-wpc-doors-2026-10-30.json', 'utf8'));
  const routes = JSON.parse(await readFile('.next/routes-manifest.json', 'utf8'));
  for (const product of retired.products) {
    const redirect = routes.redirects.find(r => r.source === `/:lang(ar|en)/product/${product.slug}`);
    assert.ok(redirect, product.slug);
    assert.equal(redirect.destination, '/:lang/collection/wpc-interior-doors');
    assert.equal(redirect.statusCode, 308);
  }
});
