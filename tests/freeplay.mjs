// Start on the earned last planning board. Every Freeplay transition,
// including the loss and the replay, runs through player-visible actions.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {launch,contextFor,watchPage,iphone,phone,desktop} from './ui.mjs';
import {checkpoint,openWatch,spend,sail,clone,sameState} from './scenario.mjs';
import {trial,orders} from './plans.mjs';
import {fits,accessibility} from './controls.mjs';

const {server,url}=await serve(),initial=checkpoint(0,12).state;
async function voyage(name){
 const engine=name==='webkit'?'webkit':'chromium';
 const b=await launch(engine);let t;
 try{
   const ctx=await contextFor(b,{phone,desktop,webkit:iphone}[name]);
   t=await watchPage(ctx,url,'free-'+name);
   const {p}=t;await t.offlineReady();await ctx.setOffline(true);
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
try{for(const key of process.argv.length>2?process.argv.slice(2):['phone','webkit'])await voyage(key)}
finally{server.close()}
