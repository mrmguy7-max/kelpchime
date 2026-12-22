import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {currentCheckpoint} from './scenario.mjs';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact} from './ui.mjs';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {initial,id,mode,earlierId} from './score-keel-fixture.mjs';
import {trackFor} from '../docs/map-layout.js';
import {assertWorker,pointRelease,releaseOf} from './release-origin.mjs';

const historical=process.argv.includes('--historical'),archive=process.env.KELP_SCORE2_PINNED_DOCS;
if(historical)assert.equal(await releaseOf(archive),'5cd91685fea45294','Exact packaged current-map Score2 required');
const {disk,g:legacyGame,post:legacyPost}=initial(true);
const revision=historical?2:normalScore(mode),wave=historical?32:44;
const edition=historical?'extended':'coastScore',g=historical?legacyGame:currentCheckpoint(id,wave,mode).game;
const p=historical?legacyPost:4,refit=g.refund(p),family=trackFor(id,g.s.layout);
const oldWatchKey=runKey(id,mode,false,2,legacyGame.s.layout),oldWatch=disk.getItem(oldWatchKey);
if(!historical){
 const keeper=new LogBook(disk,false,true);
 assert(keeper.select(mode,true,revision));keeper.last=id;
 assert(keeper.checkpoint(g));assert(keeper.save());
 assert.equal(disk.getItem(oldWatchKey),oldWatch);
}
const initialWallet=g.s.money,oldKey=runKey(earlierId,mode,true),old=disk.getItem(oldKey);
const baseline=process.env.KELP_SCORE_BASELINE&&resolve(process.env.KELP_SCORE_BASELINE);
if(baseline)assert(historical,'Set --historical for the prior Score2/legacy Keel rollout only');
const candidate=historical?archive:'docs';
const candidateRelease=await releaseOf(candidate),priorRelease=process.env.KEEL_LEGACY_WORKER||'4cbc8978f12e09e2';
if(baseline)assert.equal(await releaseOf(baseline),priorRelease);
const stage=baseline?await mkdtemp(join(tmpdir(),'kelp-combined-score-')):null;
const working=stage&&join(stage,'docs'),fresh=runKey(id,mode,true,revision,g.s.layout);
let directory,b,t;
const stored=(t,key)=>t.p.evaluate(k=>localStorage.getItem(k),key);
async function route(t,id){
 await t.act('chart');
 await t.act('sea','[data-id="'+levels[id].chapter+'"]');
 await t.act('island','[data-id="'+id+'"]');
}
async function swap(t,source,ctx,expanded){
 await pointRelease(working,source);
 await t.p.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await t.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:27000});
 await assertWorker(t,expanded?priorRelease:candidateRelease);
 await t.p.close();
 const q=await watchPage(ctx,directory.url,expanded?'combined-replay':'original-replay');
 await q.offlineReady();
 await assertWorker(q,expanded?candidateRelease:priorRelease);
 assert.equal((await fetch(new URL('keel-custody.js',directory.url))).status,expanded?200:404);
 if(expanded){
  await q.act('difficulty');
  assert.equal(await q.p.locator('#sheet [data-do=selectMode]').count(),3);
  assert.doesNotMatch(await q.p.locator('#sheet').innerText(),/Original campaign saves/);
  await q.act('dismiss')
 }
 return q
}
try{
 if(stage)await pointRelease(working,candidate);
 directory=await serve(0,working||candidate);b=await launch();
 const {url}=directory;
 const ctx=await contextFor(b,compact);t=await watchPage(ctx,url,'combined-keel-compact');
 await t.offlineReady();await assertWorker(t,candidateRelease);
 await t.p.evaluate(list=>{for(const [key,val] of list)localStorage.setItem(key,val)},[...disk.m]);
 await t.p.reload();await t.ready();await t.offlineReady();
 await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await t.p.locator('#hud h2').innerText(),'Countercurrent Arch');
 assert.match(await t.p.locator('#hud').innerText(),new RegExp('Wave '+wave+'/'+wave,'i'));
 assert.equal(await t.money(),initialWallet);
 await t.issue(['sell',p]);assert.equal(await t.money(),initialWallet+refit);
 await t.issue(['build',p,'keel']);
 for(const branch of [0,1,1])await t.issue(['upgrade',p,branch]);
 assert.equal(await t.money(),initialWallet+refit-825);
 await t.site(p+1);
 assert.match(await t.p.locator('#keelCoverage').innerText(),/1 · Gate [AB].+2 · Gate [AB]/s);
 await t.screenshot('two-outlets');
 await t.act('cancel');
 await t.p.evaluate(async()=>{
   const {Board}=await import('./board.js'),prev=Board.prototype.emit;
   window.keelOutletsHit=[];
   Board.prototype.emit=function(e){if(e.kind==='crest')keelOutletsHit.push(e.outlet);return Reflect.apply(prev,this,[e])};
 });
 await t.act('start');
 await t.p.waitForFunction(()=>new Set(window.keelOutletsHit).size===2,null,{timeout:45000});
 await t.act('pause');await t.panel('pause').waitFor();
 const saved=await t.state(id,mode,false,revision);
 assert.equal(saved.mode,'sail');assert.equal(saved.scoreRevision,revision);
 assert.ok(saved.towers[p].crest.every(x=>x.next>0));
 await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();await t.act('go');
 await t.panel('pause').waitFor();assert.deepEqual(await t.state(id,mode,false,revision),saved);
 await t.act('resume');await t.act('site','[data-id="'+p+'"]');
 assert.match(await t.p.locator('#commands').innerText(),/Refit Keel between waves/);
 assert.equal(await t.button('sell').count(),0);
 assert.equal(await t.button('upgrade').count(),0);
 await t.act('cancel');await t.finishWave(true);
 const ledger=await t.p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
 assert.equal(ledger.schema,3);
 assert.equal(ledger.charts[mode][edition].keelSchema,1);
 assert.equal(ledger.charts[mode][edition][family?family+'Receipt':'receipt'].wave,wave);
 assert.equal(ledger.charts[mode].receipt.wave,12);
 assert.equal(await stored(t,oldKey),old);
 if(!historical)assert.equal(await stored(t,oldWatchKey),oldWatch);
 t.noErrors();console.log('Tempest, paid full Keel and verified both outlets; exact paused offline restore, no live refit; wave '+wave+' credit and legacy wave 12 receipt intact.');

 if(stage){
  await t.act('free','[data-id="'+id+'"]');
  await t.act('start');
  await t.p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.state?.tick>0,fresh);
  await t.act('pause');await t.panel('pause').waitFor();
  const active=await stored(t,fresh);
  assert.equal(JSON.parse(active).schema,5);
  assert.ok(JSON.parse(active).state.towers[p]?.type==='keel');
  assert.ok(JSON.parse(active).state.tick>0);
  await t.act('home');await ctx.setOffline(false);
  t=await swap(t,baseline,ctx,false);
  await route(t,earlierId);
  assert.match(await t.p.locator('#destination .trip').textContent(),/12 waves/);
  await t.act('free','[data-id="'+earlierId+'"]');await t.panel('pause').waitFor();
  assert.equal(await stored(t,oldKey),old);assert.equal(await stored(t,fresh),active);
  await t.act('settings');await t.act('toggle','[data-key="contrast"]');await t.act('dismiss');
  const previous=JSON.parse(await stored(t,KEY));
  assert.equal(previous.prefs.contrast,true);
  assert.deepEqual(previous.charts[mode].extended,ledger.charts[mode].extended);
  assert.equal(await stored(t,oldKey),old);assert.equal(await stored(t,fresh),active);
  t.noErrors();await t.act('home');
  t=await swap(t,candidate,ctx,true);
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await route(t,id);
  assert.match(await t.p.locator('#destination .trip').textContent(),/32 waves/);
  await t.act('free','[data-id="'+id+'"]');await t.panel('pause').waitFor();
  assert.equal(await stored(t,fresh),active);
  assert.equal(await stored(t,oldKey),old);
  assert.deepEqual(await t.state(id,mode,true,2),JSON.parse(active).state);
  assert.deepEqual(JSON.parse(await stored(t,KEY)).charts[mode].extended,ledger.charts[mode].extended);
  t.noErrors();console.log('Same-origin rollback to exact '+priorRelease+' wrote a setting and resumed its 12-wave Freeplay; re-upgrade recovered the exact paid wave 32 victory and paused Keel Freeplay offline.');
 }
}finally{
 await b?.close();directory?.server.close();
 if(stage)await rm(stage,{recursive:true,force:true});
}
