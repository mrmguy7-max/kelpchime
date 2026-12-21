// Lifecycle races use real RAF and timers. Fixtures come from the last
// seconds of legally earned victories, never from editing a live game.
import assert from 'node:assert/strict';
import {launch,contextFor,watchPage,phone,iphone,desktop} from './ui.mjs';
import {openWatch,checkpoint,clone} from './scenario.mjs';
import {serve} from '../tools/serve.mjs';
import {fits,accessibility} from './controls.mjs';
import {Game,invested} from '../docs/game.js';
const {server,url}=await serve();

function closing(id,wave,mode='classic',remaining=12){
 const {game}=checkpoint(id,wave,mode);game.start();
 const states=[];
 while(game.s.mode==='sail'){
   states.push(clone(game.s));game.step()
 }
 assert.equal(game.s.mode,'plan');const snapshot=states.at(-remaining);
 assert.ok(Game.restore(snapshot));return {snapshot,after:clone(game.s)}
}
const end=closing(0,1);
async function autoControl(t,action){
 const {p}=t;await openWatch(t,end.snapshot,{autoNext:true});
 assert.equal(await t.button('stopAuto').count(),0);
 await t.act('resume');await t.button('stopAuto').waitFor();
 const first=await p.locator('#autoLeft').textContent();assert.equal(first,'3');
 const claimed=await t.state(0);
 assert.equal(claimed.mode,'plan');assert.equal(claimed.receipt.wave,1);
 if(action==='allow'){
   await t.button('ring').waitFor({timeout:6500});
   const current=await t.state();assert.equal(current.mode,'sail');assert.equal(current.wave,1);
   assert.equal(current.checkpoint.receipt.wave,1);
   assert.equal(current.checkpoint.money,claimed.money);
   assert.deepEqual(current.checkpoint.towers,claimed.towers);
   await p.waitForTimeout(380);assert.equal((await t.state()).wave,1);return
 }
 if(action==='cancel')await t.act('stopAuto');
 if(action==='pause'){await t.act('pause');await t.act('resume')}
 if(action==='quote'){
  await t.site(2);await t.act('sell');assert.equal(await t.button('confirmSell').count(),1);
  assert.match(await p.locator('.confirmSell').innerText(),/Auto-start cancelled/);
  await t.act('unsell');await t.act('cancel')
 }
 if(action==='escape')await p.keyboard.press('Escape');
 if(action==='hold'){
   const b=await t.button('stopAuto').boundingBox();await p.mouse.move(b.x+b.width*.5,b.y+b.height*.5);
   await p.mouse.down();await p.waitForTimeout(3170);
   assert.match(await t.button('stopAuto').innerText(),/Holding/);
   await p.mouse.up()
 }
 if(action==='background'){
   await p.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))})
 }
 if(action==='reload'){
   await p.reload();await t.ready();await t.offlineReady();await t.act('go')
 }
 await t.button('start').waitFor();
 assert.equal(await t.button('stopAuto').count(),0);
 if(action!=='hold')await p.waitForTimeout(3130);
 assert.deepEqual(await t.state(),claimed);
 assert.ok((await t.button('start').innerText()).includes('wave 2'));
 if(action==='cancel'||action==='hold'){
   await t.act('start');await t.button('ring').waitFor();
   const w=await t.state();assert.equal(w.mode,'sail');assert.equal(w.wave,1);
   assert.deepEqual(w.checkpoint.towers,claimed.towers)
 }
}
async function reprice(t){
 const {snapshot,after}=closing(4,1,'tempest',112);
 await openWatch(t,snapshot,{pauseEdit:false,autoNext:true});
 const i=snapshot.towers.findIndex(Boolean),full=invested(snapshot.towers[i]);
 await t.act('resume');await t.site(i+1);await t.act('sell');
 assert.match(await t.button('confirmSell').innerText(),new RegExp(Math.floor(full/2)));
 await t.p.waitForFunction(n=>document.querySelector('[data-do="confirmSell"]')?.innerText.includes(n),String(full),{timeout:9000});
 assert.equal(await t.button('stopAuto').count(),0);
 assert.match(await t.p.locator('.confirmSell').innerText(),/All \d+ shells back\. Auto-start cancelled\./);
 await fits(t,'live requote');
 const money=await t.money();assert.equal(money,after.money);
 await t.act('confirmSell');assert.equal(await t.money(),money);
 assert.equal(await t.button('confirmSell').count(),1);
 assert.ok((await t.state(4)).towers[i]);
 await t.act('confirmSell');assert.equal(await t.money(),money+full);
 assert.equal((await t.state(4)).towers[i],null);
 await t.p.waitForTimeout(3040);assert.equal((await t.state(4)).mode,'plan')
}
async function editingFlow(t){
 const {p}=t;const toggle=k=>t.act('toggle','[data-key="'+k+'"]');
 await t.unlock(17);
 const first=await t.log();assert.ok(first.prefs.pauseEdit??true);
 await t.act('go');await t.issue(['build',0,'dart']);await t.act('start');await t.site(1);
 assert.match(await p.locator('#hud .kicker').innerText(),/on hold/i);
 await t.act('pause');const firstPause=await t.state(17);
 await t.act('resume');await p.waitForTimeout(720);await t.act('pause');
 assert.deepEqual(await t.state(17),firstPause);
 await t.act('settings');await toggle('pauseEdit');await t.pace('delay');
 const prefs=(await t.log()).prefs;assert.equal(prefs.pauseEdit,false);assert.equal(prefs.autoNext,true);
 await t.act('dismiss');await p.waitForTimeout(360);assert.deepEqual(await t.state(17),firstPause);
 await t.act('resume');await p.waitForTimeout(430);await t.act('upgrade','[data-id="0"]');
 const updated=await t.state(17);
 assert.ok(updated.tick>=firstPause.tick+6);assert.equal(updated.towers[0].grade,1);
 await t.issue(['build',1,'bomb']);const two=await t.state(17);
 assert.equal(two.towers[1].type,'bomb');assert.ok(two.tick>updated.tick);
 await t.site(2);await t.act('sell');await t.act('confirmSell');
 const sold=await t.state(17);assert.equal(sold.towers[1],null);
 assert.equal(sold.money-sold.bounty,432-45-50-70+56);
 assert.ok(sold.tick>two.tick);
 await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
 await t.panel('pause').waitFor();const held=await t.state(17);
 await p.waitForTimeout(530);assert.deepEqual(await t.state(17),held);
 await p.reload();await t.ready();await t.offlineReady();await t.act('go');
 await t.panel('pause').waitFor();assert.deepEqual(await t.state(17),held);
 assert.equal((await t.log()).prefs.pauseEdit,false);
 assert.equal((await t.log()).prefs.autoNext,true)
}
async function modes(t){
 const {p}=t;
 for(const [mode,health,percent,sale]of [['surge',120,70,31],['tempest',140,50,22],['classic',100,80,45]]){
   await t.act('difficulty');const choice=t.button('selectMode','[data-key="'+mode+'"]');
   assert.ok((await choice.innerText()).includes(health+'%'));assert.ok((await choice.innerText()).includes(percent+'%'));
   await t.act('selectMode','[data-key="'+mode+'"]');
   assert.equal((await t.log()).selected,mode);
   await t.act('go');assert.equal(await t.money(),140);
   await t.issue(['build',1,'dart']);await t.site(2);
   assert.ok((await t.button('sell').innerText()).includes(sale));
   await t.act('cancel');await t.act('pause');await t.act('home')
 }
 await p.reload();await t.ready();await t.offlineReady();
 const ids=[];
 for(const mode of ['surge','classic','tempest']){
    const state=await t.state(0,mode);assert.equal(state.difficulty,mode);assert.equal(state.money,95);ids.push(state.runId);
    await t.act('difficulty');await t.act('selectMode','[data-key="'+mode+'"]');
    await t.act('go');await t.issue(['sell',1]);assert.equal(await t.money(),95+{surge:31,classic:45,tempest:22}[mode]);
    await t.act('pause');await t.act('home')
 }
 assert.equal(new Set(ids).size,3)
}
async function run(name){
 const engine=name==='webkit'?'webkit':'chromium',b=await launch(engine);
 try{
  const list=name==='desktop'?['allow','hold','escape','reload','quote','modes']:['allow','cancel','pause','background','reprice','editing'];
  for(const key of list){
   const ctx=await contextFor(b,{phone,desktop,webkit:iphone}[name]);let t;
   try{
     t=await watchPage(ctx,url,'watch-'+name+'-'+key);await t.offlineReady();await ctx.setOffline(true);
     if(key==='reprice')await reprice(t);
     else if(key==='editing')await editingFlow(t);
     else if(key==='modes')await modes(t);
     else await autoControl(t,key);
     t.noErrors();console.log(name,key,'passed')
   }catch(e){if(t)await t.screenshot('error',true);throw e}
   finally{await ctx.close()}
  }
 }finally{await b.close()}
}
try{for(const name of process.argv.length>2?process.argv.slice(2):['phone','desktop','webkit'])await run(name)}
finally{server.close()}
