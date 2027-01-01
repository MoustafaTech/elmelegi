import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const manifest = JSON.parse(await readFile('data/handle-import.json', 'utf8'));
const master = JSON.parse(await readFile('tmp/handles/master-prompt.json', 'utf8'));
const category = { family: 'handles', slug: 'door-handles', source: 'customer-upload://Door%20Handle%20Collection-1.pdf', en: 'Door handles', ar: 'مقابض الأبواب' };
await mkdir('public/catalog/branded/handles', { recursive: true });
const added = [], images = [];
for (const row of manifest.handles) {
  const key = row.code.toLowerCase().replaceAll(' ', '-');
  const render = row.code === '302' ? { ...row, ...master } : JSON.parse(await readFile(`tmp/handles/renders/${key}.json`, 'utf8'));
  const hash = createHash('sha256').update(await readFile(row.source)).digest('hex');
  if (hash !== row.sourceSha256 || render.code !== row.code) throw new Error(`Source mismatch: ${row.code}`);
  const image = `/catalog/branded/handles/${key}-elmelegi-v1.webp`;
  await sharp(render.generatedPath).resize(1200, 1500, { fit: 'fill' }).webp({ quality: 94, effort: 6 }).toFile(`public${image}`);
  images.push({ ...render, image });
  const finish = { Black: 'أسود', Silver: 'فضي', Bronze: 'برونزي' }[row.finish];
  added.push({ id: `handle-${key}`, slug: `door-handles-${key}`, family: 'handles', category: category.slug, categoryName: { en: category.en, ar: category.ar }, name: { en: row.code, ar: row.code }, code: row.code, description: { en: `Door handle in the ${row.finish.toLowerCase()} finish shown, with its matching keyhole plate. Contact us to confirm door compatibility, dimensions, included hardware and availability.`, ar: `مقبض باب باللون ${finish} الموضح مع قاعدة فتحة المفتاح المطابقة. تواصل معنا لتأكيد ملاءمته للباب والمقاسات والإكسسوارات المرفقة والتوافر.` }, image, imageWidth: 1200, imageHeight: 1500, originalImage: row.source, sourceUrl: `${category.source}#page=${row.page}`, sourceImageUrl: `${category.source}#page=${row.page}`, sourceSha256: hash, uploadBatch: '2026-10-05-door-handles' });
}
if (added.length !== 18 || new Set(added.map(p => p.code)).size !== 18) throw new Error('Expected 18 unique handle models');
const categories = catalog.categories.filter(c => c.family !== 'handles');
categories.splice(categories.findLastIndex(c => c.family === 'interior') + 1, 0, category);
await writeFile('data/catalog.json', JSON.stringify({ ...catalog, generatedAt: new Date().toISOString(), categories, products: [...catalog.products.filter(p => p.family !== 'handles'), ...added] }, null, 2) + '\n');
await writeFile('data/handle-image-provenance.json', JSON.stringify({ tool: 'image_gen', sourcePdf: manifest.sourcePdf, master: 'public/catalog/branded/handles/302-elmelegi-master-v1.png', images }, null, 2) + '\n');
console.log({ handles: added.length, total: catalog.products.filter(p => p.family !== 'handles').length + added.length });
