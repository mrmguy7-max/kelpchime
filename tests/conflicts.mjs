// Real tabs share one disposable origin. The fault cases replace only the
// private test profile's writer and never use an installed game's storage.
import assert from 'node:assert/strict';
import {launch,watchPage,contextFor,phone,iphone} from './ui.mjs';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {KEY} from '../docs/storage.js';
import {clone,sail} from './scenario.mjs';
import {Disk,freeKey,open,seedWatch} from './save-controls-fixture.mjs';
import {fits} from './controls.mjs';
const {server,url}=await serve();
async function shared(b,name,size){
 const ctx=await contextFor(b,size);
 let first,other;
 try{
   first=await watchPage(ctx,url,'two-main-'+name);await first.offlineReady();
   const a=first.p;
   await first.act('go');await first.issue(['build',1,'dart']);
   const snap=await first.state();
   other=await watchPage(ctx,url,'two-stale-'+name);await other.offlineReady();
   await ctx.setOffline(true);
   const p=other.p;
   await other.act('go');assert.deepEqual(await other.state(),snap);
   await a.bringToFront();await first.issue(['build',4,'bomb']);
   const latest=await first.state();assert.equal(latest.money,25);
   await p.bringToFront();
   const conflict=other.panel('saveBlocked');await conflict.waitFor();
   assert.match(await conflict.innerText(),/another tab changed/i);
   assert.equal(await other.button('build').count(),0);assert.equal(await other.button('retrySave').count(),0);
   await other.act('home');assert.match(await p.locator('#notice').innerText(),/another tab/i);
   assert.deepEqual(await other.state(),latest);
   await other.act('go');await other.button('go').waitFor();assert.deepEqual(await other.state(),latest);
   await p.reload();await other.ready();await other.offlineReady();await other.act('go');
   assert.deepEqual(await other.state(),latest);assert.equal(await other.money(),25);
   first.noErrors();other.noErrors()
 }catch(e){if(other)await other.screenshot('failed',true);throw e}
 finally{await ctx.close()}
}
function afterSix(){
 const storage=new Disk(seedWatch('free')),book=open(storage),win=book.wins.get(0);
 const z=book.freeWatch(0);for(let j=0;j<5;j++)sail(z,true);
 assert.equal(z.s.mode,'plan');assert.equal(z.s.wave,5);
 let last;
 assert.ok(z.start());
 while(z.s.mode==='sail'){last=clone(z.s);z.step()}
 assert.equal(z.s.mode,'won');
 assert(book.checkpoint(Game.restore(last,undefined,book.difficulty)));
 return {last,won:clone(z.s),win,entries:storage.snapshot()}
}
async function final(b,name,size){
 const ctx=await contextFor(b,size);let t;
 try{
   const {last,won,win,entries}=afterSix();
   t=await watchPage(ctx,url,'extra-save-'+name);await t.offlineReady();
   const {p}=t;await ctx.setOffline(true);
   await p.evaluate(entries=>{for(const [key,value] of Object.entries(entries))localStorage.setItem(key,value)},entries);
   await p.reload();await t.ready();await t.offlineReady();
   await t.act('chart');await t.act('island','[data-id="0"]');await t.act('free');
   await t.panel('pause').waitFor();const before=await p.evaluate(k=>localStorage.getItem(k),KEY);
   await p.evaluate(k=>{
     window.rejectExtra=true;
     const put=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
     Storage.prototype.setItem=function(key,value){
       if(key===k&&window.rejectExtra)return;
       return put.call(this,key,value)
     };
     Storage.prototype.removeItem=function(key){
       if(key===k)throw new DOMException('simulated delayed delete','QuotaExceededError');
       return remove.call(this,key)
     }
   },freeKey);
   await t.act('resume');await t.button('retrySave').waitFor();
   assert.match(await t.panel('report').innerText(),/Campaign credit is safe/);
   assert.equal(await t.button('stopAuto').count(),0);
   await fits(t,'optional write denied');await t.screenshot('denied');
   await t.act('retrySave');assert.equal(await t.button('retrySave').count(),1);
   assert.deepEqual(await t.state(0,'classic',true),last);
   await p.evaluate(()=>window.rejectExtra=false);await t.act('retrySave');
   assert.equal(await t.button('retrySave').count(),0);
   assert.deepEqual(await t.state(0,'classic',true),won);
   assert.equal(await p.evaluate(k=>localStorage.getItem(k),KEY),before);
   await p.reload();await t.ready();await t.offlineReady();await t.act('chart');
   await t.act('island','[data-id="0"]');
   assert.equal((await t.button('free').innerText()).trim(),'Freeplay');
   await t.act('free');const fresh=await t.state(0,'classic',true);
   assert.equal(fresh.wave,0);assert.equal(fresh.seed,won.seed);assert.equal(fresh.money,win.money);
   assert.equal(await t.button('stopAuto').count(),0);t.noErrors()
 }catch(e){if(t)await t.screenshot('failed',true);throw e}
 finally{await ctx.close()}
}
try{
 for(const name of process.argv.length>2?process.argv.slice(2):['chromium','webkit']){
  const b=await launch(name),size=name==='webkit'?iphone:phone;
  try{
    await shared(b,name,size);console.log(name,'two offline tabs · stale overwrite blocked, fresh balance restored');
    await final(b,name,size);console.log(name,'Freeplay final write discarded twice, retry recovered, cleanup failed safely, victory unchanged')
  }finally{await b.close()}
 }
}finally{server.close()}
