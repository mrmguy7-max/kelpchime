import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {setTimeout as sleep} from 'node:timers/promises';
import {serve} from '../tools/serve.mjs';
import {contextFor,desktop,launch,phone,watchPage} from './ui.mjs';
import {clone,currentCheckpoint,loadWatch} from './scenario.mjs';
import {KEY,runKey} from '../docs/storage.js';
import {KEEL_WAVE} from '../docs/keel.js';

const engine=process.argv[2]||'chromium';
assert(['chromium','webkit'].includes(engine));
const base=await serve(), b=await launch(engine);
const next=t=>t.button('browse','[data-id="1"]');
const card=t=>t.button('pick','[data-type="keel"]');
const popup=t=>t.p.locator('#notice:not([hidden])');
const launchButton=t=>t.p.locator('#towerLauncher');
const seen='kelpchime.drawer.keel';
const warning=/Keel next.*auto-start.*between waves/i;
const unlocked=/Leviathan Keel unlocked in Towers/;
const saved=()=>{const {game}=currentCheckpoint(0,KEEL_WAVE);assert(game.start());const frames=[];
 while(game.s.mode==='sail'){frames.push(clone(game.s));game.step()} assert.equal(game.s.wave,KEEL_WAVE);
 assert(frames.length>95);return frames.at(-95)};
const scroll=t=>t.p.locator('.towerStrip').evaluate(e=>e.scrollLeft);

async function discover({open,delay}){
 const c=await contextFor(b,phone);
 try{
  const t=await watchPage(c,base.url,engine+'-keel-'+open+'-'+delay);
  const state=saved(),key=runKey(state.id,state.difficulty,false,state.scoreRevision,state.layout);
  await loadWatch(t,state,{autoNext:delay!==null,autoDelay:delay??3,speed:1});
  await t.act('go');await t.panel('pause').waitFor();await t.act('resume');
  if(delay===0){await popup(t).filter({hasText:warning}).waitFor();
   assert.equal(await card(t).count(),0,'advance warning is before unlock');
   await t.screenshot('instant-warning');
  }else assert.doesNotMatch(await popup(t).allTextContents().then(x=>x.join(' ')),warning);
  if(open){await t.act('trayOpen');assert.equal(await scroll(t),0)}
  else await launchButton(t).focus();
  await t.p.locator('#announce').filter({hasText:unlocked}).waitFor({state:'attached',timeout:12000});
  await popup(t).filter({hasText:unlocked}).waitFor();
  assert.equal(await popup(t).getAttribute('aria-hidden'),'true','one live region announces unlock');
  if(open){
   assert.match(await next(t).getAttribute('aria-label'),/New: Leviathan Keel/);
   assert(await next(t).evaluate(x=>x.classList.contains('keelMore')));
   assert.equal(await scroll(t),0,'not forced to scroll');
   assert.equal(await card(t).evaluate(e=>e.getBoundingClientRect().left>=e.parentElement.getBoundingClientRect().right-1),true);
  }else{
   assert.equal(await t.p.evaluate(()=>document.activeElement.id),'towerLauncher','not forced to change focus');
   assert.equal(await launchButton(t).locator('.newTower').count(),1);
   assert.equal(await t.button('trayClose').count(),0,'not forced to open');
   await t.act('trayOpen');
   assert.match(await next(t).getAttribute('aria-label'),/New: Leviathan Keel/);
  }
  await t.screenshot('unlock-in-towers');
  if(delay!==null)await t.p.waitForFunction(k=>{
   const s=JSON.parse(localStorage.getItem(k))?.state;return s?.mode==='sail'&&s.wave===11&&s.tick>0
  },key,{timeout:11000});
  else assert.equal(await t.p.evaluate(k=>JSON.parse(localStorage.getItem(k)).state.mode,key),'plan');
  assert.equal(await t.p.evaluate(k=>localStorage.getItem(k),seen),null);
  for(let i=0;i<12&&(await next(t).getAttribute('aria-label')).includes('New:');i++)await t.act('browse','[data-id="1"]');
  assert.equal(await next(t).getAttribute('aria-label'),'Show next towers');
  assert(!(await next(t).evaluate(x=>x.classList.contains('keelMore'))));
  assert.equal(await card(t).locator('.newTower:not([hidden])').count(),1);
  if(delay===0)assert.match(await card(t).innerText(),/Between waves/);
  if(delay===null){await t.act('pick','[data-type="keel"]');assert.equal(await card(t).locator('.newTower:not([hidden])').count(),0);
   await t.act('trayClose');assert.equal(await launchButton(t).locator('.newTower').count(),0)
  }
  t.noErrors();
 }finally{await c.close()}
}

// Delay a cache-only soundtrack request at the local HTTP origin, not the
// renderer. This leaves the actual worker pending even in WebKit.
async function focusAtCache(opener){
 let release, observed;
 const gate=new Promise(r=>release=r), requested=new Promise(r=>observed=r);
 const proxy=createServer(async(req,res)=>{
  try{
   if(req.url.endsWith('/assets/music0.mp3')){observed();await gate}
   const local=new URL(req.url,base.url);
   if(local.origin!==new URL(base.url).origin){res.writeHead(400);res.end();return}
   const v=await fetch(local);
   res.writeHead(v.status,{'Content-Type':v.headers.get('content-type')||'application/octet-stream','Cache-Control':'no-store'});
   res.end(Buffer.from(await v.arrayBuffer()));
  }catch{res.writeHead(503);res.end('test proxy error')}
 });
 await new Promise(ok=>proxy.listen(0,'127.0.0.1',ok));
 const c=await contextFor(b,desktop,false);
 try{
  const url='http://127.0.0.1:'+proxy.address().port+'/kelpchime/';
  const t=await watchPage(c,url,engine+'-cache-'+opener);const button=t.button(opener);
  await Promise.race([requested,sleep(15000,undefined,{ref:false}).then(()=>{throw Error('Real worker cache did not request gated soundtrack')})]);
  assert.equal(await t.p.evaluate(()=>window.harbor.status().cached),false);
  await button.focus();await t.p.keyboard.press('Enter');await t.panel(opener).waitFor();
  release();await t.offlineReady();
  await t.p.keyboard.press('Escape');await t.p.locator('#sheet').waitFor({state:'hidden'});
  assert(await button.evaluate(e=>e===document.activeElement&&e.isConnected));
  await t.screenshot('keyboard-focus-returned');
  await t.p.keyboard.press('Enter');await t.panel(opener).waitFor();
  await t.p.keyboard.press('Escape');assert(await button.evaluate(e=>e===document.activeElement&&e.isConnected));
  t.noErrors();
 }finally{release();await c.close();await new Promise(ok=>proxy.close(ok))}
}

async function guide(){
 const c=await contextFor(b,{width:568,height:320},false);
 try{
  const t=await watchPage(c,base.url,engine+'-short-guide');
  await t.button('guide').focus();await t.p.keyboard.press('Enter');
  for(const tab of [1,2]){
   await t.act('chapter','[data-id="'+tab+'"]');const field=t.p.locator('#guideFind');
   await field.focus();await t.p.keyboard.press('Tab');await t.p.keyboard.press('Tab');
   await t.p.keyboard.press('Shift+Tab');await t.p.keyboard.press('Shift+Tab');
   await field.evaluate(e=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const actual=await field.evaluate(e=>{const r=e.getBoundingClientRect(),h=document.querySelector('#sheet .sheethead').getBoundingClientRect(),
    box=document.querySelector('#sheet').getBoundingClientRect();return {active:e===document.activeElement,top:r.top,head:h.bottom,bottom:r.bottom,limit:box.bottom}});
   assert(actual.active&&actual.top>=actual.head+1&&actual.bottom<=actual.limit-1,JSON.stringify({tab,actual}));
   await t.screenshot('visible-guide-focus-'+tab);
  }
  t.noErrors();
 }finally{await c.close()}
}
try{
 await discover({open:true,delay:null});await discover({open:false,delay:null});
 await discover({open:true,delay:0});await discover({open:true,delay:3});
 console.log(engine+': actual paid wave 11 into wave 12, open/closed and manual/Instant/three-second; no focus or clock change.');
 for(const opener of ['difficulty','activities','settings','guide'])await focusAtCache(opener);
 await guide();
 console.log(engine+': initial and cached dialog keyboard focus plus short-landscape tower/swimmer selector rings passed.');
}finally{await b.close();base.server.close()}
