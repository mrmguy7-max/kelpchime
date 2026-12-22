// Use the real service worker update lifecycle on one disposable origin.
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact} from './ui.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {orders,trial} from './plans.mjs';

const legacyRoot=resolve(process.env.KELP_SCORE_BASELINE||'../kelpchime-side-voyages/baseline/docs');
const worker=async path=>(await readFile(join(path,'sw.js'),'utf8')).match(/const RELEASE="([a-f0-9]+)"/)?.[1];
assert(process.env.KELP_SCORE_BASELINE||await worker(legacyRoot)==='04f61d95a848d995');
assert.notEqual(await worker(legacyRoot),await worker('docs'));
const id=7,mode='surge',oldKey=runKey(id,mode,true),newKey=runKey(id,mode,true,2);
const m=new Map(),mem={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
const original=trial(id,mode).game;assert.equal(original.s.mode,'won');
original.s.runId='older-release-rollback';
mem.setItem(KEY,JSON.stringify({schema:3,selected:mode,charts:{
 [mode]:{stars:levels.map(l=>l.id===id?3:0),wins:{[id]:original.s},receipt:{id,...original.s.receipt,runId:original.s.runId},
   last:id,probes:{},passage:{version:1,through:null}}
},prefs:{muted:true,speed:3,autoNext:false}}));
const oldBook=new LogBook(mem), legacy=oldBook.freeWatch(id,()=>{});
assert(legacy?.start());for(let i=0;i<95;i++)legacy.step();
assert(oldBook.checkpoint(legacy));
const initial=[...m], initialSlot=mem.getItem(oldKey);
const state=(p,key)=>p.evaluate(k=>localStorage.getItem(k),key);
const ledger=async p=>JSON.parse(await state(p,KEY));
const deploy=await mkdtemp(join(tmpdir(),'kelp-score-switch-')), root=join(deploy,'docs');
let local,b,t;
async function route(t){
 await t.act('chart');await t.act('sea','[data-id="1"]');await t.act('island','[data-id="7"]');
}
async function release(t,source,ctx,expanded){
 await cp(source,root,{recursive:true});
 const a=t.p;
 await a.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await a.waitForFunction(()=>window.harbor.status().update,null,{timeout:25000});
 await a.close();
 const q=await watchPage(ctx,local.url,expanded?'long-release':'older-release');
 await q.offlineReady();
 await q.act('difficulty');
 assert.equal((await q.p.locator('#sheet').innerText()).includes('Expanded Surge adds six'),expanded);
 await q.act('dismiss');
 return q;
}
try{
 await cp(legacyRoot,root,{recursive:true});
 local=await serve(0,root);
 b=await launch();const ctx=await contextFor(b,compact);
 t=await watchPage(ctx,local.url,'original-release');
 await t.offlineReady();
 await t.p.evaluate(entries=>{for(const [k,v] of entries)localStorage.setItem(k,v)},initial);
 await t.p.reload();await t.ready();
 await route(t);await t.act('free','[data-id="7"]');await t.panel('pause').waitFor();
 assert.equal(await state(t.p,oldKey),initialSlot);
 await t.act('home');
 t=await release(t,'docs',ctx,true);
 assert.match(await t.p.locator('#utility').innerText(),/Surge · Original/);
 const g=new Game(id,()=>{},mode,{revision:2}),q=orders(id,mode);
 while(g.s.wave+1<g.level.waves.length){
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}
  assert(g.start());while(g.s.mode==='sail')g.step();
 }
 assert.equal(g.s.wave+1,18);
 assert(oldBook.select(mode,true,2));assert(oldBook.checkpoint(g));
 const newerSlot=mem.getItem(runKey(id,mode,false,2));
 await t.p.evaluate(([k,v])=>localStorage.setItem(k,v),[runKey(id,mode,false,2),newerSlot]);
 await t.p.reload();await t.ready();await t.act('difficulty');
 await t.act('selectMode','[data-key="surge"]:not([data-revision])');
 await route(t);await t.act('sail');await t.act('start');await t.finishWave(true);
 await t.act('free','[data-id="7"]');await t.act('start');
 await t.p.waitForTimeout(340);await t.act('pause');
 const a=await state(t.p,newKey);
 assert.ok(JSON.parse(a).state.tick>0);
 const grown=(await ledger(t.p)).charts[mode].extended;
 assert.equal(grown.receipt.wave,18);assert.equal(await state(t.p,oldKey),initialSlot);
 await t.act('home');
 t=await release(t,legacyRoot,ctx,false);
 await route(t);
 assert.match(await t.p.locator('#destination .trip').textContent(),/12 waves/);
 await t.act('free','[data-id="7"]');await t.panel('pause').waitFor();
 assert.equal(await state(t.p,oldKey),initialSlot);
 await t.act('settings');await t.act('toggle','[data-key="contrast"]');await t.act('dismiss');
 assert.equal((await ledger(t.p)).prefs.contrast,true);
 assert.deepEqual((await ledger(t.p)).charts[mode].extended,grown);
 assert.equal(await state(t.p,newKey),a);
 await t.act('home');
 t=await release(t,'docs',ctx,true);
 assert.equal(await state(t.p,newKey),a);assert.equal(await state(t.p,oldKey),initialSlot);
 assert.deepEqual((await ledger(t.p)).charts[mode].extended,grown);
 await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
 await route(t);assert.match(await t.p.locator('#destination .trip').textContent(),/18 waves/);
 await t.act('free','[data-id="7"]');await t.panel('pause').waitFor();
 assert.deepEqual(JSON.parse(await state(t.p,newKey)),JSON.parse(a));
 t.noErrors();
 console.log('Same-origin real worker update, rollback and re-upgrade; both Tide Moorings Freeplay runs and paid receipts retained, older build can still write settings, online and offline');
}finally{
 await b?.close();local?.server.close();await rm(deploy,{recursive:true,force:true});
}
