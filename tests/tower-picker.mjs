// Exercise the public launcher and native buttons. Only the unlock record and
// legally played snapshots are seeded, before opening a watch. No clock stubs.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop,iphone,phone} from './ui.mjs';
import {checkpoint,clone,openWatch} from './scenario.mjs';
import {accessibility,fits} from './controls.mjs';
import {gear} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {runKey} from '../docs/storage.js';

const {server,url}=await serve();
const profiles={compact,android:{width:360,height:740},phone,landscape:{width:568,height:320},desktop,webkit:iphone};
const arrows=(t,d)=>t.button('browse','[data-id="'+d+'"]');
// A tall side panel lists the full roster in a grid and has no arrows.
const inGrid=t=>t.p.locator('.kit.grid').count();
const browse=async(t,d)=>{if(!await inGrid(t))await t.act('browse','[data-id="'+d+'"]')};
const card=(t,type)=>t.button('pick','[data-type="'+type+'"]');
const pressed=t=>t.p.locator('.pick[aria-pressed="true"]').evaluateAll(list=>list.map(e=>e.dataset.type));
const row=t=>t.p.locator('.towerStrip');
const offset=t=>row(t).evaluate(e=>e.scrollLeft);
const idle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
const visible=t=>row(t).evaluate(strip=>{
 const box=strip.getBoundingClientRect();
 return [...strip.children].filter(e=>{
  const r=e.getBoundingClientRect();
  return r.left>=box.left-.51&&r.right<=box.right+.51&&r.top>=box.top-.51&&r.bottom<=box.bottom+.51
 }).map(e=>e.dataset.type)
});
async function walk(t,open,d){
 if(await inGrid(t)){assert.deepEqual(await visible(t),open);return}
 const seen=new Set();
 for(let i=0;i<=open.length;i++){
  const shown=await visible(t);
  assert.ok(shown.length>=2,'need full targets');
  for(const key of shown)seen.add(key);
  if(await arrows(t,d).getAttribute('aria-disabled')==='true')break;
  const old=await offset(t);
  await browse(t,d);
  assert.ok((await offset(t)-old)*d>0,'each arrow makes progress')
 }
 assert.equal(await arrows(t,d).getAttribute('aria-disabled'),'true');
 assert.deepEqual(seen,new Set(open),'every tower fully reachable');
 assert.deepEqual(await pressed(t),[])
}
async function keyboard(t,open){
 const {p}=t,press=key=>p.keyboard.press(key);
 async function focused(i){
  await idle(p);
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.type),open[i]);
  assert.ok((await visible(t)).includes(open[i]),'focused tower fully visible '+open[i])
 }
 if(open.length<15){await press('T');assert.deepEqual(await pressed(t),[])}
 await arrows(t,-1).focus();
 await press('Tab');await focused(0);
 await press('End');await focused(open.length-1);await press('ArrowLeft');await focused(open.length-2);
 await press('ArrowRight');await focused(open.length-1);await press('Home');await focused(0);
 for(let i=1;i<open.length;i++){await press('Tab');await focused(i)}
 await press('Shift+Tab');await focused(open.length-2);
 assert.deepEqual(await pressed(t),[]);
 await press('Space');assert.deepEqual(await pressed(t),[open.at(-2)]);
 await press('Enter');assert.deepEqual(await pressed(t),[]);
 for(const i of open.keys()){
  await press('1234567890QWERT'[i]);await focused(i);
  assert.deepEqual(await pressed(t),[open[i]])
 }
 await press('Escape');assert.deepEqual(await pressed(t),[])
}
async function grid(t,open){
 const {p}=t;assert.equal(await inGrid(t),1,'desktop shows the whole roster');
 const focused=()=>p.evaluate(()=>document.activeElement.dataset.type),press=key=>p.keyboard.press(key);
 assert.deepEqual(await row(t).locator('.pick b').evaluateAll(list=>list.filter(b=>b.scrollWidth>b.closest('.pick').clientWidth).map(b=>b.textContent)),[],'names fit');
 const launchY=async()=>(await t.button('start').boundingBox()).y,before=await launchY();
 await card(t,open[0]).focus();await press('ArrowDown');assert.equal(await focused(),open[4]);
 await press('ArrowRight');assert.equal(await focused(),open[5]??open[4]);
 await press('Home');await press('ArrowUp');assert.equal(await focused(),open[0]);
 await press('End');assert.equal(await focused(),open.at(-1));
 for(const i of open.keys()){await press('1234567890QWERT'[i]);assert.deepEqual(await pressed(t),[open[i]])}
 await press('Escape');assert.deepEqual(await pressed(t),[]);assert.equal(await launchY(),before)
}
async function roster(t,id){
 const {p}=t,{open}=levels[id];
 await t.unlock(id);await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
 await fits(t,'island '+id);
 const list=await row(t).evaluate(node=>[...node.children].map(e=>e.dataset.type));
 assert.deepEqual(list,open);
 assert.equal(await t.button('page').count(),0);
 for(const key of open)assert.equal(await row(t).getByRole('button',{name:new RegExp(gear[key].name,'i')}).count(),1);
 if(id===0){
  assert.equal(await t.button('browse').count(),0);
  assert.deepEqual(await visible(t),open);return
 }
 if(await t.button('browse').count()){
  assert.equal(await arrows(t,-1).getAttribute('aria-disabled'),'true');
  assert.equal(await arrows(t,1).getAttribute('aria-disabled'),'false');
  await walk(t,open,1);await walk(t,open,-1);await browse(t,1);
  if(!t.touch)await keyboard(t,open)
 }else assert.deepEqual(await visible(t),open);
 if(t.label==='picker-desktop'&&open.length>4)await grid(t,open);
 await t.site(1);
 assert.deepEqual(await pressed(t),[open[0]]);
 assert.match(await t.button('build').innerText(),new RegExp(gear[open[0]].name));
 await t.act('cancel');
 if(id!==17)return;
 assert.equal(open.length,15);
 if(t.label==='picker-compact')await accessibility(t,'fifteen choices');
 if(t.label==='picker-android')assert.equal((await visible(t)).length,3);
 await t.pace('instant');await t.screenshot('available');await walk(t,open,1);
 if(t.label==='picker-compact'||t.label==='picker-webkit'){
  const original=p.viewportSize();
  for(const size of [profiles.landscape,phone,original]){
   await p.setViewportSize(size);await idle(p);await idle(p);
   assert.equal(await arrows(t,1).getAttribute('aria-disabled'),'true','retain the end on rotation');
   assert.ok((await visible(t)).includes('well'))
  }
 }
 const last=open.at(-1),budget=await t.money(),activate=()=>card(t,last)[t.touch?'tap':'click']();
 await activate();assert.deepEqual(await pressed(t),[last]);
 await t.act('cancel');assert.deepEqual(await pressed(t),[]);
 await activate();await activate();assert.deepEqual(await pressed(t),[]);
 await activate();await t.screenshot('end');
 await browse(t,-1);assert.deepEqual(await pressed(t),[last]);
 await t.site(1);
 assert.ok((await visible(t)).includes(last));
 await browse(t,-1);assert.match(await t.button('build').innerText(),/Build Deepwell/);
 assert.equal(await t.money(),budget);assert.equal((await t.state(id)).towers[0],null);
 const x=await offset(t);
 await t.act('build');assert.equal(await t.money(),budget-gear[last].cost);
 const saved=await t.state(id);
 assert.equal(saved.towers[0].type,last);assert.equal(saved.towers.filter(Boolean).length,1);
 assert.equal(await offset(t),x);
 await t.site(1);await t.act('cancel');assert.equal(await offset(t),x);
 await t.act('pause');await p.reload();await t.ready();await t.offlineReady();await t.act('go');
 await p.locator('#seabed').waitFor({state:'hidden'});
 assert.deepEqual(await t.state(id),saved);assert.deepEqual(await pressed(t),[]);
 assert.equal(await t.button('start').count(),1);
 assert.equal(await t.autoChoice().inputValue(),'instant');
 console.log(t.label,'early, five, Mortar-first and all fifteen · independent browsing, repeated picks, one purchase and offline return')
}
// Chromium trusted touch input. Keep the same finger down across settlement,
// then continue dragging. Neither dispatchEvent nor scrollLeft drives the pan.
async function pan(t,session,between){
 const {p}=t,r=await row(t).boundingBox(),x=r.x+r.width*.86,y=r.y+r.height/2;
 const touch=(type,delta=0)=>session.send('Input.dispatchTouchEvent',{
  type,touchPoints:type==='touchEnd'?[]:[{x:x-delta,y,id:1,force:1,radiusX:1,radiusY:1}]
 });
 const old=await offset(t);
 await touch('touchStart');
 try{
  for(let i=1;i<=5;i++)await touch('touchMove',i*16);
  await p.waitForFunction(x=>document.querySelector('.towerStrip').scrollLeft>x+8,old);
  await between();
  const middle=await offset(t);
  assert.ok(middle>old+8,'pan survived the change');
  for(let i=6;i<=10;i++)await touch('touchMove',i*16);
  await p.waitForFunction(x=>document.querySelector('.towerStrip').scrollLeft>x+8,middle);
 }finally{await touch('touchEnd')}
}
async function gestures(t){
 const {p}=t,session=await p.context().newCDPSession(p),id=17,key=runKey(id,'classic');
 const {game:g}=checkpoint(id,1),tail=[];
 g.start();while(g.s.mode==='sail'){tail.push(clone(g.s));g.step()}
 const snapshot=tail.at(-77);
 const started=()=>p.waitForFunction(k=>{
  const s=JSON.parse(localStorage.getItem(k)).state;
  return s.wave===1&&s.mode==='sail'
 },key,{timeout:12000});
 for(const autoDelay of [3,0])for(const pauseEdit of [false,true]){
  const tag=(autoDelay?'delay':'instant')+'-'+(pauseEdit?'paused':'live');
  await openWatch(t,snapshot,{autoNext:true,autoDelay,pauseEdit});
  await t.act('resume');
  if(!pauseEdit){
   // Include keyboard focus in one pass and a real touch choice in the other.
   if(autoDelay)await p.keyboard.press('2');
   else await card(t,'bomb').tap()
  }else if(!autoDelay){
   await card(t,'dart').tap();await browse(t,1);
   assert.match(await p.locator('#hud .kicker').innerText(),/on hold/i);
   assert.deepEqual(await pressed(t),['dart']);await t.act('cancel')
  }
  const scroller=await row(t).elementHandle();
  const picked=pauseEdit?[]:['bomb'];
  const money=await t.money();
  await pan(t,session,async()=>{
   await p.waitForFunction(n=>Number(document.querySelector('#wallet').innerText)>n,money);
   if(autoDelay)await t.button('stopAuto').waitFor();
   else await started();
   assert.ok(await scroller.evaluate(e=>e===document.querySelector('.towerStrip')));
   assert.deepEqual(await pressed(t),picked);
   if(autoDelay&&!pauseEdit)assert.equal(await p.evaluate(()=>document.activeElement.dataset.type),'bomb')
  });
  await idle(p);assert.deepEqual(await pressed(t),picked);
  if(autoDelay&&pauseEdit){
   const type=(await visible(t))[0];
   await card(t,type).tap();
   await browse(t,await arrows(t,1).getAttribute('aria-disabled')==='true'?-1:1);
   assert.match(await t.button('stopAuto').innerText(),/on hold/i);
   assert.deepEqual(await pressed(t),[type]);
   await t.screenshot('held');await p.waitForTimeout(3100);
   assert.equal((await t.state(id)).mode,'plan');
   await t.act('cancel')
  }
  await started();await idle(p);
  assert.ok(await scroller.evaluate(e=>e.isConnected));
  assert.deepEqual(await pressed(t),picked);
  assert.equal((await t.state(id)).wave,1);
  console.log(t.label,tag,'swipe across real clear, bounty and next start, same strip, choice preserved')
 }
 await session.detach()
}
async function run(name){
 const b=await launch(name==='webkit'?'webkit':'chromium'),c=await contextFor(b,profiles[name]||compact);
 let t;
 try{
  t=await watchPage(c,url,'picker-'+name);
  await t.offlineReady();await c.setOffline(true);
  if(name==='swipe')await gestures(t);
  else for(const id of [0,1,9,17])await roster(t,id);
  t.noErrors()
 }catch(e){if(t)await t.screenshot('failure',true);throw e}
 finally{await c.close();await b.close()}
}
try{for(const name of process.argv.length>2?process.argv.slice(2):[...Object.keys(profiles),'swipe'])await run(name)}
finally{server.close()}
