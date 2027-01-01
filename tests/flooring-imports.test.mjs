import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const expected = { agt: 65, camsan: 43, terra: 13, vario: 19, krono: 4, classen: 106, 'spc-flooring': 7 };
test('all flooring sections preserve every imported entry and documented origin', async () => {
  assert.deepEqual(catalog.categories.filter(c => c.family === 'flooring').map(c => c.slug), Object.keys(expected));
  for (const [brand, count] of Object.entries(expected)) {
    const products = catalog.products.filter(p => p.category === brand);
    assert.equal(products.length, count, brand);
    if (brand === 'agt') continue;
    for (const p of products) {
      assert.equal(p.flooring.country, brand === 'spc-flooring' ? undefined : brand === 'classen' ? 'de' : 'tr');
      assert.ok(p.sourceUrl.endsWith(`#page=${p.flooring.page}`));
      assert.ok(p.flooring.features.length >= 2 && p.flooring.features.length <= 5);
      for (const src of [p.image, ...p.additionalImages.map(i => i.image)]) assert.ok((await stat(`public${src}`)).size > 1000, src);
    }
  }
});

test('SPC keeps all seven PDF finishes and shared thickness options without inventing variants', () => {
  const products = catalog.products.filter(p => p.category === 'spc-flooring');
  assert.deepEqual(products.map(p => p.code), ['1223-24', '1113-37', 'YSD 1328-3', '10381-15', '3014-8', '0050-2', '1359-3']);
  assert.deepEqual(products.map(p => p.flooring.page), [4, 5, 6, 7, 8, 9, 10]);
  for (const product of products) {
    assert.equal(product.flooring.features[0].label.en, 'Available thicknesses');
    assert.equal(product.flooring.features[0].value.en, '4 / 5 mm');
    assert.equal(product.additionalImages.length, 1);
    assert.ok(product.sourceUrl.startsWith('customer-upload://SPC Flooring-1.pdf#page='));
  }
});

test('November uploads merge by model and grade, with one new German Classen decor', async () => {
  const imports = JSON.parse(await readFile('data/flooring-imports.json', 'utf8'));
  assert.deepEqual(imports.review20261107.duplicateUploadsSkipped, ['camsan', 'krono']);
  const newModel = catalog.products.filter(p => p.category === 'classen' && p.code === '64509');
  assert.equal(newModel.length, 1);
  assert.equal(newModel[0].flooring.country, 'de');
  assert.equal(newModel[0].sourceUrl, 'customer-upload://ClassenLaminateFlooring1.pdf#page=3');
  assert.equal(catalog.products.filter(p => p.sourceUrl.startsWith('customer-upload://ClassenLaminateFlooring1.pdf#page=')).length, 94);
  for (const brand of ['classen', 'camsan', 'krono']) {
    const products = catalog.products.filter(p => p.category === brand);
    const identities = products.map(p => JSON.stringify([p.code, p.flooring.series, p.flooring.features]));
    assert.equal(new Set(identities).size, products.length, brand);
  }
  assert.equal(catalog.products.filter(p => p.category === 'camsan' && p.code === '1505').length, 2, 'Distinct wear grades remain available');
});
