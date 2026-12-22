// Real gestures and wall time on the production entry point. End-of-wave
// checkpoints are earned through public commands before the browser opens.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {compact,phone,desktop,iphone,launch,contextFor,watchPage} from './ui.mjs';
import {fits} from './controls.mjs';
import {checkpoint,clone,openWatch} from './scenario.mjs';
import {gear} from '../docs/catalog.js';
import {runKey} from '../docs/storage.js';

const {server,url}=await serve();
const sizes={compact,phone,side:{width:568,height:320},desktop,webkit:iphone};
const key=k=>'[data-key="'+k+'"]',pick=k=>'[data-id="'+k+'"]';
const focus=p=>p.evaluate(()=>document.activeElement.dataset.key||document.activeElement.dataset.do);
const toggle=(t,k)=>t.act('toggle',key(k));
async function switches(t){
 const {p}=t;
 const check=async(k,value)=>{
   if(k==='autoNext'){
     const choice=t.autoChoice(),prefs=(await t.log()).prefs;
     assert.equal(await choice.inputValue(),value?'delay':'off');
     assert.match(await choice.locator('..').locator('b').innerText(),value?/3 sec/:/Off/);
     assert.equal(prefs.autoNext,value);assert.equal(prefs.autoDelay,3);return
   }
   const b=t.button('toggle',key(k));
   assert.equal(await b.getAttribute('role'),'switch');
   assert.equal(await b.getAttribute('aria-checked'),String(value));
   assert.match(await b.innerText(),value?/\bOn\b/i:/\bOff\b/i);
   assert.equal((await t.log()).prefs[k],value)
 };
 await fits(t,'home');await t.act('settings');await check('pauseEdit',true);await check('autoNext',false);
 await t.pace('delay');await check('autoNext',true);assert.equal(await focus(p),'autoNext');
 await toggle(t,'pauseEdit');await check('pauseEdit',false);assert.equal(await focus(p),'pauseEdit');
 await p.reload();await t.ready();await t.offlineReady();await t.act('settings');await check('autoNext',true);await check('pauseEdit',false);await t.act('dismiss');
 await t.act('go');await t.button('start').waitFor();
 const pos=await t.button('start').boundingBox(),switchPos=await t.autoChoice().boundingBox();
 assert.ok(pos.x>=switchPos.x+switchPos.width&&Math.abs(pos.y-switchPos.y)<3,'switch next to Start wave');
 assert.ok(pos.width>switchPos.width);await check('autoNext',true);await fits(t,'launch');
 await t.issue(['build',1,'dart']);await p.waitForTimeout(3200);
 assert.equal((await t.state()).mode,'plan');assert.equal(await t.button('stopAuto').count(),0);
 await t.act('pause');await fits(t,'pause');await check('autoNext',true);await check('pauseEdit',false);
 await toggle(t,'pauseEdit');await check('pauseEdit',true);await t.act('settings');
 await check('autoNext',true);
 assert.equal(await t.button('toggle',key('pauseEdit')).getAttribute('aria-checked'),'true');
 await t.pace('off');await t.act('dismiss');await check('autoNext',false);await t.act('resume');
 await check('autoNext',false);await t.pace('delay');await check('autoNext',true);
 assert.equal(await focus(p),'autoNext');assert.equal(await t.button('stopAuto').count(),0);
 await t.act('start');await t.button('ring').waitFor();await check('autoNext',true);await fits(t,'in water');
 await t.act('pause');await t.act('home');await check('autoNext',true);await check('pauseEdit',true);
 await t.act('difficulty');const words=await t.panel('difficulty').innerText();
 assert.match(words,/progress and stars separately/);assert.match(words,/preparing a retry or planning any wave at Ferry Switch/);
 assert.doesNotMatch(words,/a watch|even before launch/i);await t.act('dismiss')
}
async function ladder(t,pauseEdit,branch){
 const {p}=t;
 await t.act('pause');
 if((await t.log()).prefs.pauseEdit!==pauseEdit)await toggle(t,'pauseEdit');
 await t.act('restart');await t.act('replay');
 await t.issue(['build',0,'dart']);await t.act('start');await t.site(1);
 // Capture the exact tick at the edit hold, after the tap reached its site.
 await t.act('pause');const latest=()=>t.state(17),before=await latest();await t.act('resume');
 let spent=gear.dart.cost;
 for(const [j,id] of [0,branch,branch].entries()){
   const choice=t.button('upgrade',pick(id));
   assert.equal(await choice.getAttribute('data-price'),String(gear.dart.price[j]));
   if(j===1)assert.ok((await choice.innerText()).includes(gear.dart.branches[branch]));
   if(j===2){
     assert.equal(await t.button('upgrade').count(),1);
     assert.ok((await choice.innerText()).includes(gear.dart.crowns[branch]))
   }
   if(!t.touch&&j===0){
     await choice.focus();await p.keyboard.down('Enter');await p.keyboard.down('Enter');await p.keyboard.up('Enter')
   }else await t.act('upgrade',pick(id));
   spent+=gear.dart.price[j];
   const s=await latest();assert.equal(s.money-s.bounty,432-spent,'one debit');
   assert.equal(s.towers[0].uid,before.towers[0].uid);
   assert.equal(s.towers[0].grade,[1,2+branch,4+branch][j]);
   assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'0');
   assert.equal(await focus(p),j===2?'cancel':'upgrade');
   await fits(t,'rank '+(j+2));await p.waitForTimeout(110)
 }
 assert.equal(await t.button('upgrade').count(),0);
 await t.act('pause');
 const end=await latest();
 if(pauseEdit)assert.equal(end.tick,before.tick);else assert.ok(end.tick>before.tick);
 await t.act('resume');assert.match(await p.locator('#commands').innerText(),/Top rank/);
 await t.act('cancel');await t.button('ring').waitFor()
}
function closing(){
 const {game}=checkpoint(0,1);game.start();const frames=[];
 while(game.s.mode==='sail'){frames.push(clone(game.s));game.step()}
 assert.ok(game.s.money>=50);return frames.at(-42)
}
const snapshot=closing();
async function timing(t,action){
 const {p}=t,paused=!action.startsWith('live');
 await openWatch(t,snapshot,{autoNext:true,pauseEdit:paused});
 await t.act('resume');
 if(action==='live-before'||action==='paused-before'){
   await t.site(2);
   if(paused){
     await p.waitForTimeout(1630);
     assert.match(await p.locator('#hud .kicker').innerText(),/on hold/i);
     assert.equal(await t.button('stopAuto').count(),0);await t.act('cancel')
   }
 }
 const stop=t.button('stopAuto');await stop.waitFor();
 if(action==='off'){
   await t.pace('off');assert.equal((await t.log()).prefs.autoNext,false)
 }else{
   if(action!=='live-before')await t.site(2);
   await fits(t,'editor '+action);
   assert.equal(await t.button('upgrade').count(),1);
   assert.match(await stop.innerText(),paused?/on hold/i:/in [123]s/);
   if(paused)await p.waitForTimeout(3200);
   if(action==='live-before'||action==='paused-before'){
     await t.act('upgrade');assert.equal(await t.money(),21);assert.equal(await t.button('upgrade').count(),2);
     assert.equal(await focus(p),'cancel');await t.screenshot(action);
     assert.equal((await t.state()).towers[1].grade,1)
   }
   if(action==='cancel'||action==='live-cancel'||action==='keys'){
     if(action==='keys'){
       await stop.focus();await p.keyboard.press('Enter');assert.equal(await focus(p),'cancel')
     }else await t.act('stopAuto');
     assert.equal(await stop.count(),0,'cancel redraws the HUD immediately');
     assert.equal(await t.button('upgrade').count(),1,'the tower remains selected');
     if(!paused)await t.act('cancel')
   }
   if(action==='pause'){await t.act('pause');await t.act('resume')}
   if(action==='background')await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
   if(action==='restore'){
     await p.reload();await t.ready();await t.offlineReady();await t.act('go')
   }else if(paused)await t.act('cancel')
 }
 if(['cancel','live-cancel','keys','pause','restore','background','off'].includes(action)){
   assert.equal(await stop.count(),0);await p.waitForTimeout(3200);
   assert.equal((await t.state()).mode,'plan');assert.match(await t.button('start').innerText(),/wave 2/)
 }else{
   if(paused){
     assert.equal(await p.locator('#autoLeft').innerText(),'3');await p.waitForTimeout(2200);
     assert.equal((await t.state()).mode,'plan')
   }
   await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).state.mode==='sail',runKey(0),{timeout:6000});
   const s=await t.state();assert.equal(s.wave,1);
   if(!paused){
     assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'1');
     assert.equal(await t.button('upgrade').count(),action==='live-before'?2:1);
     if(action==='live-before'){assert.equal(await focus(p),'cancel');assert.equal(s.checkpoint.money,21)}
     await t.act('cancel')
   }
   await t.button('ring').waitFor()
 }
 t.noErrors();console.log(t.label,action,'passed')
}
async function profile(name){
 const b=await launch(name==='webkit'?'webkit':'chromium');
 const c=await contextFor(b,sizes[name]);let t;
 try{
   t=await watchPage(c,url,'pace-'+name);await t.offlineReady();await c.setOffline(true);
   await switches(t);await t.unlock(17);await t.act('go');
   for(const held of [true,false])for(const branch of [0,1])await ladder(t,held,branch);
   console.log(name,'home, Pause and launch switches, first manual, four upgrade paths passed');
   const actions=name==='compact'?['live-before','live-during','paused-before','cancel','live-cancel','pause','background','restore','off']:
     name==='webkit'?['live-before','paused-before']:name==='desktop'?['keys']:[];
   for(const action of actions)await timing(t,action)
 }catch(e){if(t)await t.screenshot('failed',true);throw e}
 finally{await c.close();await b.close()}
}
try{for(const name of process.argv.length>2?process.argv.slice(2):Object.keys(sizes))await profile(name)}
finally{server.close()}
