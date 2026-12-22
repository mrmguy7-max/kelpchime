import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact} from './ui.mjs';
import {KEY} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {appearance,oldTrophy,seedTrophy} from './trophy-keel-fixture.mjs';
import {assertWorker,pointRelease,releaseOf} from './release-origin.mjs';

assert(process.env.KELP_TROPHY_BASELINE,'Set path to the exact previously released Trophy docs');
const earlier=await oldTrophy(process.env.KELP_TROPHY_BASELINE,process.env.KELP_TROPHY_WORKER);
const stage=resolve('docs'),work=await mkdtemp(join(tmpdir(),'kelp-trophy-keel-'));
const doc=join(work,'docs'),results='test-results/trophy-keel';
const expandedWorker=await releaseOf(stage);
await mkdir(results,{recursive:true});
const s=await serve(0,doc),b=await launch();
const raw=(t,k)=>t.p.evaluate(key=>localStorage.getItem(key),k);
const record=async(t,k)=>JSON.parse(await raw(t,k));
const unwrapped=async(t,k)=>JSON.parse((await record(t,k)).text).state;
const all=['classic18','original17','classic17','original18'];
const choices=process.argv.slice(2).length?process.argv.slice(2):all;
const checkLegacy=async(t,e)=>{
 for(const [key,value]of e.preserve)assert.equal(await raw(t,key),value,key);
 const led=await record(t,KEY);
 assert.equal(led.schema,3);assert.deepEqual(led.charts[e.mode].receipt,e.receipt);
 assert.deepEqual(led.charts[e.mode].wins[e.id],e.prior.s)
};
async function crown(t,count,equip=false){
 await t.p.locator('[data-trophy-open="home"]').tap();
 const d=t.p.getByRole('dialog',{name:'Trophy Chart'});
 await d.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(Number(await d.locator('[data-trophy-total="tempest"]').textContent()),count);
 assert.equal(await d.locator('[data-crown]').getAttribute('data-crown'),count===18?'earned':'locked');
 const choice=d.getByRole('button',{name:'Crown Bell',exact:true});
 if(count===18){
   if(equip)await choice.tap();
   assert.equal(await choice.getAttribute('aria-pressed'),'true');
   assert.equal(await raw(t,appearance),'abyss-crown')
 }else{
   assert.equal(await choice.count(),0);assert.equal(await raw(t,appearance),null)
 }
 await d.locator('[data-trophy-action="close"]').tap();t.noErrors()
}
async function release(t,ctx,source,label,expanded){
 await pointRelease(doc,source);
 await t.p.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await t.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:29000});
 await assertWorker(t,expanded?earlier.worker:expandedWorker);
 await t.p.close();
 const next=await watchPage(ctx,s.url,label);await next.offlineReady();
 await assertWorker(next,expanded?expandedWorker:earlier.worker);
 assert.equal((await fetch(new URL('keel-custody.js',s.url))).status,expanded?200:404);
 await next.act('difficulty');
 assert.equal((await next.p.locator('#sheet').textContent()).includes('Expanded Surge adds six'),expanded);
 await next.act('dismiss');return next
}
async function markBoard(p){
 await p.evaluate(async()=>{
   const {Board}=await import('./board.js'),before=Board.prototype.bind,emit=Board.prototype.emit;
   window.trophyTest={equipped:null,outlets:[]};
   Board.prototype.bind=function(g){const r=Reflect.apply(before,this,[g]);trophyTest.equipped=this.crownBell;return r};
   Board.prototype.emit=function(e){if(e.kind==='crest')trophyTest.outlets.push(e.outlet);return Reflect.apply(emit,this,[e])};
 })
}
async function route(t,id){
 await t.act('chart');
 await t.act('sea','[data-id="'+levels[id].chapter+'"]');
 await t.act('island','[data-id="'+id+'"]')
}

try{
 for(const choice of choices){
  assert(all.includes(choice));const mode=choice.slice(0,-2),total=+choice.slice(-2);
  await pointRelease(doc,earlier.docs);
  const ctx=await contextFor(b,compact);
  const e=seedTrophy(mode,total,earlier.LogBook,earlier.Game);
  let t=await watchPage(ctx,s.url,choice+'-starting-baseline');
  await t.offlineReady();await assertWorker(t,earlier.worker);
  await t.p.evaluate(xs=>{for(const [k,v]of xs)localStorage.setItem(k,v)},[...e.disk.m]);
  await t.p.reload();await t.ready();await t.offlineReady();
  await crown(t,total,total===18);await checkLegacy(t,e);

  t=await release(t,ctx,stage,choice+'-expanded-before',true);
  await crown(t,total);await markBoard(t.p);
  await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
  assert.equal(await t.p.locator('#hud h2').innerText(),levels[e.id].name);
  assert.equal(await t.p.evaluate(()=>trophyTest.equipped),total===18);
  if(mode==='classic'){
   for(const [j,x] of e.g.s.towers.entries())if(x)await t.issue(['sell',j]);
  }else if(e.g.s.towers[e.post])await t.issue(['sell',e.post]);
  const cash=await t.money();assert(cash>=825);
  // Selling ordinary towers is a compatible edit. The fork boundary is
  // the first Keel purchase, not an undo of those deliberate sales.
  const compatible=await raw(t,e.normal);
  assert.equal(JSON.parse(compatible).state.money,cash);
  e.preserve.set(e.normal,compatible);
  await t.issue(['build',e.post,'keel']);
  for(const k of [0,1,1])await t.issue(['upgrade',e.post,k]);
  assert.equal(await t.money(),cash-825);await t.act('start');
  await t.p.waitForFunction(()=>trophyTest.outlets.length>0,null,{timeout:48000});
  await t.act('pause');await t.panel('pause').waitFor();
  const rawStorm=await raw(t,e.side),newState=await unwrapped(t,e.side);
  assert.equal(newState.mode,'sail');assert.equal(newState.towers[e.post].type,'keel');
  await checkLegacy(t,e);await t.act('home');

  t=await release(t,ctx,earlier.docs,choice+'-old-during',false);
  await crown(t,total);await markBoard(t.p);await t.act('go');
  await t.p.locator('#seabed').waitFor({state:'hidden'});
  assert.equal(await t.p.evaluate(()=>trophyTest.equipped),total===18);
  assert.equal(await t.button('pick','[data-type="keel"]').count(),0);
  assert.equal(await t.state(e.id,e.mode).then(x=>x.mode),'plan');
  await t.act('pause');await t.act('settings');await t.act('toggle','[data-key="contrast"]');await t.act('dismiss');
  await checkLegacy(t,e);assert.equal(await raw(t,e.side),rawStorm);await t.act('home');

  t=await release(t,ctx,stage,choice+'-expanded-resumed',true);
  await crown(t,total);await t.act('go');await t.panel('pause').waitFor();
  assert.deepEqual(await unwrapped(t,e.side),newState);
  await t.act('resume');await t.finishWave(true);
  assert.equal((await record(t,KEY)).charts[e.mode].keelWins[e.id].win.runId,newState.runId);
  await checkLegacy(t,e);
  await t.act('free','[data-id="'+e.id+'"]');await t.act('start');
  await t.p.waitForFunction(k=>JSON.parse(JSON.parse(localStorage.getItem(k))?.text||'null')?.state?.tick>0,e.extra);
  await t.act('pause');await t.panel('pause').waitFor();
  const extra=await raw(t,e.extra);
  assert.ok((await unwrapped(t,e.extra)).towers[e.post]?.type==='keel');
  await t.act('home');

  t=await release(t,ctx,earlier.docs,choice+'-old-after-win',false);
  await crown(t,total);await route(t,e.id);
  assert.equal(await t.button('free','[data-id="'+e.id+'"]').count(),0,'released edition prioritizes the still-active campaign replay');
  await t.act('sail');await t.p.locator('#seabed').waitFor({state:'hidden'});
  assert.equal((await t.state(e.id,e.mode)).mode,'plan');
  await checkLegacy(t,e);
  assert.equal(await raw(t,e.extra),extra);await t.act('pause');await t.act('home');

  // Verify old Freeplay through its real UI, in the distinct valid situation
  // where a player has not also left an active replay of that same island.
  const snap=await ctx.storageState();
  for(const o of snap.origins)o.localStorage=o.localStorage.filter(s=>s.name!==e.normal);
  const clone=await b.newContext({viewport:compact,hasTouch:true,isMobile:true,storageState:snap});
  const beforeFree=await watchPage(clone,s.url,choice+'-old-free-only');await beforeFree.offlineReady();
  await crown(beforeFree,total);await route(beforeFree,e.id);
  await beforeFree.act('free','[data-id="'+e.id+'"]');await beforeFree.panel('pause').waitFor();
  assert.equal(await beforeFree.state(e.id,e.mode,true).then(x=>x.tick),95);
  assert.equal(await raw(beforeFree,e.free),e.preserve.get(e.free));
  assert.equal(await raw(beforeFree,e.extra),extra);
  beforeFree.noErrors();await clone.close();

  t=await release(t,ctx,stage,choice+'-current-after-win',true);
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await assertWorker(t,expandedWorker);await crown(t,total);await route(t,e.id);await t.act('free','[data-id="'+e.id+'"]');
  await t.panel('pause').waitFor();assert.equal(await raw(t,e.extra),extra);
  assert.ok((await unwrapped(t,e.extra)).towers[e.post]?.type==='keel');
  await checkLegacy(t,e);
  await t.p.screenshot({path:results+'/'+choice+'-exact-offline.png'});t.noErrors();
  console.log(choice+' exact worker rollback twice: ranked '+total+'/18, prior active saved combat/Freeplay, paid Keel and offline re-upgrade all retained separately');
  await ctx.close()
 }
}finally{
 await b.close();s.server.close();await rm(work,{recursive:true,force:true});
}
