// A blocked choice is still inspectable, but cannot quietly become Harpoon.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {normalScore} from '../docs/scores.js';
import {levels,levelFor} from '../docs/levels.js';
import {keelBuy} from '../docs/keel.js';
import {currentCheckpoint,clone,openWatch} from './scenario.mjs';
import {contextFor,watchPage,launch} from './ui.mjs';

const level=levels[4],plan=currentCheckpoint(level.id,levelFor(level.id,'classic',normalScore('classic')).waves.length).game;
for(const [i,built] of plan.s.towers.entries())if(built)assert(plan.sell(i));
assert(plan.s.money>=235+45);
const [first,second]=level.pads.flatMap((_,i)=>keelBuy(plan,i)?[i]:[]);
const unreachable=level.pads.findIndex((_,i)=>!keelBuy(plan,i));
assert(first>=0&&second>=0&&unreachable>=0);
const stages=[['chromium',320,568],['chromium',568,320],['chromium',1280,720],['webkit',375,667]];
const key='[data-type="keel"]';
const card=t=>t.button('pick',key);
const {server,url}=await serve();

async function run(engine,width,height){
 const touch=width<900,b=await launch(engine),c=await contextFor(b,{width,height},touch);
 const t=await watchPage(c,url,'keel-lock-'+engine+'-'+width);
 const choose=async()=>{
   if(touch)await t.act('pick',key);
   else {
    if(await t.button('trayOpen').count()){
     await t.button('trayOpen').focus();await t.p.keyboard.press('Enter');
    }
    const shortcut=await card(t).getAttribute('aria-keyshortcuts');
    assert(shortcut&&shortcut!=='undefined');
    await t.p.keyboard.press(shortcut);
   }
 };
 const site=async index=>{
   const control=t.button('site','[data-id="'+index+'"]');
   if(touch){
    // The opened roster may legitimately overlay a pad on short/narrow layouts.
    // Use the same native Hide button as a player; unexpected obstructions still fail.
    const preview=await control.getAttribute('data-preview'),label=await control.getAttribute('aria-label');
    await t.revealPad(control);
    // A blocked pending Keel must remain blocked after hiding, never silently become Harpoon.
    if(preview==='blocked'){
     assert.equal(await control.getAttribute('data-preview'),preview);
     assert.equal(await control.getAttribute('aria-label'),label);
    }
    await control.tap();
   }else{await control.focus();await t.p.keyboard.press('Enter')}
 };
 try {
  await t.offlineReady();await c.setOffline(true);
  await openWatch(t,clone(plan.s),{pauseEdit:false});
  await choose();await site(unreachable);
  assert.match(await t.p.locator('#commands').innerText(),/No reachable outlet/);
  assert.equal(await t.button('build').count(),0);
  await t.act('cancel');
  // Cancellation clears the old purchase. A fresh empty pad must show the chooser.
  await site(first);assert.equal(await t.button('build').count(),0);
  await choose();assert.match(await t.button('build').innerText(),/Build Leviathan Keel/);
  await t.act('build');const purse=await t.money();assert.equal(purse,plan.s.money-235);
  await choose();await choose();
  // Landscape/desktop show the preview instead of the obscured roster.
  // Reopen the actual Towers control to inspect the same retained selection.
  if(!await card(t).isVisible())await t.act('changeTower');
  assert.match(await card(t).innerText(),/1 per watch/);
  assert.equal(await card(t).getAttribute('aria-description'),'One Leviathan Keel per watch');
  assert.equal(await card(t).getAttribute('aria-pressed'),'true');
  if(touch){
   // Explicitly exercise Hide in the retained pending-selection state on all touch profiles.
   const blocked=t.button('site','[data-id="'+second+'"]');
   const label=await blocked.getAttribute('aria-label');assert.match(label,/Keel cannot build here/);
   await t.act('trayClose');await t.p.locator('#towerTray').waitFor({state:'hidden'});
   assert.equal(await t.button('trayOpen').getAttribute('aria-expanded'),'false');
   assert.equal(await blocked.getAttribute('data-preview'),'blocked');
   assert.equal(await blocked.getAttribute('aria-label'),label);
  }
  await site(second);
  assert.match(await t.p.locator('#commands').innerText(),/One Leviathan Keel per watch/);
  assert.match(await t.p.locator('#buildCard .previewHeading b').innerText(),/Leviathan Keel/);
  assert.equal(await t.button('changeTower').getAttribute('aria-label'),'Back to towers at site '+(second+1));
  assert.equal(await t.button('build').count(),0);
  assert.equal(await t.money(),purse);
  assert.equal((await t.state(level.id)).towers.filter(t=>t?.type==='keel').length,1);
  await t.screenshot('placed-cap',true);
  // Discoverable explicit change retains the exact intended pad and restores Buy.
  await t.act('changeTower');await t.act('pick','[data-type="dart"]');
  assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),String(second));
  assert.match(await t.button('build').innerText(),/Build Harpoon/);
  await t.act('build');assert.equal(await t.money(),purse-45);
  assert.equal((await t.state(level.id)).towers[second].type,'dart');
  if(width===320||engine==='webkit'){
   // The other independent restriction is visible when a Keel hasn't
   // been deployed yet but the actual clock is already sailing.
   await site(first);await t.act('sell');assert.equal((await t.state(level.id)).towers[first],null);
   await t.act('start');await t.button('ring').waitFor();
   await choose();assert.match(await card(t).innerText(),/Between waves/);
   await site(first);
   assert.match(await t.p.locator('#commands').innerText(),/Build Keel between waves/);
   assert.equal(await t.button('build').count(),0);
   await t.act('cancel');await t.act('pause');
   const running=await t.state(level.id);
   assert.equal(running.mode,'sail');assert.ok(running.tick>0);
   assert.equal(running.towers[first],null);
  }
  t.noErrors();console.log(t.label,'repeat choice and blocked pad retained; explicit replacement costs 45, all offline');
 } catch(e){await t.screenshot('failure',true);throw e}
 finally{await b.close()}
}
try {
 for(const test of stages)if(!process.argv[2]||process.argv[2]===test[0])await run(...test);
} finally {server.close()}
