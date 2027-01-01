import { readFile, writeFile, mkdir, copyFile, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

// Authoring helper. image_gen performs every scene edit; sharp only encodes/resizes.
const batch = '2026-10-30-wpc-replacement';
const rows = JSON.parse(await readFile('tmp/wpc-refresh/generated.json', 'utf8'));
const downloads = JSON.parse(await readFile('tmp/wpc-refresh/downloads.json', 'utf8'));
const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
if (rows.length !== 17 || new Set(rows.map(r => r.code)).size !== 17) throw new Error('Expected all 17 distinct new doors.');
if (rows.filter(r => r.sourceType === 'pdf').map(r => r.code).join(',') !== '328-1,328-2,74,79') throw new Error('Missing PDF models.');
for (const row of rows) {
  await sharp(row.generatedPath).metadata();
  if (row.sourceSha256 && sha256(await readFile(row.source)) !== row.sourceSha256) throw new Error(`Source changed: ${row.code}`);
}
const retired = catalog.products.filter(p => p.category === 'wpc-interior-doors' && p.uploadBatch !== batch);
const preserved = catalog.products.filter(p => p.category !== 'wpc-interior-doors');
if (retired.length) {
  const manifest = JSON.parse(await readFile('data/wpc-door-import.json', 'utf8'));
  const provenance = JSON.parse(await readFile('data/wpc-image-provenance.json', 'utf8'));
  await writeFile('data/retired-wpc-doors-2026-10-30.json', JSON.stringify({ retiredAt: '2026-10-30', products: retired, manifest, provenance }, null, 2) + '\n');
}
const sourceDir = 'data/source-images/wpc-2026-10-30';
const renderDir = 'output/imagegen/wpc-2026-10-30';
for (const dir of [sourceDir, renderDir, 'public/catalog/branded/wpc']) await mkdir(dir, { recursive: true });
const doors = [];
const products = [];
for (const row of rows) {
  const key = row.code.toLowerCase();
  const source = `${sourceDir}/${key}${path.extname(row.source)}`;
  await copyFile(row.source, source);
  const sourceSha256 = sha256(await readFile(source));
  const generatedPath = `${renderDir}/${key}.png`;
  await copyFile(row.generatedPath, generatedPath);
  const image = `/catalog/branded/wpc/${key}-elmelegi-2026-10-30.webp`;
  await sharp(generatedPath).resize(1200, 1500, { fit: 'fill' }).webp({ quality: 92, effort: 6 }).toFile(`public${image}`);
  const sourceUrl = row.sourceType === 'pdf' ? `customer-upload://WPC%20DOORS..pdf#page=${row.page}` : `customer-upload://Downloads/${encodeURIComponent(path.basename(row.source))}`;
  doors.push({ code: row.code, variant: '', sourceCode: row.sourceCode, sourceType: row.sourceType, page: row.page, source, sourceFilename: path.basename(row.source), sourceSha256, image, generatedPath, prompt: row.prompt, repairPrompt: row.repairPrompt });
  products.push({
    id: `wpc-${key}`, slug: `wpc-interior-doors-${key}`, family: 'interior', category: 'wpc-interior-doors',
    categoryName: { en: 'WPC Interior Doors', ar: 'أبواب داخلية WPC' },
    name: { en: row.sourceCode ? `${row.code} · ${row.en}` : row.en, ar: row.sourceCode ? `${row.code} · ${row.ar}` : row.ar }, code: row.code,
    description: {
      en: `WPC interior door in the ${row.en.toLowerCase()} finish shown, with a matching frame. Contact us to confirm sizes, finish availability and installation details.`,
      ar: `باب داخلي WPC بتشطيب ${row.ar} كما بالصورة، مع حلق مطابق. تواصل معنا لتأكيد المقاسات وتوفر التشطيب وتفاصيل التركيب.`
    },
    image, imageWidth: 1200, imageHeight: 1500, originalImage: source, sourceUrl, sourceImageUrl: sourceUrl, sourceSha256, uploadBatch: batch
  });
}
const manifest = {
  batch, sourcePdf: 'WPC DOORS..pdf', sourcePdfSha256: sha256(await readFile('/Users/work/Desktop/WPC DOORS..pdf')),
  downloadedImageCount: downloads.length, uniqueDownloadedFileCount: new Set(downloads.map(d => d.sha)).size,
  downloadProductCount: 13, pdfProductCount: 4, totalProducts: 17,
  preservedProductsSha256: sha256(JSON.stringify(preserved)),
  notes: 'Three exact duplicate files; two different photographs of model 218. WPC-S01–WPC-S07 are internal references where no model code is readable. PDF page 1 is a cover.',
  downloads: downloads.map(d => ({ filename: d.file, sourceSha256: d.sha, productCode: rows.find(r => r.sourceSha256 === d.sha)?.code ?? (d.index === 6 ? '218' : undefined) })), doors
};
const categories = catalog.categories.map(c => c.slug === 'wpc-interior-doors' ? { ...c, source: 'customer-upload://WPC%20DOORS..pdf+Downloads-2026-10-30' } : c);
await writeFile('data/catalog.json', JSON.stringify({ ...catalog, generatedAt: new Date().toISOString(), categories, products: [...preserved, ...products] }, null, 2) + '\n');
await writeFile('data/wpc-door-import.json', JSON.stringify(manifest, null, 2) + '\n');
await writeFile('data/wpc-image-provenance.json', JSON.stringify({ batch, tool: 'image_gen', sourcePdf: manifest.sourcePdf, theme: 'Warm beige plaster, walnut console, pale stone floor, gold Elmelegi decorations', images: doors }, null, 2) + '\n');
// Keep a recoverable local archive while removing superseded public assets.
if (retired.length) {
  const backupDir = 'output/archive/wpc-before-2026-10-30';
  await mkdir(backupDir, { recursive: true });
  const responsive = JSON.parse(await readFile('data/responsive-images.json', 'utf8'));
  const derived = await readdir('public/catalog/responsive');
  for (const image of retired.flatMap(p => [p.image, ...(p.additionalImages ?? []).map(i => i.image)])) {
    await copyFile(`public${image}`, `${backupDir}/${path.basename(image)}`);
    await rm(`public${image}`);
    const hash = responsive[image]?.hash;
    if (hash) await Promise.all(derived.filter(f => f.startsWith(`${hash}-`)).map(f => rm(`public/catalog/responsive/${f}`, { force: true })));
  }
}
console.log(JSON.stringify({ retired: retired.length, imported: products.length, preserved: preserved.length, total: preserved.length + products.length }));
