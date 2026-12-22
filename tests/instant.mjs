// Leave the app clock, command handlers and storage writes untouched. Observe
// each transition and, for boundary cases, send an input between real frames.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,iphone} from './ui.mjs';
import {runKey} from '../docs/storage.js';
import {checkpoint,clone,openWatch} from './scenario.mjs';
import {fits} from './controls.mjs';

const {server,url}=await serve();
const prefs={autoNext:true,autoDelay:0,pauseEdit:true};
function end(){
 const {game:g}=checkpoint(0,1),last=[];
 g.start();while(g.s.mode==='sail'){last.push(clone(g.s));g.step()}
 return last.at(-36)
}
const snapshot=end();
async function observe(p,free=false,action=''){
 await p.evaluate(([key,action])=>{
   const log=window.sequence=[];
   let frame=0;
   requestAnimationFrame(function tick(){frame++;requestAnimationFrame(tick)});
   // A frame boundary lasts too little time to synchronize a remote touch
   // driver. Dispatch the designated event in that boundary only. All further
   // decisions, including Cancel and Done, use normal touch input.
   window.boundaryObserver?.disconnect();
   const observer=window.boundaryObserver=new MutationObserver(()=>{
     const s=JSON.parse(localStorage.getItem(key))?.state;
     if(!s)return;
     const status=s.mode+' '+(s.wave+1);
     if(status===log.at(-1)?.status)return;
     log.push({frame,status});
     if(status!=='plan 2'||!action||action==='live')return;
     const click=k=>document.querySelector(k).click();
     if(action==='pause')click('#hud [data-do="pause"]');
     else if(action==='hide')window.dispatchEvent(new PageTransitionEvent('pagehide'));
     else if(action==='freeze')document.dispatchEvent(new Event('freeze'));
     else if(action==='hidden'){
       Object.defineProperty(document,'hidden',{value:true,configurable:true});
       document.dispatchEvent(new Event('visibilitychange'));
       delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))
     }
     else if(action==='mode'){
       const el=document.querySelector('#commands [data-key="autoNext"]');
       el.value='delay';el.dispatchEvent(new Event('change',{bubbles:true}))
     }else click('#posts [data-id="1"]')
   });
   observer.observe(document.querySelector('#battle'),{subtree:true,childList:true})
 },[runKey(0,'classic',free),action])
}
async function wait(p,status){
 await p.waitForFunction(status=>window.sequence.some(x=>x.status===status),status,{timeout:23000})
}
async function intermission(t,action){
 const {p}=t,live=action==='live';
 await openWatch(t,snapshot,{...prefs,pauseEdit:!live});
 await observe(p,false,action);await t.act('resume');
 if(action==='paused'||live){
   await t.site(2);
   if(!live){
     await p.waitForTimeout(1520);
     assert.match(await p.locator('#hud .kicker').innerText(),/on hold/i);
     assert.equal((await t.state()).wave,0);await t.act('cancel')
   }
 }
 await wait(p,'plan 2');
 if(action==='pause'){await t.panel('pause').waitFor();await t.act('resume')}
 if(action==='cancel'||action==='paused'){
   await t.button('stopAuto').waitFor();
   assert.match(await t.button('stopAuto').innerText(),/on hold.*Cancel auto-start/is);
   await fits(t,'instant held');await t.screenshot('hold');await p.waitForTimeout(430);
   assert.equal((await t.state()).mode,'plan');
   if(action==='cancel')await t.act('stopAuto');
   await t.act('cancel')
 }
 const advancing=live||action==='paused';
 if(advancing)await wait(p,'sail 2');
 else await p.waitForTimeout(action==='mode'?3200:500);
 const trace=await p.evaluate(()=>window.sequence);
 const clear=trace.findIndex(x=>x.status==='plan 2');
 assert.deepEqual(trace.slice(clear).map(x=>x.status),advancing?['plan 2','sail 2']:['plan 2']);
 if(live){
   assert.equal(trace[clear+1].frame-trace[clear].frame,1);
   assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'1');
   assert.equal(await t.button('upgrade').count(),1)
 }
 assert.equal(await t.button('stopAuto').count(),0);
 if(!advancing)assert.ok(await t.button('start').isVisible());
 assert.equal((await t.state()).wave,1);t.noErrors();
 console.log(t.label,action,trace.map(o=>o.status+'@'+o.frame).join(' → '))
}
async function extras(t){
 const {p}=t,free=()=>t.state(0,'classic',true);
 await openWatch(t,checkpoint(0,10).state,{speed:3,pauseEdit:false});
 await t.pace('instant');assert.equal((await t.log()).prefs.autoDelay,0);
 await t.screenshot('choice');await p.waitForTimeout(380);assert.equal((await t.state()).mode,'plan');
 await observe(p);await t.act('start');await t.panel('report').waitFor({timeout:90000});await p.waitForTimeout(480);
 const campaign=await p.evaluate(()=>window.sequence);
 assert.deepEqual(campaign.map(x=>x.status),['sail 10','plan 11','sail 11','plan 12','sail 12']);
 for(const i of [2,4])assert.equal(campaign[i].frame-campaign[i-1].frame,1);
 console.log(t.label,'manual restored 10, immediate 11 and 12, victory',campaign);
 assert.equal(await free(),undefined);await t.act('free');await p.waitForTimeout(680);
 const start=await free();assert.equal(start.mode,'plan');assert.equal(start.wave,0);
 assert.equal(await t.autoChoice().inputValue(),'instant');
 await observe(p,true);await t.act('start');await t.site(1);
 await t.panel('report').waitFor({timeout:160000});await p.waitForTimeout(530);
 const trace=await p.evaluate(()=>window.sequence);
 assert.deepEqual(trace.map(x=>x.status),['sail 1','plan 2','sail 2','plan 3','sail 3','plan 4','sail 4','plan 5','sail 5','plan 6','sail 6']);
 for(let i=2;i<=10;i+=2)assert.equal(trace[i].frame-trace[i-1].frame,1);
 assert.equal(await t.panel('report').locator('#modalHeading').innerText(),'Beyond the reef');
 assert.equal(await free(),undefined);assert.equal(await t.button('stopAuto').count(),0);
 t.noErrors();console.log(t.label,'manual opt-in, manual first, all five starts on the next frame, terminal six',trace)
}
async function run(name){
 const b=await launch(name==='webkit'?'webkit':'chromium'),c=await contextFor(b,name==='webkit'?iphone:compact);
 let t;
 try{
   t=await watchPage(c,url,'instant-'+name);await t.offlineReady();await c.setOffline(true);
   await t.pace('instant');await t.p.reload();await t.ready();await t.offlineReady();
   await t.act('settings');assert.equal(await t.autoChoice().inputValue(),'instant');await t.act('dismiss');await t.act('go');await t.issue(['build',1,'dart']);
   await t.p.waitForTimeout(500);assert.equal((await t.state()).mode,'plan');
   await t.act('pause');assert.equal(await t.autoChoice().inputValue(),'instant');
   await t.act('settings');assert.equal(await t.autoChoice().inputValue(),'instant');
   await t.pace('off');await t.act('dismiss');await t.pace('instant');await t.act('resume');
   assert.equal(await t.autoChoice().inputValue(),'instant');
   for(const action of name==='webkit'?['live','paused','cancel']:['live','paused','cancel','pause','hide','hidden','freeze','mode'])await intermission(t,action);
   if(name!=='webkit')await extras(t)
 }catch(e){if(t)await t.screenshot('failed',true);throw e}
 finally{await c.close();await b.close()}
}
try{for(const name of process.argv.length>2?process.argv.slice(2):['compact','webkit'])await run(name)}
finally{server.close()}
