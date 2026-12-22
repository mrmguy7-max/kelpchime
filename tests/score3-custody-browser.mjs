// One disposable same-origin install. The old profile is earned by the
// pinned game engine, then the ordinary UI resumes it through real workers.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {runKey,KEY} from '../docs/storage.js';
import {launch,contextFor,watchPage} from './ui.mjs';
import {FERRY,SURGE_BOARD,oldFixture,currentPlans,buy,sail} from './score3-custody-fixture.mjs';
import {orders} from './plans.mjs';

const old=resolve(process.env.KELP_SCORE2_PINNED_DOCS||'../baseline-5cd/docs');
const candidate=resolve(process.env.KELP_SCORE3_DOCS||'docs');
const digest=async p=>createHash('sha256').update(await readFile(join(p,'sw.js'))).digest('hex');
assert.equal(await digest(old),'148e6a1c1c2945dba4aea18977d906a582d8a4a43c432c9b043aedaa07b0b3dd');
assert.notEqual(await digest(candidate),await digest(old));
const f=oldFixture(),layout=levels[FERRY].layout,mode='classic',raw=(p,key)=>p.evaluate(k=>localStorage.getItem(k),key);
const currentWatch=runKey(FERRY,mode,false,3,layout),currentFree=runKey(FERRY,mode,true,3,layout);
const checkpoint=runId=>{
 const g=new Game(FERRY,undefined,mode,{revision:3});g.s.runId=runId;
 const q=orders(FERRY,mode,currentPlans['4/classic']);
 while(g.s.wave<17){buy(g,q);sail(g,false);assert.equal(g.s.mode,'plan')}
 buy(g,q);assert(Game.restore(g.s));return g.s
};
const engines=(process.env.KELP_SCORE3_ENGINES||'chromium,webkit').split(',');
async function route(t,id=FERRY){
 await t.act('chart');await t.act('sea','[data-id="'+levels[id].chapter+'"]');await t.act('island','[data-id="'+id+'"]');
 return t.p.locator('#destination');
}
async function modeTo(t,key){await t.act('difficulty');await t.act('selectMode','[data-key="'+key+'"]')}
async function profile(t,open){
 await t.act('activities');assert.equal(await t.button('practice').isDisabled(),!open);await t.act('dismiss')
}
async function checkArchives(t){
 assert.equal(await raw(t.p,f.freeKey),f.freeBytes);
 assert.equal(await raw(t.p,f.liveKey),f.liveBytes);
 const ledger=JSON.parse(await raw(t.p,KEY));
 assert.deepEqual(ledger.charts.classic.coastWins[FERRY],f.win);
}
async function change(t,source,ctx,server,root,label){
 await cp(source,root,{recursive:true});
 await t.p.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await t.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:45000});
 t.noErrors();await t.p.close();
 const q=await watchPage(ctx,server.url,label);await q.offlineReady();return q
}
for(const engine of engines){
 const tmp=await mkdtemp(join(tmpdir(),'kelp-score3-custody-')),root=join(tmp,'docs');
 let b,server,t;
 try{
  await cp(old,root,{recursive:true});server=await serve(0,root);b=await launch(engine);
  const ctx=await contextFor(b,engine==='webkit'?{width:375,height:667}:{width:390,height:757});
  t=await watchPage(ctx,server.url,engine+'-5cd-previous');await t.offlineReady();
  await t.p.evaluate(entries=>{for(const [k,v] of entries)localStorage.setItem(k,v);localStorage.setItem('qa.score3','unrelated')},[...f.store.data]);
  await t.p.reload({waitUntil:'domcontentloaded'});await t.ready();await profile(t,true);
  const original=await route(t);assert.match(await original.innerText(),/12 waves/i);
  await t.act('free','[data-id="4"]');await t.panel('pause').waitFor();await checkArchives(t);await t.act('home');

  t=await change(t,candidate,ctx,server,root,engine+'-Score3');await profile(t,true);
  const revised=await route(t);assert.match(await revised.innerText(),/18 waves/i);
  assert.match(await revised.innerText(),/earlier Freeplay is kept.*Clear this island again to start fresh Freeplay/s);
  assert.equal(await t.button('free').count(),0);await t.screenshot('earlier-Freeplay-archived',true);
  await t.act('home');await modeTo(t,'surge');
  const mid=await route(t,SURGE_BOARD);assert.match(await mid.innerText(),/22 waves/i);
  assert.match(await mid.innerText(),/earlier watch is kept.*start at wave 1/s);await t.act('sail');
  assert.match(await t.p.locator('#hud .kicker').innerText(),/wave 1\/22/i);await checkArchives(t);

  await t.act('pause');await t.act('home');await modeTo(t,'classic');await route(t);await t.act('sail');
  await t.p.locator('#seabed').waitFor({state:'hidden'});
  const s=JSON.parse(await raw(t.p,currentWatch)).state;assert.equal(s.wave,0);
  assert.notEqual(s.runId,f.win.runId);assert.equal(s.scoreRevision,3);
  const plan=checkpoint(s.runId);
  await t.p.evaluate(([key,plan])=>localStorage.setItem(key,JSON.stringify({schema:4,state:plan})),[currentWatch,plan]);
  await t.p.reload({waitUntil:'domcontentloaded'});await t.ready();await t.act('go');
  await t.p.locator('#seabed').waitFor({state:'hidden'});assert.match(await t.button('start').innerText(),/wave 18/i);
  await t.act('start');await t.finishWave(true);
  const paid=JSON.parse(await raw(t.p,KEY)).charts.classic.coastScore.coastWins[FERRY];
  assert.equal(paid.receipt.wave,18);assert.equal(paid.runId,s.runId);await checkArchives(t);
  await t.act('free','[data-id="4"]');assert.match(await t.button('start').innerText(),/wave 1/i);
  assert.equal(JSON.parse(await raw(t.p,currentFree)).campaignRunId,paid.runId);
  await t.act('start');await t.p.waitForTimeout(740);await t.act('pause');
  const newer=await raw(t.p,currentFree);assert.ok(JSON.parse(newer).state.tick>0);await t.act('home');

  t=await change(t,old,ctx,server,root,engine+'-rollback');await checkArchives(t);
  assert.equal(await raw(t.p,currentFree),newer);await profile(t,true);
  assert.match(await (await route(t)).innerText(),/12 waves/i);
  await t.act('free','[data-id="4"]');await t.panel('pause').waitFor();
  assert.equal(await raw(t.p,f.freeKey),f.freeBytes);
  await t.act('settings');await t.act('toggle','[data-key="contrast"]');await t.act('dismiss');await t.act('home');

  t=await change(t,candidate,ctx,server,root,engine+'-re-upgrade');await ctx.setOffline(true);
  await t.p.reload({waitUntil:'domcontentloaded'});await t.ready();await t.offlineReady();
  assert.match(await (await route(t)).innerText(),/18 waves/i);await t.act('free','[data-id="4"]');await t.panel('pause').waitFor();
  assert.equal(await raw(t.p,currentFree),newer);await checkArchives(t);
  assert.equal(JSON.parse(await raw(t.p,KEY)).prefs.contrast,true);
  await t.act('home');await t.act('settings');await t.act('resetProgress');
  assert.equal(await t.p.locator('#modalHeading').innerText(),'Are you sure? This cannot be undone!');
  await t.act('confirmProgressReset');
  // Completing the worker's only-window handshake is asynchronous. The
  // Home button remains painted behind the dialog until Reset actually ends.
  await t.p.locator('#notice').filter({hasText:'Progress reset. Your settings are unchanged.'}).waitFor({timeout:7000});
  await t.ready();
  assert.equal(await raw(t.p,currentFree),null);assert.equal(await raw(t.p,f.freeKey),null);assert.equal(await raw(t.p,f.liveKey),null);
  assert.equal(await raw(t.p,'qa.score3'),'unrelated');assert.equal(JSON.parse(await raw(t.p,KEY)).prefs.contrast,true);
  await profile(t,false);t.noErrors();
  console.log(engine+' actual same-origin upgrade/rollback/re-upgrade: 12→18 waves, both paid Freeplay lineages, old midwave, real final settlement, Practice custody, offline and Reset passed');
 }catch(e){if(t&&!t.p.isClosed())await t.screenshot('score3-custody-failure',true);throw e}
 finally{await b?.close();server?.server.close();await rm(tmp,{recursive:true,force:true})}
}
