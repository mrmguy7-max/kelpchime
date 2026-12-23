import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {cp,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,webkit} from 'playwright';
import {Game} from '../docs/game.js';
import {KEY} from '../docs/storage.js';
import {serve} from '../tools/serve.mjs';
import {options,watchPage} from './ui.mjs';
import {sameState} from './scenario.mjs';
import {assertWorker} from './release-origin.mjs';
import {arm,credited,edge,late,losses,makeCase,recipes,slotFor,until} from './ram-checkpoint-fixture.mjs';

// This real browser regression starts on the broken public version, closes
// every old client normally, then resumes from the original on-disk bytes.
const release='69477a63a8860d0c896b1242a27b69d3fa53bc00',tree='e323534ff2c3b203e91664c40c987f815ac4d2a5';
const priorHash='d6a878f1219f00bad6f4c4eb8741b94e5c00925ad3d8af214fe30c676f07f5e6';
const afterDir=resolve('docs'),temp=resolve(tmpdir()),work=await mkdtemp(join(temp,'kelp-ram-checkpoint-'));
const engines=(process.env.KELP_SCORE3_ENGINES||'chromium,webkit').split(',');
const raw=(t,key)=>t.p.evaluate(k=>localStorage.getItem(k),key);
const slot=async(t,key)=>JSON.parse(await raw(t,key)).state;
const published=d=>readFile(join(d,'sw.js'),'utf8');
const tag=body=>body.match(/^const RELEASE="([a-f0-9]{16})";/m)[1];
const closeServer=async({server})=>{server.closeAllConnections();await new Promise(done=>server.close(done))};
const chartWin=(k,mode,id)=>k.charts[mode].coastScore.coastWins[id];
const predecessor='3390e4c91e4831bd';
async function activated(t,id,engine){
 const start=performance.now(),limit=15000;
 let first,last;
 do {
  last=await t.p.evaluate(async ([next,old])=>{
   const registration=await navigator.serviceWorker.getRegistration();
   const controller=navigator.serviceWorker.controller;
   const oldCache=names=>names.some(k=>k.endsWith('#'+old));
   const newCache=names=>names.some(k=>k.endsWith('#'+next));
   const names=await caches.keys();
   const seen={controller:controller?.state||null,active:registration?.active?.state||null,
    waiting:registration?.waiting?.state||null,installing:registration?.installing?.state||null,
    sameController:!!controller&&registration?.active===controller,oldCache:oldCache(names),newCache:newCache(names),reply:null};
   // A waiting worker already has its cache, and the previous controller
   // can still report 'cached'. Do not message it after cleanup starts.
   if(seen.controller==='activated'&&seen.active==='activated'&&seen.sameController&&!seen.waiting&&!seen.oldCache&&seen.newCache){
    seen.reply=await new Promise(resolve=>{
     const channel=new MessageChannel();
     const timeout=setTimeout(()=>{channel.port1.close();resolve(null)},900);
     channel.port1.onmessage=e=>{clearTimeout(timeout);channel.port1.close();resolve(e.data)};
     try{controller.postMessage('KELPCHIME_CHECK',[channel.port2])}
     catch{clearTimeout(timeout);channel.port1.close();resolve(null)}
    });
    const after=await caches.keys();seen.oldCache=oldCache(after);seen.newCache=newCache(after);
   }
   return seen;
  },[id,predecessor]);
  first??=last;
  if(last.reply?.release===id&&last.reply.complete===true&&last.newCache&&!last.oldCache)break;
  if(performance.now()-start<limit)await new Promise(resolve=>setTimeout(resolve,120));
 }while(performance.now()-start<limit);
 console.log(engine,'normal activation observation',JSON.stringify({first,last,ms:Math.round(performance.now()-start)}));
 assert(last.newCache&&!last.oldCache,'normal activation must replace the old cache');
 assert.deepEqual(last.reply,{complete:true,release:id},'ordinary reopen must be controlled by the complete new release');
}

async function run(engine,oldDir,old,releaseId){
 const root=join(work,'docs-'+engine),profile=join(work,'profile-'+engine);
 await cp(oldDir,root,{recursive:true});
 const srv=await serve(0,root),pos=new URL(srv.url).origin;
 const launch=()=>engine==='webkit'?
  webkit.launchPersistentContext(profile,{executablePath:webkit.executablePath(),...options({width:375,height:667})}):
  chromium.launchPersistentContext(profile,{executablePath:process.env.KELP_CHROME,...options({width:390,height:844}),
   args:['--disable-dev-shm-usage','--disable-background-networking','--disable-sync','--disable-component-update',
    '--disable-domain-reliability','--no-first-run','--no-default-browser-check','--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
 const open=async(q,name)=>{
  const bad=[];
  q.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==pos)bad.push(r.url())});
  const t=await watchPage(q,srv.url,name);await t.offlineReady();
  return {t,clean:()=>{t.noErrors();assert.deepEqual(bad,[],'fixture must only access its loopback origin')}}
 };
 const cache=(t,id)=>t.p.evaluate(id=>caches.keys().then(a=>a.some(k=>k.endsWith('#'+id))),id);
 const {id,mode,wave}=losses,loss=late(),lostKey=slotFor(loss.s),launchState=structuredClone(loss.s.checkpoint);
 const {disk,book,win}=credited(id,mode);
 assert(old.restore(loss.s));assert(book.checkpoint(loss,true));
 const [activeId,site,angle,buildAt]=recipes[0],g=arm(makeCase(activeId,'classic'),site,angle,buildAt);
 const liveKey=slotFor(g.s),active=credited(activeId,'classic');
 until(g,buildAt+11);assert(edge(g));assert.equal(old.restore(g.s),null);
 assert(active.book.checkpoint(g,true));assert(active.book.watchSaved(g));
 const liveBytes=active.disk.getItem(liveKey);
 const initial=JSON.parse(disk.getItem(KEY)),activeProfile=JSON.parse(active.disk.getItem(KEY));
 initial.charts.classic=activeProfile.charts.classic;
 disk.setItem(KEY,JSON.stringify(initial));disk.setItem(liveKey,liveBytes);
 let ctx,view,stopped=false;
 try {
  ctx=await launch();view=await open(ctx,engine+'-ram-old');let t=view.t;
  await assertWorker(t,predecessor);
  assert(await cache(t,predecessor));assert.equal(await cache(t,releaseId),false);
  await t.p.evaluate(([entries,origin])=>{if(location.origin!==origin)throw Error('unexpected test origin');
   for(const [k,v] of entries)localStorage.setItem(k,v);
  },[[...disk.data],pos]);
  await t.p.reload();await t.ready();await t.act('go');await t.panel('pause').waitFor();
  assert.match(await t.panel('pause').innerText(),/wave 37 of 44/i);
  assert.equal((await slot(t,lostKey)).tick,582);
  await t.act('resume');await t.button('retry').waitFor();
  const lostBytes=await raw(t,lostKey),lost=JSON.parse(lostBytes).state;
  assert.equal(lost.tick,593);assert.equal(lost.life,0);assert.equal(lost.mode,'lost');
  assert.equal(old.restore(lost),null);assert(Game.restore(lost));
  await t.p.reload();await t.ready();assert.doesNotMatch(await t.button('go').innerText(),/(?:Try again|Resume game).*Lace Reef/s);
  assert.equal(await raw(t,lostKey),lostBytes);view.clean();

  await cp(afterDir,root,{recursive:true});
  const waiting=await open(ctx,engine+'-ram-waiting');
  const deadline=Date.now()+30000;
  let ready=false;
  while(!ready&&Date.now()<deadline){
   ready=await waiting.t.p.evaluate(async id=>{
    const reg=await navigator.serviceWorker.getRegistration();
    return !!reg?.waiting&&(await caches.keys()).some(k=>k.endsWith('#'+id))
   },releaseId);
   if(!ready)await new Promise(done=>setTimeout(done,150));
  }
  assert(ready,'new worker reached waiting without an update override');
  await assertWorker(waiting.t,predecessor);
  assert(await cache(waiting.t,predecessor));
  assert.equal(await raw(waiting.t,lostKey),lostBytes);assert.equal(await raw(waiting.t,liveKey),liveBytes);
  waiting.clean();await ctx.close();ctx=await launch();
  view=await open(ctx,engine+'-ram-upgraded');t=view.t;
  await activated(t,releaseId,engine);
  assert(await cache(t,releaseId));assert.equal(await cache(t,predecessor),false);
  assert.match(await t.button('go').innerText(),/Try again.*Lace Reef.*Wave 37/s);
  assert.equal(await raw(t,lostKey),lostBytes);view.clean();await ctx.close();ctx=null;

  await closeServer(srv);stopped=true;await assert.rejects(fetch(srv.url+'uncached-negative-control'));
  ctx=await launch();await ctx.setOffline(true);view=await open(ctx,engine+'-ram-offline');t=view.t;
  await assertWorker(t,releaseId);
  assert(await cache(t,releaseId));assert.equal(await cache(t,predecessor),false);
  assert.equal(await raw(t,lostKey),lostBytes);await t.act('go');await t.panel('report').waitFor();
  assert.match(await t.button('retry').innerText(),/retry wave 37/i);await t.screenshot('recovered-loss');
  await t.act('retry');assert.match(await t.button('start').innerText(),/wave 37/i);
  const retried=await slot(t,lostKey);
  assert.equal(retried.runId,lost.runId);assert.equal(retried.wave,wave-1);assert.equal(retried.tick,0);
  assert.equal(retried.money,2703);assert.equal(retried.bounty,0);assert.equal(retried.checkpoint,null);
  for(const k of Object.keys(launchState))assert.deepEqual(retried[k],launchState[k],k);
  assert.equal(await t.button('retry').count(),0);assert.deepEqual(chartWin(await t.log(),mode,id),win);
  assert.equal((await t.log()).charts[mode].coastScore.stars[id],3);

  await t.act('pause');await t.act('home');await t.act('difficulty');await t.act('selectMode','[data-key="classic"]');
  assert.match(await t.button('go').innerText(),/Resume game.*Twin Inlets/s);
  await t.act('go');await t.panel('pause').waitFor();
  assert.equal(await raw(t,liveKey),liveBytes);await t.screenshot('recovered-active');
  const expected=Game.restore(g.s);expected.paused=false;
  while(expected.s.mode==='sail')expected.step();
  await t.act('resume');await t.speed(3);await t.finishWave(false);
  sameState(await slot(t,liveKey),expected.s);
  assert.deepEqual(chartWin(await t.log(),'classic',activeId),active.win);
  assert.deepEqual(chartWin(await t.log(),mode,id),win);view.clean();
  console.log(engine+' prior saved active tick 566 and lost tick 593 recovered after ordinary worker update and cold offline restart; Retry 37 restored 2703 shells once; live outcome and both real paid records unchanged');
 }finally{await ctx?.close();if(!stopped)await closeServer(srv)}
}

try {
 let oldDir=process.env.KELP_RAM_PRIOR_DOCS;
 if(!oldDir){
  assert.equal(execFileSync('git',['rev-parse',release+'^{tree}'],{encoding:'utf8'}).trim(),tree);
  const tar=join(work,'prior.tar');
  execFileSync('git',['archive','--format=tar','--output='+tar,release,'docs']);
  execFileSync('tar',['-xf',tar,'-C',work]);oldDir=join(work,'docs');
 }
 assert.equal(createHash('sha256').update(await published(oldDir)).digest('hex'),priorHash);
 const old=(await import(pathToFileURL(resolve(oldDir,'game.js')))).Game,id=tag(await published(afterDir));
 assert.notEqual(id,'3390e4c91e4831bd');
 for(const engine of engines){assert(['chromium','webkit'].includes(engine));await run(engine,oldDir,old,id)}
}finally{
 assert.match(relative(temp,work),/^kelp-ram-checkpoint-[^/\\]+$/);
 await rm(work,{recursive:true,force:true});
}
