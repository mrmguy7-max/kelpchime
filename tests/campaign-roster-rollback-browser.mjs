// Hosted, exact old/current horizontal boundary. Actual browser workers and
// normal buttons, disposable progress only. No cache clearing or worker fakes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,mkdir,readFile,rm} from 'node:fs/promises';
import {join,relative,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {serve} from '../tools/serve.mjs';
import {KEY,runKey} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {gear} from '../docs/catalog.js';
import {launch,contextFor,watchPage,compact,iphone} from './ui.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {id,layout,rankedKey,freeKey,bookFor,disk,start,regionalWin} from './campaign-roster-custody-fixture.mjs';

assert.equal(process.env.KELP_HOSTED_VISUAL_QA,'1','Run through the approved hosted browser lane');
const previous=resolve(process.env.KELP_ROSTER_OLD_DOCS||'../published-3390/docs'),current=resolve('docs');
const hash=async p=>createHash('sha256').update(await readFile(join(p,'sw.js'))).digest('hex');
assert.equal(await hash(previous),'d6a878f1219f00bad6f4c4eb8741b94e5c00925ad3d8af214fe30c676f07f5e6');
assert.equal(await hash(current),process.env.KELP_ROSTER_CANDIDATE_SHA256?.toLowerCase());
const releases=[await releaseOf(previous),await releaseOf(current)];assert.notEqual(...releases);
const engine=process.argv.includes('webkit')?'webkit':'chromium';
const output=resolve('test-results','roster-rollback',engine,releases[1]);await mkdir(output,{recursive:true});
const enabled=await launch(engine),base=resolve(tmpdir());
const raw=(t,k)=>t.p.evaluate(k=>localStorage.getItem(k),k);
const victory=async t=>JSON.parse(await raw(t,KEY)).charts.classic.coastScore.coastWins[id];
const notice='This save belongs to a newer edition. Its data is protected.';
async function chart(t){
 await t.act('chart');await t.act('sea','[data-id="'+levels[id].chapter+'"]');await t.act('island','[data-id="'+id+'"]');
 assert.match(await t.p.locator('#destination').innerText(),/Three Sisters/);
}
async function go(t,free,select=false){
 if(free||select){await chart(t);if(free)await t.act('free','[data-id="'+id+'"]');else await t.act('sail')}
 else await t.act('go');
 await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await t.p.locator('#hud h2').innerText(),levels[id].name);
}
async function cold(t,release){
 await t.p.context().setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();await assertWorker(t,release)
}
async function move(t,files,root,url,release,label){
 const context=t.p.context();await context.setOffline(false);await cp(files,root,{recursive:true});
 await t.p.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await t.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:60000});
 t.noErrors();await t.p.close();
 const next=await watchPage(context,url,label);await next.offlineReady();await assertWorker(next,release);
 await cold(next,release);return next
}
async function refusal(t,which){
 await t.act(which);await t.p.locator('#notice').filter({hasText:notice}).waitFor();
 assert.equal(await t.p.locator('#battle:not([hidden])').count(),0,'an older edition must not embark into a blank replacement');
 await t.p.screenshot({path:join(output,t.label+'-'+which+'.png')})
}
async function one({free=false,rewind=false,type='kiln'}={}){
 const kind=free?'paid-freeplay':rewind?'ranked-rewind-only':type==='dart'?'historic-harpoon':'ranked-expanded';
 const temp=await mkdtemp(join(base,'kelp-roster-rollback-')),root=join(temp,'docs');
 const context=await contextFor(enabled,engine==='webkit'?iphone:compact);
 let host,t;
 try{
  await cp(current,root,{recursive:true});host=await serve(0,root);
  const state=free?regionalWin('dart'):null,d=state?.d||disk();
  if(!free)assert(bookFor(d).checkpoint(start()));
  t=await watchPage(context,host.url,kind+'-current');await t.offlineReady();await assertWorker(t,releases[1]);
  await t.p.evaluate(entries=>{for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v)},d.snapshot());
  await t.p.reload();await t.ready();await t.offlineReady();await go(t,free);
  const k=free?freeKey:rankedKey,prior=JSON.parse(await raw(t,k)).state;
  const i=free?prior.towers.findIndex(t=>t?.type==='kelp'):0;
  assert(i>=0);if(free)await t.issue(['sell',i]);
  const before=await t.money();await t.issue(['build',i,type]);assert.equal(await t.money(),before-gear[type].cost);
  await t.act('start');await t.button('ring').waitFor();
  await t.p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.state?.tick>=31,k,{timeout:12000});
  if(rewind)await t.issue(['sell',i]);await t.act('pause');await t.panel('pause').waitFor();
  const bytes=await raw(t,k),held=JSON.parse(bytes);assert(held.state.tick>=31);
  assert.equal(held.schema,type==='dart'?4:6);
  assert.equal(held.state.towers[i]?.type,rewind?undefined:type);
  if(rewind)assert.equal(held.state.checkpoint.towers[i].type,type);
  const payment=free?await victory(t):null;
  if(free){assert.deepEqual(payment.receipt,state.g.s.receipt);assert.equal(held.campaignRunId,payment.runId)}
  await cold(t,releases[1]);await go(t,free);await t.panel('pause').waitFor();assert.equal(await raw(t,k),bytes);

  t=await move(t,previous,root,host.url,releases[0],kind+'-previous');assert.equal(await raw(t,k),bytes);
  if(type==='dart'){
   await go(t,false);await t.panel('pause').waitFor();assert.equal(await raw(t,k),bytes);
  }else if(free){
   assert.deepEqual(await victory(t),payment);await chart(t);await refusal(t,'free');await refusal(t,'free');
  }else{
   await refusal(t,'go');await chart(t);await refusal(t,'sail');
  }
  assert.equal(await raw(t,k),bytes,'repeated old button actions leave the active envelope byte-exact');
  if(free)assert.deepEqual(await victory(t),payment);
  const anotherIsland=!free&&!rewind&&type==='kiln';
  if(anotherIsland){
   // Verify an ordinary compatible island is playable in this same old-worker
   // profile; the rejected Three Sisters checkpoint is not a global lock.
   const other=levels[0],revision=held.state.scoreRevision,otherKey=runKey(0,held.state.difficulty,false,revision,other.layout);
   assert.notEqual(otherKey,k);
   await t.act('sea','[data-id="'+other.chapter+'"]');await t.act('island','[data-id="0"]');
   assert.match(await t.p.locator('#destination h2').innerText(),/Kitewater Reach/);
   await t.act('sail');await t.p.locator('#seabed').waitFor({state:'hidden'});
   assert.equal(await t.p.locator('#hud h2').innerText(),other.name);
   const shells=await t.money();await t.issue(['build',0,'dart']);assert.equal(await t.money(),shells-gear.dart.cost);
   await t.act('start');await t.button('ring').waitFor();
   await t.p.waitForFunction(key=>{const run=JSON.parse(localStorage.getItem(key))?.state;
    return run?.id===0&&run.mode==='sail'&&run.tick>0&&run.towers[0]?.type==='dart'},otherKey,{timeout:8000});
   assert.equal(await raw(t,k),bytes,'playing another compatible island never changes the protected watch');
   await t.p.screenshot({path:join(output,t.label+'-compatible-play.png')});
   await t.act('pause');await t.panel('pause').waitFor();
   console.log(engine,'same prior-worker profile played Classic Kitewater with paid Harpoon; Three Sisters protected bytes stayed exact');
  }

  t=await move(t,current,root,host.url,releases[1],kind+'-re-upgraded');
  await go(t,free,anotherIsland);await t.panel('pause').waitFor();assert.equal(await raw(t,k),bytes);
  assert.equal(await t.money(),held.state.money);if(free)assert.deepEqual(await victory(t),payment);
  if(free){
   await t.act('home');await t.act('settings');await t.act('resetProgress');await t.act('cancelProgressReset');
   assert.equal(await raw(t,k),bytes,'Cancel never destroys the protected checkpoint');
   await t.act('resetProgress');await t.act('confirmProgressReset');
   await t.p.locator('#notice').filter({hasText:'Progress reset. Your settings are unchanged.'}).waitFor();
   assert.equal(await raw(t,k),null);assert.equal(await raw(t,'qa.roster-other-project'),'unaltered');
   await cold(t,releases[1]);assert.equal(await raw(t,k),null);
  }
  t.noErrors();console.log(engine,kind,releases.join(' → '),held.state.tick,held.state.money,'byte-exact and offline');
 }catch(e){if(t)await t.screenshot('roster-rollback-failure',true);throw e}
 finally{
  await context.close();host?.server.close();const checked=relative(base,temp);
  assert(checked.startsWith('kelp-roster-rollback-')&&!checked.includes(sep),'clean only the exact test temp folder');
  await rm(temp,{recursive:true,force:true})
 }
}
try{
 for(const profile of [{},{rewind:true},{free:true},{type:'dart'}])await one(profile);
}finally{await enabled.close()}
