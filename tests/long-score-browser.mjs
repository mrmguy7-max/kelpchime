import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop} from './ui.mjs';
import {trial,orders} from './plans.mjs';
import {registeredPlans} from './registered-plans.mjs';
import {trackFor} from '../docs/map-layout.js';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {pinnedPrior} from './pinned-prior.mjs';
import {normalScore} from '../docs/scores.js';
import {currentRecipe} from './scenario.mjs';
import {releaseOf} from './release-origin.mjs';

const id=7,mode='surge';
const historical=process.argv.includes('--historical'),oldActive=process.env.KELP_SCORE2_PINNED_DOCS;
if(historical)assert.equal(await releaseOf(oldActive),'5cd91685fea45294','Exact packaged current-map Score2 required');
const revision=historical?2:normalScore(mode),edition=historical?'extended':'coastScore',finalWave=historical?18:28;
const m=new Map();
const mem={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
const original=trial(id,mode,undefined,{layout:null}).game;
assert.equal(original.s.mode,'won');
original.s.runId='browser-old-skiff-fixture';
const prior={id,runId:original.s.runId,...original.s.receipt};
mem.setItem(KEY,JSON.stringify({schema:3,selected:mode,charts:{
  [mode]:{stars:levels.map(l=>l.id===id?3:0),wins:{[id]:original.s},receipt:prior,
  last:id,passage:{version:1,through:null},probes:{}}
},prefs:{muted:true,speed:3,autoNext:false}}));
const log=new LogBook(mem);
const oldEncore=log.freeWatch(id,()=>{});assert(oldEncore?.start());for(let i=0;i<95;i++)oldEncore.step();
assert(log.checkpoint(oldEncore));
const legacy=mem.getItem(runKey(id,mode,true));
assert(log.select(mode,true,revision));
const fresh=new Game(id,()=>{},mode,{revision});
const q=orders(id,mode,historical?registeredPlans(id,mode,2)[0]:currentRecipe(id,mode).slice(0,2));
while(fresh.s.wave<fresh.level.waves.length-1){
 assert.equal(fresh.s.mode,'plan');
 while(q.length){const [f,i,k]=q[0];if(!fresh[f](i,k))break;q.shift()}
 assert(fresh.start());
 while(fresh.s.mode==='sail'){fresh.step();assert(fresh.s.tick<7500)}
}
assert(log.checkpoint(fresh));
assert(log.select(mode,true,1));
const seed=[...m];
const read=(p,key)=>p.evaluate(k=>localStorage.getItem(k),key);
async function chart(t){
 await t.act('chart');await t.act('sea','[data-id="1"]');await t.act('island','[data-id="7"]');
}
const {server,url}=await serve(0,historical?oldActive:process.env.KELP_DOCS);
const browser=await launch(),archive=await pinnedPrior();
async function archivedPlay(profile,name){
 const c=await contextFor(browser,profile);
 try{
  const t=await watchPage(c,archive.url,'pinned-original-score-'+name);
  await t.offlineReady();
  await t.p.evaluate(entries=>{for(const [key,value] of entries)localStorage.setItem(key,value)},seed);
  await t.p.reload();await t.ready();await t.offlineReady();await c.setOffline(true);
  assert.match(await t.p.locator('#utility').innerText(),/Surge · Original/i);
  await chart(t);assert.match(await t.p.locator('#destination .trip').textContent(),/12 waves/);
  await t.act('free','[data-id="7"]');await t.panel('pause').waitFor();
  assert.match(await t.panel('pause').innerText(),/Wave 1 of 6 · Freeplay/);
  assert.deepEqual(JSON.parse(await read(t.p,runKey(id,mode,true))).state,oldEncore.s);
  assert.equal(await read(t.p,runKey(id,mode,true)),legacy);t.noErrors();
 }finally{await c.close()}
}
try{
 for(const [name,profile] of process.argv.includes('desktop')?[['desktop',desktop]]:[['compact',compact]]){
  await archivedPlay(profile,name);
  const ctx=await contextFor(browser,profile);
  const t=await watchPage(ctx,url,'long-score-'+name);
  await t.offlineReady();
  await t.p.evaluate(entries=>{localStorage.clear();for(const [key,value] of entries)localStorage.setItem(key,value)},seed);
  await t.p.reload();await t.ready();await t.offlineReady();
  // The old score is read/played above via the pinned old binary only.
  await ctx.setOffline(true);
  assert.match(await t.p.locator('#utility').innerText(),/Surge/i);
  await t.act('difficulty');
  assert.equal(await t.p.locator('#sheet [data-do=selectMode]').count(),3);
  assert.equal(await t.p.locator('#sheet [data-do=selectMode][aria-pressed=true]:visible').count(),1);
  assert.match(await t.panel('difficulty').locator('.sheethead').innerText(),/Current: Surge/i);
  assert.doesNotMatch(await t.panel('difficulty').innerText(),/Original|Expanded/i);
  await t.act('dismiss');await chart(t);
  assert.match(await t.p.locator('#destination .trip').textContent(),new RegExp(finalWave+' waves'));
  assert.equal(await t.button('sail').count(),1);
  assert.equal(await t.button('free').count(),0);
  assert.equal(await read(t.p,runKey(id,mode,true)),legacy);
  await t.act('sail');
  await t.p.locator('#seabed').waitFor({state:'hidden'});
  await t.act('start');
  await t.p.locator('#banner:visible,.inlineTip:visible').filter({hasText:'Skiff approaches'}).first().waitFor();
  await t.p.locator('.forecast .waveName').filter({hasText:/^Skiff \d+%$/}).waitFor({timeout:12000});
  await t.screenshot('skiff');
  await t.p.locator('#banner:visible,.inlineTip:visible').filter({hasText:'Skiff signals Gate B'}).first().waitFor({timeout:12000});
  await t.finishWave(true);
  const updated=JSON.parse(await read(t.p,KEY));
  assert.equal(updated.charts[mode].receipt.wave,12);
  const family=trackFor(id,fresh.s.layout);
  assert.equal(updated.charts[mode][edition][family?family+'Receipt':'receipt'].wave,finalWave);
  assert.equal(await read(t.p,runKey(id,mode,true)),legacy);
  await t.act('free','[data-id="7"]');
  const currentFree=runKey(id,mode,true,revision,fresh.s.layout);
  const saved=JSON.parse(await read(t.p,currentFree));
  assert.equal(saved.state.layout,fresh.s.layout);
  assert.equal(saved.campaignRunId,updated.charts[mode][edition][family?family+'Wins':'wins'][id].runId);
  assert.deepEqual(JSON.parse(await read(t.p,runKey(id,mode,true))).state,oldEncore.s);
  assert.equal(await read(t.p,runKey(id,mode,true)),legacy);
  t.noErrors();
  console.log(name,'pinned old Freeplay exact tick 95; current-only score, Skiff Gate B, real wave-'+finalWave+' payout and matching Freeplay');
  await ctx.close()
 }
}finally{await browser.close();server.close();await archive.close()}
