import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const catalog=JSON.parse(await readFile('data/catalog.json','utf8'));
const manifest=JSON.parse(await readFile('data/wooden-door-import.json','utf8'));
const renders=JSON.parse(await readFile('tmp/wooden/generated.json','utf8'));
if(renders.length!==117 || manifest.doors.length!==117) throw new Error('All 117 wooden door images must be completed.');
const keys=new Set(manifest.doors.map(r=>r.code));
if(renders.some(r=>!keys.delete(r.code))||keys.size) throw new Error('Missing or duplicate model codes.');
await mkdir('public/catalog/branded/wooden',{recursive:true});
const category={family:'interior',slug:'wooden-interior-doors',source:'customer-upload://Ddoors%20Catalogue-2.pdf',en:'Wooden Doors',ar:'أبواب خشبية'};
const provenance=[];const added=[];
for(const row of renders){
 const hash=createHash('sha256').update(await readFile(row.source)).digest('hex');
 if(hash!==row.sourceSha256)throw new Error(`Source changed: ${row.code}`);
 const filename=`${row.code.toLowerCase()}-elmelegi-v1.webp`;const image=`/catalog/branded/wooden/${filename}`;
 await sharp(row.generatedPath).resize(1200,1500,{fit:'fill'}).webp({quality:94,effort:6}).toFile(`public${image}`);
 provenance.push({...row,image});
 added.push({id:`wooden-${row.code.toLowerCase()}`,slug:`wooden-interior-doors-${row.code.toLowerCase()}`,family:'interior',category:category.slug,categoryName:{en:category.en,ar:category.ar},name:{en:row.code,ar:row.code},code:row.code,description:{en:`Interior door with the ${row.finish} finish and design shown. Ask us to confirm the required size, finish, hardware and installation details.`,ar:`باب داخلي بتشطيب ${row.finish} والتصميم الموضح. تواصل معنا لتأكيد المقاس والتشطيب والإكسسوارات وتفاصيل التركيب المطلوبة.`},image,imageWidth:1200,imageHeight:1500,originalImage:row.source,sourceUrl:`customer-upload://Ddoors%20Catalogue-2.pdf#page=${row.page}`,sourceImageUrl:`customer-upload://Ddoors%20Catalogue-2.pdf#page=${row.page}`,sourceSha256:hash,uploadBatch:'2026-10-05-wooden-interior-doors'});
}
const retired=catalog.products.filter(p=>p.family==='interior'&&!['wpc-interior-doors','wooden-interior-doors'].includes(p.category));
if(retired.length)await writeFile('data/retired-interior-doors-2026-10-05.json',JSON.stringify({categories:catalog.categories.filter(c=>c.family==='interior'&&c.slug!=='wpc-interior-doors'),products:retired},null,2)+'\n');
const retained=catalog.products.filter(p=>p.family!=='interior'||p.category==='wpc-interior-doors');
const categories=catalog.categories.filter(c=>c.family!=='interior'||c.slug==='wpc-interior-doors');
categories.splice(categories.findIndex(c=>c.slug==='wpc-interior-doors')+1,0,category);
await writeFile('data/catalog.json',JSON.stringify({...catalog,generatedAt:new Date().toISOString(),categories,products:[...retained,...added]},null,2)+'\n');
await writeFile('data/wooden-image-provenance.json',JSON.stringify({tool:'image_gen',sourcePdf:manifest.sourcePdf,master:'public/catalog/branded/wpc/d114-c2-10-elmelegi-v1.png',images:provenance},null,2)+'\n');
console.log(JSON.stringify({removed:retired.length,woodenDoors:added.length,wpcDoors:retained.filter(p=>p.category==='wpc-interior-doors').length,total:retained.length+added.length}));
