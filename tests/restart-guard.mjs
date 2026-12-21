// Private, empty Chrome profiles. The win plan and known balances come from
// the independent 390px retest. No simulation, movement or frame override.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {KEY,runKey,LogBook} from '../docs/storage.js';
import {launch,watchPage,options,phone,compact} from './ui.mjs';
import {trial} from './plans.mjs';
const file=process.env.KELP_PLAY,prior=process.env.KELP_NEGATIVE==='1';
const folder='test-results/restart-'+(prior?'baseline':file?'file':'pwa');
mkdirSync(folder,{recursive:true});
const host=file?null:await serve(0),url=file?pathToFileURL(resolve(file)).href:host.url;
const b=await launch(),rows=[];
const name=k=>file?k.replace('kelpchime.v3.','kelpchime.private-review.v3.'):k;
const keeper=name(KEY),key=extra=>name(runKey(0,'classic',extra));
const at=n=>'[data-id="'+n+'"]';
const digest=file?createHash('sha256').update(readFileSync(file)).digest('hex'):'offline PWA';
function earned(){
 const db=new Map(),log=new LogBook({setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)??null,removeItem:k=>db.delete(k)});
 const g=trial(0,'classic').game,w=new Game(0);
 assert.ok(log.checkpoint(w));g.s.runId=w.s.runId;assert.ok(log.finish(g));
 return db.get(KEY)
}
async function check(tag){
 const extra=tag.includes('free'),quota=tag==='quota',stale=tag==='stale',full=tag==='win'||tag==='win-retry';
 const size=tag.startsWith('silent')?compact:phone;
 const c=await b.newContext({...options(size,true),offline:!!file,deviceScaleFactor:2});
 const t=await watchPage(c,url,'restart-'+tag),p=t.p;p.setDefaultNavigationTimeout(45000);
 const slot=key(extra),raw=k=>p.evaluate(k=>localStorage.getItem(k),k);
 const state=async()=>JSON.parse(await raw(slot))?.state;
 const chart=async()=>JSON.parse(await raw(keeper)).charts.classic;
 const ready=async()=>{await p.locator('#seabed').waitFor({state:'hidden'});await t.button('start').waitFor()};
 const snap=label=>p.screenshot({path:folder+'/'+tag+'-'+label+'.png',scale:'css'});
 const row={tag,width:size.width,offline:true,extra,digest};
 const open=async()=>{
   if(extra){await t.act('chart');await t.act('island',at(0));await t.act('free')}
   else await t.act('go');
   await ready()
 };
 const reload=async()=>{await p.reload();await t.ready();if(!file)await t.offlineReady()};
 const beforeRestart=async()=>{await t.act('pause');await t.act('restart');await t.panel('restart').waitFor()};
 async function failOne(){
   await p.evaluate(([slot,silent])=>{
      const old=JSON.parse(localStorage.getItem(slot)),set=Storage.prototype.setItem;
      window.rejected=[];
      Storage.prototype.setItem=function(k,v){
        if(k===slot&&JSON.parse(v).state.runId!==old.state.runId){
          Storage.prototype.setItem=set;
          window.rejected.push(JSON.parse(v).state.runId);
          if(!silent)throw new DOMException('One changed watch failed','QuotaExceededError');
          return
        }
        return Reflect.apply(set,this,[k,v])
      }
   },[slot,tag.startsWith('silent')])
 }
 async function fill(){
   // Use real localStorage. No Storage hooks or identity overrides in this case.
   return p.evaluate(()=>{
     let used=0,reason;
     for(let step=8388608;step;step>>=1){
       try{localStorage.setItem('qa.space','a'.repeat(used+step));used+=step}
       catch(e){reason=e.name}
     }
     return {used,reason}
   })
 }
 async function demandAlert(where='restart'){
   const alert=t.panel(where).locator('[role="alert"]');
   await alert.waitFor({timeout:3500});
   const note=await alert.innerText();
   assert.match(note,stale?/another tab/i:/storage|space/i);
   assert.ok(await alert.evaluate(el=>{
     const r=el.getBoundingClientRect(),head=el.closest('dialog').querySelector('.sheethead');
     return r.top>=(head?.getBoundingClientRect().bottom??0)-1&&r.bottom<=innerHeight&&
       el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
   }),note);
   return note
 }
 try{
   if(!file){await t.offlineReady();await c.setOffline(true)}
   if(extra){
     await p.evaluate(([k,v])=>localStorage.setItem(k,v),[keeper,earned()]);await reload()
   }
   await open();
   if(!quota)await t.issue(['build',extra?2:1,'dart']);
   const cash=extra?75:quota?140:95;
   assert.equal(await t.money(),cash);await beforeRestart();
   const credit=await chart();let old=await raw(slot);
   if(quota){
     // Replacement sizes differ naturally with the random run identifier.
     // Keep the store exactly at quota until a longer replacement cannot fit.
     for(let n=0;n<30;n++){
       row.attempts=n+1;
       const quotaResult=await fill();assert.equal(quotaResult.reason,'QuotaExceededError');
       assert.ok(quotaResult.used>1e6);row.limit=quotaResult;
       old=await raw(slot);await t.act('replay');await p.evaluate(()=>localStorage.removeItem('qa.space'));
       if(await raw(slot)===old)break;
       await ready();await beforeRestart()
     }
     assert.equal(await raw(slot),old,'real quota did not cause a rejection');
   }else if(stale){
     const second=await watchPage(c,url,'concurrent-watch');await second.act('go');
     await second.p.locator('#seabed').waitFor({state:'hidden'});await second.issue(['build',2,'bomb']);
     await second.act('pause');assert.equal(await second.money(),25);second.noErrors();
     await p.bringToFront();const other=await raw(slot);assert.notEqual(other,old);
     await t.act('replay');assert.equal(await raw(slot),other);row.message=await demandAlert();
     await snap('refused');await t.act('dismiss','.minor');await reload();await open();
     assert.equal(await t.money(),25);row.resumed=25;return
   }else{
     await failOne();await t.act('replay');
     row.rejected=await p.evaluate(()=>window.rejected);assert.equal(row.rejected.length,1)
   }
   row.old=JSON.parse(old).state.runId;
   assert.equal(await raw(slot),old,'failed replacement changed durable watch');
   assert.ok(await p.evaluate(()=>{const test='ok-'.repeat(3000);localStorage.setItem('qa.recovered',test);
      const ok=localStorage.getItem('qa.recovered')===test;localStorage.removeItem('qa.recovered');return ok}));
   await snap('refused');
   row.held=await t.panel('restart').isVisible();row.visibleMoney=await t.money();
   if(prior){
     if(extra){
       assert.ok(row.held);assert.equal(await t.panel('restart').locator('[role=alert]').count(),0);
       row.behind=await p.locator('#notice').textContent();assert.match(row.behind,/writable/i)
     }else{
       assert.ok(!row.held);await ready();assert.equal(await t.money(),140);
       await t.issue(['build',2,'bomb']);assert.equal(await t.money(),70);
       await t.act('pause');await t.act('resume');await t.act('pause');await snap('stranded');
       assert.equal(await raw(slot),old);
       await reload();await open();assert.equal(await t.money(),cash);row.rollback=cash
     }
     return
   }
   assert.ok(row.held);assert.equal(await t.money(),cash);
   row.message=await demandAlert();assert.equal(await raw(slot),old);
   assert.deepEqual((await chart()).stars,credit.stars);
   if(!full&&!quota){
      await t.act('dismiss','.minor');await t.panel('pause').waitFor();
      assert.match(await t.panel('pause').innerText(),/saved on your device/);
      await t.act('resume');await t.act('pause');assert.equal(await raw(slot),old);
      await t.act('home');await open();assert.equal(await t.money(),cash);
      assert.deepEqual(await state(),JSON.parse(old).state);
      await reload();await open();assert.equal(await t.money(),cash);row.cancelReload=cash;
      await beforeRestart()
   }
   await t.act('replay');await ready();
   const fresh=await state();assert.notEqual(fresh.runId,row.old);row.new=fresh.runId;
   assert.equal(fresh.money,extra?120:140);assert.equal(await t.money(),fresh.money);
   if(!extra)assert.ok(fresh.towers.every(x=>!x));
   if(full){
     const plans=[[[1,'new'],[1,0]],[[1,1]],[],[[1,1]],[[0,'new']],[[0,0]],[[0,1]],[],[[0,1]],[[3,'new'],[3,0]],[],[[3,1]]];
     const expected=[91,64,122,60,84,97,68,138,103,79,180,215];
     row.paid=[];await t.speed(3);
     for(const [i,acts] of plans.entries()){
       for(const [site,grade] of acts)await t.issue(grade==='new'?['build',site,'dart']:['upgrade',site,grade]);
       if(i===11&&tag==='win-retry'){
         // Separate fault: fail exactly the first keeper commit for this win.
         await p.evaluate(({keeper,runId})=>{
           const set=Storage.prototype.setItem;
           window.keeperFailure=0;
           Storage.prototype.setItem=function(k,v){
             if(k===keeper&&JSON.parse(v).charts.classic.wins?.[0]?.runId===runId){
               Storage.prototype.setItem=set;window.keeperFailure++;
               throw new DOMException('Reject first winning receipt','QuotaExceededError')
             }
             return Reflect.apply(set,this,[k,v])
           }
         },{keeper,runId:fresh.runId})
       }
       await t.act('start');await t.button('ring').waitFor();await t.finishWave(i===11);
       const cash=await t.money();assert.equal(cash,expected[i]);row.paid.push(cash);
       assert.equal(await t.life(),6);console.log('Kitewater paid',i+1,cash);
       if(i<11)assert.equal((await state()).runId,fresh.runId)
     }
     if(tag==='win-retry'){
       await t.button('retrySave').waitFor();const staged=await state();
       assert.equal(await p.evaluate(()=>window.keeperFailure),1);
       assert.equal((await chart()).stars[0],0);assert.equal(staged.mode,'won');
       assert.equal(staged.runId,fresh.runId);assert.equal(staged.receipt.balance,215);
       await snap('pending');await t.act('retrySave');await t.button('next').waitFor();
       row.keeperRetry=true
     }
     const won=await chart();assert.equal(won.stars[0],3);assert.equal(won.wins[0].runId,fresh.runId);
     assert.equal(won.wins[0].kills,243);assert.equal(won.wins[0].money,215);
     assert.equal(won.receipt.runId,fresh.runId);assert.equal(await raw(slot),null);
     // Let the three earned stars finish their entrance before capturing proof.
     await p.waitForTimeout(950);await snap('credited');
     assert.equal(await t.button('retrySave').count(),0);
     // Replay from a victory has no old active slot. A rejected attempt must
     // preserve the report and the already-credited win.
     await p.evaluate(k=>{
       const set=Storage.prototype.setItem;Storage.prototype.setItem=function(slot,value){
        if(k===slot){Storage.prototype.setItem=set;throw new DOMException('test','QuotaExceededError')}
        return Reflect.apply(set,this,[slot,value])
       }
     },slot);
     await t.act('replay');await demandAlert('report');assert.equal(await raw(slot),null);
     await snap('replay-refused');await reload();
     assert.deepEqual((await chart()).wins[0],won.wins[0]);assert.deepEqual((await chart()).receipt,won.receipt);
     row.stars=won.stars[0];row.stops=won.wins[0].kills;row.victoryReload=true;
     return
   }
   if(extra)await t.issue(['build',2,'dart']);else await t.issue(['build',2,'bomb']);
   const balance=extra?75:70;assert.equal(await t.money(),balance);await t.act('pause');await t.act('resume');await t.act('pause');
   assert.match(await t.panel('pause').innerText(),/saved on your device/);
   const saved=await state();assert.equal(saved.runId,fresh.runId);assert.equal(saved.money,balance);
   await reload();await open();assert.equal(await t.money(),balance);
   assert.deepEqual(await state(),saved);row.resumed=balance;
   assert.deepEqual((await chart()).wins,credit.wins);assert.deepEqual((await chart()).stars,credit.stars)
 }catch(e){row.error=e.message;await snap('failed').catch(()=>{});throw e}
 finally{rows.push(row);console.log(JSON.stringify(row));t.noErrors();await c.close()}
}
try{
 console.log('Chromium',b.version(),digest);
 const tags=process.argv.slice(2);
 for(const tag of tags.length?tags:prior?['once','free','quota']:['once','silent','free','silent-free','stale','quota'])await check(tag)
}finally{
 writeFileSync(folder+'/results-'+(process.argv.slice(2).join('-')||'default')+'.json',JSON.stringify(rows,null,2)+'\n');
 await b.close();host?.server.close()
}
