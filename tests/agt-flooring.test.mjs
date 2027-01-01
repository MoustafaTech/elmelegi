import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import ts from 'typescript';
const catalog=JSON.parse(await readFile('data/catalog.json','utf8'));
const agt=JSON.parse(await readFile('data/agt-flooring.json','utf8'));
const products=catalog.products.filter(p=>p.category==='agt');
test('all 65 AGT models match the nine source page ranges without duplicates',()=>{
 const ranges=[[5,11],[15,22],[28,41],[46,50],[54,59],[63,70],[74,83],[87,90],[95,97]];
 assert.equal(agt.collections.length,9);assert.equal(products.length,65);
 assert.deepEqual(catalog.categories.filter(c=>c.family==='flooring').map(c=>c.slug),['agt','camsan','terra','vario','krono','classen','spc-flooring']);
 assert.ok(products.every(p=>p.category==='agt'));
 assert.deepEqual(products.map(p=>p.agt.page),ranges.flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i)));
 assert.equal(new Set(products.map(p=>p.slug)).size,65);
 assert.deepEqual(products.filter(p=>p.agt.premium).map(p=>p.code),['908','912']);
 assert.ok(products.every(p=>p.categoryName.en === 'AGT' && p.categoryName.ar === 'AGT'));
});
test('every flooring model keeps its room and finish sample',async()=>{
 for(const p of products){
  assert.equal(p.additionalImages.length,1);
  for(const asset of [p.image,...p.additionalImages.map(i=>i.image),`/catalog/agt/page-${String(p.agt.page).padStart(2,'0')}.webp`]) assert.ok((await stat(`public${asset}`)).size>1000,asset);
 }
 for(const c of agt.collections)for(const page of [c.overview,...c.sheets])assert.ok((await stat(`public/catalog/agt/page-${String(page).padStart(2,'0')}.webp`)).size>1000);
});
test('premium tests remain distinct from standard specs and source dimensions are retained',async()=>{
 const source=(await readFile('lib/agt-flooring.ts','utf8')).replace("import data from '@/data/agt-flooring.json';",`const data=${JSON.stringify(agt)};`);
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 const {agtTechnicalSheets,agtTestRows}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
 assert.equal(Object.keys(agtTechnicalSheets).length,13);
 assert.equal(agtTechnicalSheets[26].cycles,6000);assert.equal(agtTechnicalSheets[25].cycles,4000);
 assert.equal(agtTechnicalSheets[26].swelling,15);assert.equal(agtTechnicalSheets[25].swelling,18);
 for(const page of Object.keys(agtTechnicalSheets))for(const lang of ['ar','en'])assert.equal(agtTestRows(Number(page),lang).length,22);
 assert.equal(agt.collections.find(c=>c.slug==='agt-corvina').thickness,7.5);
 assert.equal(agt.collections.find(c=>c.slug==='agt-pruva').width,327);
 assert.equal(agt.collections.find(c=>c.slug==='agt-pera').length,1375);
});
