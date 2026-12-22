// Reproduce the real Chromium storage boundary through touch controls.
// No save mutation except creating a safe test profile and filling its quota.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {KEY} from '../docs/storage.js';
import {launch,contextFor,watchPage,phone} from './ui.mjs';
import {appearance,oldTrophy,seedTrophy} from './trophy-keel-fixture.mjs';
import {assertWorker,pointRelease,releaseOf} from './release-origin.mjs';

assert(process.env.KELP_TROPHY_BASELINE,'Supply exact earlier Trophy or Bonus Watches docs');
const old=await oldTrophy(process.env.KELP_TROPHY_BASELINE),expanded=resolve('docs');
const current=await releaseOf(expanded),e=seedTrophy('quota',18,old.LogBook,old.Game);
const root=await mkdtemp(join(tmpdir(),'kelp-real-quota-')),mount=join(root,'docs');
const evidence='test-results/trophy-keel-quota',cushion='qa-quota-padding';
await mkdir(evidence,{recursive:true});await pointRelease(mount,old.docs);
const {server,url}=await serve(0,mount),browser=await launch(),ctx=await contextFor(browser,phone);
const read=(t,k)=>t.p.evaluate(key=>localStorage.getItem(key),k);
const bytes=async(t,k)=>JSON.parse(await read(t,k));
async function switchBuild(t,expand){
 const next=expand?current:old.worker;
 await pointRelease(mount,expand?expanded:old.docs);
 await t.p.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await t.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:30000});
 await assertWorker(t,expand?old.worker:current);
 await t.p.close();
 const q=await watchPage(ctx,url,'quota-'+next);await q.offlineReady();await assertWorker(q,next);
 assert.equal((await fetch(new URL('keel-custody.js',url))).status,expand?200:404);
 return q
}
async function crown(t,select=false){
 await t.p.locator('[data-trophy-open="home"]').tap();
 const menu=t.p.getByRole('dialog',{name:'Trophy Chart'});
 await menu.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await menu.locator('[data-trophy-total="tempest"]').textContent(),'18');
 const button=menu.getByRole('button',{name:'Crown Bell',exact:true});
 if(select)await button.tap();
 assert.equal(await button.getAttribute('aria-pressed'),'true');
 await menu.locator('[data-trophy-action="close"]').tap();
 assert.equal(await read(t,appearance),'abyss-crown');
}
const olderSlots=async t=>{for(const [k,v]of e.preserve)assert.equal(await read(t,k),v,k)};
async function chart(t){
 await t.act('chart');await t.act('sea','[data-id="3"]');await t.act('island','[data-id="17"]')
}
try{
 let t=await watchPage(ctx,url,'quota-baseline');await t.offlineReady();await assertWorker(t,old.worker);
 await t.p.evaluate(seed=>{for(const [k,v]of seed)localStorage.setItem(k,v)},[...e.disk.m]);
 await t.p.reload();await t.ready();await t.offlineReady();await crown(t,true);
 t=await switchBuild(t,true);await crown(t);await ctx.setOffline(true);
 await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});await t.speed(3);
 assert.equal(await t.p.locator('#hud h2').innerText(),'The Last Peal');
 assert.match(await t.p.locator('#hud').innerText(),/Wave 25\/25/i);
 await t.issue(['sell',e.post]);assert.equal((await bytes(t,e.normal)).state.towers[e.post],null);
 e.preserve.set(e.normal,await read(t,e.normal));
 const startHeader=await read(t,KEY),income=await t.money();
 assert.equal(await read(t,e.side),null);
 const headroom=await t.p.evaluate(([padding,left])=>{
   let low=0,high=6400000;
   while(high-low>1){const mid=(low+high)>>1;
    try{localStorage.setItem(padding,'#'.repeat(mid));low=mid}catch(err){
      if(err.name!=='QuotaExceededError')throw err;high=mid;
    }
   }
   localStorage.setItem(padding,'#'.repeat(low-left));
   window.quotaTrace=[];
   const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
   Storage.prototype.setItem=function(key,value){
    const row=[key,value.length,'ok'];window.quotaTrace.push(row);
    try{return Reflect.apply(set,this,[key,value])}catch(e){row[2]=e.name;throw e}
   };
   Storage.prototype.removeItem=function(key){
    window.quotaTrace.push([key,0,'remove']);return Reflect.apply(remove,this,[key])
   };
   return low-localStorage.getItem(padding).length
 },[cushion,1600]);
 assert.equal(headroom,1600);
 await t.issue(['build',e.post,'keel']);
 for(const b of [0,1,1])await t.issue(['upgrade',e.post,b]);
 assert.equal(await t.money(),income-825);
 await t.p.screenshot({path:evidence+'/paid-tower-with-full-storage.png'});
 await t.act('start');await t.finishWave(true);
 assert.match(await t.panel('report').innerText(),/The coast sings/);
 assert.match(await t.panel('report').innerText(),/6\/6/);
 const header=await read(t,KEY),paid=JSON.parse(header).charts.tempest;
 assert.equal(paid.receipt.runId,e.receipt.runId);
 assert.equal(paid.keelReceipt.receipt.wave,25);
 assert.equal(paid.keelWins[e.id].win.runId,e.g.s.runId);
 assert.ok(header.length-startHeader.length<=headroom,'the smaller paid keeper must actually fit');
 assert.equal(await read(t,e.side),null);
 const trace=await t.p.evaluate(()=>window.quotaTrace);
 assert.ok(trace.filter(x=>x[0]===e.side&&x[2]==='QuotaExceededError').length>=5);
 assert.ok(!trace.some(x=>x[0]===e.normal&&x[2]==='remove'),'never retire the older physical slot');
 await olderSlots(t);
 await t.p.screenshot({path:evidence+'/win-with-quota.png'});
 await t.p.evaluate(k=>localStorage.removeItem(k),cushion);
 await t.act('home');await ctx.setOffline(false);
 t=await switchBuild(t,false);await crown(t);await chart(t);
 assert.match(await t.button('sail').innerText(),/Resume wave 25/);
 await olderSlots(t);await t.p.screenshot({path:evidence+'/prior-resume-on-rollback.png'});
 await t.act('sail');await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.match(await t.p.locator('#hud').innerText(),/Wave 25\/25/i);await olderSlots(t);
 await t.act('pause');await t.act('home');
 t=await switchBuild(t,true);await ctx.setOffline(true);
 await t.p.reload();await t.ready();await t.offlineReady();await assertWorker(t,current);
 await crown(t);await chart(t);await olderSlots(t);
 assert.match(await t.button('sail').innerText(),/Replay island/);
 await t.act('free','[data-id="17"]');await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.ok(JSON.parse((await bytes(t,e.extra)).text).state.towers[e.post]?.type==='keel');
 await olderSlots(t);await t.p.screenshot({path:evidence+'/new-freeplay-offline.png'});
 t.noErrors();
 console.log(JSON.stringify({headroom,paidKeeperDelta:header.length-startHeader.length,
   rejectedPhysicalForkWrites:trace.filter(s=>s[0]===e.side&&s[2]==='QuotaExceededError').length,
   stillHasPriorPlan:true,paidWave:25,rollback:old.worker,forward:current,viewport:'390×844 touch'}));
}finally{
 await browser.close();server.close();await rm(root,{recursive:true,force:true});
}
