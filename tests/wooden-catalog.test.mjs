import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
const catalog=JSON.parse(await readFile('data/catalog.json','utf8'));
const manifest=JSON.parse(await readFile('data/wooden-door-import.json','utf8'));
const products=catalog.products.filter(p=>p.category==='wooden-interior-doors');
test('Interior Doors keeps every unique Wooden Doors source alongside the other interior collections',async()=>{
 assert.deepEqual(catalog.categories.filter(c=>c.family==='interior').map(c=>c.slug),['wpc-interior-doors','wooden-interior-doors','turkish-egyptian-interior-doors']);
 assert.equal(products.length,115);
 assert.deepEqual(new Set(products.map(p=>p.code)),new Set(manifest.doors.filter(d=>!['913-170', '06-EM'].includes(d.code)).map(d=>d.code)));
 assert.equal(catalog.categories.find(c=>c.slug==='wooden-interior-doors').ar,'أبواب خشبية');
 for(const p of products){
  assert.equal(p.sourceSha256,manifest.doors.find(d=>d.code===p.code).sourceSha256);
  const m=await sharp(`public${p.image}`).metadata();
  assert.equal(m.width,1200,p.code);assert.equal(m.height,1500,p.code);assert.equal(m.format,'webp',p.code);
 }
});

test('interior doors use unique source photos and retired duplicate links still work', async () => {
  const interior = catalog.products.filter(p => p.family === 'interior');
  assert.equal(new Set(interior.map(p => p.sourceSha256)).size, interior.length);
  const routes = JSON.parse(await readFile('.next/routes-manifest.json', 'utf8'));
  const pairs = [['913-170', '916-170'], ['06-em', '752-47']];
  for (const [duplicate, canonical] of pairs) {
    assert.ok(interior.some(p => p.slug === `wooden-interior-doors-${canonical}`));
    assert.ok(interior.every(p => p.slug !== `wooden-interior-doors-${duplicate}`));
    const redirect = routes.redirects.find(r => r.source === `/:lang(ar|en)/product/wooden-interior-doors-${duplicate}`);
    assert.equal(redirect?.destination, `/:lang/product/wooden-interior-doors-${canonical}`);
    assert.equal(redirect.statusCode, 308);
  }
});
