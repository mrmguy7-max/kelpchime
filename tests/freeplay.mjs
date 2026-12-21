// Start on the earned last planning board. Every Freeplay transition,
// including the loss and the replay, runs through player-visible actions.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {launch,contextFor,watchPage,iphone,phone,desktop,compact} from './ui.mjs';
import {checkpoint,openWatch,spend,sail,clone,sameState} from './scenario.mjs';
import {trial,orders} from './plans.mjs';
import {fits,accessibility} from './controls.mjs';

const {server,url}=await serve(),initial=checkpoint(0,12).state;
async function automatic(t){
 const {p}=t,free=()=>t.state(0,'classic',true);
 const countdown=async wave=>{
   await t.button('stopAuto').waitFor({timeout:30000});
   assert.equal((await free()).wave,wave-1);
   assert.equal(await p.locator('#autoLeft').innerText(),'3');
   assert.match(await p.locator('#announce').textContent(),/three seconds/i);
   await fits(t,'Freeplay countdown '+wave);
 };
 const running=async wave=>{
   await p.waitForFunction(n=>document.querySelector('#hud .kicker')?.textContent.includes('Wave '+n+'/6')&&
     !document.querySelector('[data-do="stopAuto"]'),wave,{timeout:6500});
   const s=await free();assert.equal(s.mode,'sail');assert.equal(s.wave,wave-1)
 };
 const idle=async wave=>{
   const before=await free();assert.equal(before.mode,'plan');assert.equal(before.wave,wave-1);
   await p.waitForTimeout(3200);assert.deepEqual(await free(),before)
 };
 await openWatch(t,initial,{speed:3,autoNext:false,pauseEdit:false});
 await t.pace('delay');
 await t.act('start');await t.finishWave(true);
 const book=await t.log();
 await p.waitForTimeout(3200);assert.equal(await free(),undefined);
 assert.ok(await t.panel('report').isVisible());await t.act('free');await idle(1);
 // The inherited winning defense can clear all six waves without spending.
 await t.act('start');await t.site(1);
 for(const wave of [2,3]){
   await countdown(wave);await t.screenshot('live-'+wave);
   await running(wave);
   assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'0');
   assert.equal(await t.button('upgrade').count(),1)
 }
 await t.act('cancel');await t.act('pause');await t.act('toggle','[data-key="pauseEdit"]');await t.act('resume');
 await countdown(4);await t.site(1);
 assert.match(await t.button('stopAuto').innerText(),/on hold/i);
 await t.act('stopAuto');assert.equal(await t.button('stopAuto').count(),0);
 await t.act('cancel');await idle(4);
 await t.act('start');await countdown(5);await t.site(1);await idle(5);
 await t.screenshot('held');await t.act('cancel');
 assert.equal(await p.locator('#autoLeft').innerText(),'3');
 await running(5);await countdown(6);await running(6);await t.finishWave(true);
 await p.waitForTimeout(3200);
 assert.equal(await t.panel('report').locator('#modalHeading').innerText(),'Beyond the reef');
 assert.equal(await t.button('stopAuto').count(),0);assert.equal(await t.button('next').count(),0);
 assert.equal(await free(),undefined);assert.deepEqual((await t.log()).wins,book.wins);
 assert.deepEqual((await t.log()).stars,book.stars);await fits(t,'six, never seven');t.noErrors();
 console.log('compact · opt-in, manual first Freeplay wave, automatic 2 and 3 in editor, cancel 4, hold 5, automatic 5 and 6, final report')
}
async function voyage(name){
 const engine=name==='webkit'?'webkit':'chromium';
 const b=await launch(engine);let t;
 try{
   const ctx=await contextFor(b,{phone,desktop,compact,webkit:iphone}[name]);
   t=await watchPage(ctx,url,'free-'+name);
   const {p}=t;await t.offlineReady();await ctx.setOffline(true);
   if(name==='compact')return await automatic(t);
   await openWatch(t,initial,{speed:3,autoNext:true});
   await t.act('start');await t.finishWave(true);
   assert.equal(await t.button('stopAuto').count(),0);
   const book=await t.log(),win=book.wins[0];
   assert.equal(book.stars[0],3);assert.equal(win.mode,'won');
   assert.equal(await t.state(0,undefined,true),undefined);
   assert.equal(await t.state(0),undefined);
   await t.act('free');
   const first=await t.state(0,undefined,true);
   assert.ok(first.free&&first.runId!==win.runId);
   assert.equal(first.life,win.life);assert.equal(first.money,win.money);assert.deepEqual(first.towers,win.towers);
   assert.equal(await t.button('stopAuto').count(),0);assert.equal(first.wave,0);
   const preserved=async()=>{
    const after=await t.log();
    assert.deepEqual(after.stars,book.stars);
    assert.deepEqual(after.wins[0],win);assert.deepEqual(after.receipt,book.receipt);
    assert.equal(await t.state(0),undefined);t.noErrors()
   };
   // Destroy the bonus defense during the live wave and recover the
   // original victory formation by taking the offered rewind.
   await t.speed(1);await t.act('start');
   for(let i=0;i<first.towers.length;i++)if(first.towers[i])await t.issue(['sell',i]);
   await t.speed(3);await t.finishWave(true);await preserved();
   assert.equal((await t.state(0,undefined,true)).mode,'lost');
   await t.act('retry');const restart=await t.state(0,undefined,true);
   assert.ok(restart.rewound);assert.equal(restart.seed,first.seed);
   assert.equal(restart.money,first.money);assert.deepEqual(restart.towers,first.towers);
   await p.waitForTimeout(3200);assert.deepEqual(await t.state(0,undefined,true),restart);
   await t.pace('off');
   const g=Game.restore(restart),q=orders(0).slice(trial(0).order.flatMap(v=>v.acts).length);
   for(let i=0;i<6;i++){
     assert.equal(await t.button('stopAuto').count(),0);
     const before=await t.state(0,undefined,true);assert.equal(before.mode,'plan');
     if(i===1){await p.waitForTimeout(3250);assert.deepEqual(await t.state(0,undefined,true),before)}
     for(const cmd of spend(g,q))await t.issue(cmd);
     assert.equal(await t.money(),g.s.money);
     await t.act('start');
     if(i===2){
      await p.waitForTimeout(530);await t.act('pause');
      const watch=await t.state(0,undefined,true);assert.equal(watch.mode,'sail');
      await t.act('home');await p.reload();await t.ready();await t.offlineReady();
      await t.act('chart');await t.act('island','[data-id="0"]');
      assert.match(await t.button('free').innerText(),/Resume/);
      await t.act('free');await t.panel('pause').waitFor();
      assert.deepEqual(await t.state(0,undefined,true),watch);
      await t.act('resume')
     }
     sail(g);assert.notEqual(g.s.mode,'lost');
     await t.finishWave(i===5);
     if(i<5)sameState(await t.state(0,undefined,true),clone(g.s));
     await preserved()
   }
   assert.equal(await t.panel('report').locator('#modalHeading').innerText(),'Beyond the reef');
   assert.equal(await t.button('next').count(),0);assert.equal(await t.button('free').count(),0);
   assert.equal(await t.state(0,undefined,true),undefined);assert.equal(await t.money(),g.s.money);
   await fits(t,'Freeplay report');await accessibility(t,'bonus complete');await t.screenshot('complete',true);
   await t.act('replay');const again=await t.state(0,undefined,true);
   assert.ok(again.free);assert.equal(again.wave,0);
   assert.equal(again.seed,first.seed);assert.notEqual(again.runId,first.runId);
   assert.equal(again.money,first.money);assert.deepEqual(again.towers,first.towers);
   await preserved();
   console.log(name,'manual six-wave Freeplay, live loss, rewind, offline pause/reload, final credit isolated, deterministic restart. Balance',g.s.money)
 }catch(e){if(t)await t.screenshot('error',true);throw e}
 finally{await b.close()}
}
try{for(const key of process.argv.length>2?process.argv.slice(2):['compact','phone','webkit'])await voyage(key)}
finally{server.close()}
