import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
const auth=JSON.parse(await fs.readFile(path.join(os.homedir(), 'Library/Application Support/com.vercel.cli/auth.json'),'utf8'));
const project=JSON.parse(await fs.readFile('.vercel/project.json','utf8'));
const files=[];const bytesByHash=new Map();
async function add(file){if(file.startsWith('public/catalog/responsive/') && !process.argv.includes('--include-responsive'))return;const bytes=await fs.readFile(file);const sha=createHash('sha1').update(bytes).digest('hex');files.push({file,sha,size:bytes.length});bytesByHash.set(sha,bytes);}
async function walk(dir){for(const entry of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())await walk(file);else if(entry.isFile())await add(file);}}
for(const dir of ['app','components','lib','public','scripts'])await walk(dir);
for(const entry of await fs.readdir('data'))if(entry.endsWith('.json'))await add('data/'+entry);
for(const entry of await fs.readdir('.'))if(/^(package(-lock)?\.json|tsconfig\.json|next\.config\.ts|next-env\.d\.ts|postcss\.config\..*|vercel\.json|eslint\.config\..*)$/.test(entry))await add(entry);
const payload={name:'elmelegi',project:project.projectId,target:'production',files,projectSettings:{framework:'nextjs'},meta:{flooring:'all-six-brands'}};
const endpoint=`https://api.vercel.com/v13/deployments?teamId=${project.orgId}`;
async function send(){const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify(payload)});const result=await response.json();await fs.writeFile('.vercel/latest-source-deployment.json',JSON.stringify(result));console.log('Status',response.status, result.id??result.error?.code,result.error?.message??result.readyState);return result;}
console.log('Preparing',files.length,'file references');let result=await send();
for(let attempt=0;attempt<4 && result.error?.code==='missing_files';attempt++) {
 const missing=new Set(result.error.missing);let inlineSize=0;let chosen=new Set();
 for(const sha of missing){const data=bytesByHash.get(sha);if(data && inlineSize+data.length<=6_000_000){chosen.add(sha);inlineSize+=data.length;}}
 payload.files=files.map(file=>chosen.has(file.sha)?{file:file.file,data:bytesByHash.get(file.sha).toString('base64'),encoding:'base64'}:file);
 console.log('Inlining',chosen.size,'of',missing.size,'files;',inlineSize,'bytes');
 result=await send();
}
