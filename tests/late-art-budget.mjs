// Read-only hypothetical offline-shell totals. This does not seal a worker,
// change a size guard, or turn a development preview into an installable app.
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,join} from 'node:path';
import {nonAudioLimit as limit} from '../tools/offline-budget.mjs';
const root=resolve('docs'),source=process.env.KELP_ART_BASELINE;
assert(source,'Set KELP_ART_BASELINE to the frozen code-only docs folder');
const predecessor=process.env.KELP_TROPHY_BASELINE;
const old=process.env.KELP_PREVIOUS_RELEASE;
const coreLimit=600*1024,possible=6.5*1024*1024;
async function inventory(dir){
 const files=(await readdir(dir,{recursive:true,withFileTypes:true})).filter(p=>p.isFile())
   .map(p=>relative(dir,join(p.parentPath,p.name))).filter(p=>!p.startsWith('.')&&p!=='sw.js').sort();
 return Object.fromEntries(await Promise.all(files.map(async f=>[f,await readFile(join(dir,f))])))
}
const digest=(buffer,format='hex')=>createHash('sha256').update(buffer).digest(format);
const total=(r,keep=()=>true)=>Object.entries(r).reduce((sum,[f,b])=>sum+(keep(f)?b.length:0),0);
const core=p=>!/\.(webp|mp3)$/.test(p);
const audio=p=>p.endsWith('.mp3');
async function metrics(r){
 const workerBody=await readFile('tools/worker.js');
 const real=Object.fromEntries(Object.keys(r).sort().map(f=>[f,digest(r[f],'base64')]));
 const predictedWorker=createHash('sha256').update(JSON.stringify(real)).update(workerBody).digest('hex').slice(0,16);
 const nonAudio=total(r,p=>!audio(p)),onlyAudio=total(r,audio);
 return {files:Object.keys(r).length,nonAudio,audio:onlyAudio,core:total(r,core),total:nonAudio+onlyAudio,
  predictedWorker,nonAudioHeadroom:limit-nonAudio,coreHeadroom:coreLimit-total(r,core)-1,totalHeadroom:13*1048576+20*1664*1024-nonAudio-onlyAudio-1}
}
const a=await inventory(root),base=await inventory(resolve(source));
const matches=(prefix)=>Object.keys(base).filter(f=>prefix(f)).every(f=>a[f]?.equals(base[f]));
assert(matches(audio));assert(matches(f=>/^assets\/(guide|boards)\//.test(f)));
const tracks=Object.keys(a).filter(audio);assert.equal(tracks.length,24);
assert(tracks.every(f=>a[f].length<=1664*1024));
const stagedArt=Object.keys(a).filter(f=>f.endsWith('.webp')&&!base[f]);
assert.equal(stagedArt.length,11);
assert.equal(stagedArt.filter(f=>f.startsWith('assets/guide/')).length,5);
assert.equal(stagedArt.filter(f=>f.startsWith('assets/late/')).length,6);
const stage=await metrics(a),unchanged=await metrics(base);
const compactVariant=process.env.KELP_COMPACT_ART;
let compact;
if(compactVariant){
 const r={...a},dirs=resolve(compactVariant);
 for(const f of stagedArt)r[f]=await readFile(join(dirs,...f.slice('assets/'.length).replace(/^late\//,'sprites/').split('/')));
 compact=await metrics(r)
}
let trophy;
if(predecessor&&old){
 const proposed=await inventory(resolve(predecessor)),exact10=await inventory(resolve(old));
 const files=new Set([...Object.keys(proposed),...Object.keys(exact10)]);
 const deltas=[...files].filter(f=>!audio(f)).map(f=>[f,(proposed[f]?.length||0)-(exact10[f]?.length||0)]);
 const net=deltas.reduce((n,v)=>n+v[1],0),gross=deltas.reduce((n,v)=>n+Math.max(0,v[1]),0);
 const coreGross=deltas.filter(([f])=>core(f)).reduce((n,v)=>n+Math.max(0,v[1]),0);
 assert(tracks.every(f=>exact10[f]?.equals(a[f])&&proposed[f]?.equals(a[f])));
 const projected=x=>({nonAudio:x.nonAudio+gross,core:x.core+coreGross,total:x.total+gross,
   hypothetical6_5Headroom:possible-1-x.nonAudio-gross,strictCoreHeadroom:coreLimit-1-x.core-coreGross});
 trophy={net,gross,coreGross,strongProjection:projected(stage),compactProjection:compact&&projected(compact)};
}
const currentWorker=(await readFile(join(root,'sw.js'),'utf8')).match(/const RELEASE="([a-f0-9]+)"/)?.[1];
if(process.env.KELP_EXPECT_SEALED==='1')assert.equal(currentWorker,stage.predictedWorker);
else assert.equal(currentWorker,(await readFile(join(source,'sw.js'),'utf8')).match(/const RELEASE="([a-f0-9]+)"/)?.[1]);
console.log(JSON.stringify({strong:stage,compact,unchanged,trophy,currentWorker,
 independentlyMeasuredRuntimeDelta:stage.core-unchanged.core,
 exactArtHashes:Object.fromEntries(stagedArt.map(f=>[f,digest(a[f])])),
 exactTrackHashes:Object.fromEntries(tracks.map(f=>[f,digest(a[f])])),
 originalBoardsAndGuideUnmodified:true},null,2));
