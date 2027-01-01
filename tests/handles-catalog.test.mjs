import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const manifest = JSON.parse(await readFile('data/handle-import.json', 'utf8'));
test('Door handles is a standalone family with every supplied model and finish', async () => {
  const handles = catalog.products.filter(p => p.family === 'handles');
  assert.equal(handles.length, 18);
  assert.deepEqual(new Set(handles.map(p => p.code)), new Set(manifest.handles.map(p => p.code)));
  assert.equal(catalog.categories.find(c => c.family === 'handles').ar, 'مقابض الأبواب');
  for (const product of handles) {
    const source = manifest.handles.find(p => p.code === product.code);
    assert.equal(product.sourceSha256, source.sourceSha256);
    assert.equal(product.category, 'door-handles');
    const image = await sharp(`public${product.image}`).metadata();
    assert.equal(image.width, 1200); assert.equal(image.height, 1500);
  }
  for (const code of ['701', '701 BLACK', '701 BRONZE', '702', '702 BLACK', '702 BRONZE']) {
    assert.ok(handles.some(p => p.code === code), code);
  }
});
