import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {revealWorkshop,workshopGlyphs} from './workshop-native.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {openWatch,clone} from './scenario.mjs';
import {keelOutlets,pressureQuote} from '../docs/keel.js';
import {paidLace,kilnSite,keelSite,outlets,restore} from './keel-pressure-scenario.mjs';

const engine=process.argv[2]||'chromium',dir=resolve('test-results/keel-pressure-'+engine);
const report=[];await mkdir(dir,{recursive:true});
let host,browser;
const outletText=/Wave 14 (?:Leviathan )?Keel: A \/ B → no outlets/;
const id=n=>'[data-id="'+n+'"]';
const cov=t=>t.p.locator('#pressureTerms');
const branch=(t,b=1)=>t.button('upgrade',id(b));
const turnBranch=async(t,b=1)=>{
 const button=branch(t,b);await revealWorkshop(button);await workshopGlyphs(button);
 return t.act('upgrade',id(b))
};
const read=t=>t.state(8,'classic',false,3);
const shot=(t,name)=>t.p.screenshot({path:resolve(dir,name+'.png'),animations:'disabled'});
const close=t=>t.act('cancel');
const coverage=g=>keelOutlets(g,keelSite,outlets(g)).map(q=>q.lanes);
async function geometry(el,button=false){
 const v=await el.evaluate(node=>{
  let L=0,T=0,R=innerWidth,B=innerHeight;
  const ancestors=[];
  for(let p=node.parentElement;p;p=p.parentElement){
   const s=getComputedStyle(p),q=p.getBoundingClientRect();
   if(/auto|scroll|hidden|clip/.test(s.overflowX)){L=Math.max(L,q.left);R=Math.min(R,q.right)}
   if(/auto|scroll|hidden|clip/.test(s.overflowY)){T=Math.max(T,q.top);B=Math.min(B,q.bottom)}
   ancestors.push({id:p.id,className:p.className,rect:q.toJSON(),overflow:[s.overflowX,s.overflowY],
    scroll:[p.scrollLeft,p.scrollTop],client:[p.clientWidth,p.clientHeight],size:[p.scrollWidth,p.scrollHeight],
    display:s.display,rows:s.gridTemplateRows,maxHeight:s.maxHeight});
  }
  const allowed=r=>r.width>0&&r.height>0&&r.left>=L-1&&r.top>=T-1&&r.right<=R+1&&r.bottom<=B+1;
  const r=node.getBoundingClientRect(),range=document.createRange();
  range.selectNodeContents(node);
  const boxes=[...range.getClientRects()].filter(r=>r.width>1&&r.height>1);
  const fully=allowed(r)&&boxes.length>0&&boxes.every(allowed);
  return {text:node.innerText,w:r.width,h:r.height,fully,...(fully?{}:{
   box:r.toJSON(),clippedText:boxes.filter(v=>!allowed(v)).map(v=>v.toJSON()),
   limit:{L,T,R,B},ancestors,focus:document.activeElement?.dataset.do,
   viewport:{width:visualViewport.width,height:visualViewport.height,offsetTop:visualViewport.offsetTop}})}
 });
 assert(v.fully,JSON.stringify(v));
 if(button)assert(v.w>=43.9&&v.h>=43.9,JSON.stringify(v));
 return v
}
async function rail(t,expectForecast){
 return t.p.locator('#hud').evaluate((hud,expectForecast)=>{
  const heading=hud.querySelector('.heading'),kicker=heading.querySelector('.kicker');
  const fore=hud.querySelector('.hudForecast'),pause=hud.querySelector('[data-do=pause]');
  const cash=hud.querySelector('.assets'),rect=e=>e.getBoundingClientRect().toJSON();
  const box=rect(heading),cross=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const button=b=>{
   const at=rect(b),hit=document.elementFromPoint(at.x+at.width/2,at.y+at.height/2);
   return {at,accessible:at.width>=44&&at.height>=44&&b.contains(hit)}
  };
  const q=document.createRange(),walker=document.createTreeWalker(kicker,NodeFilter.SHOW_TEXT),glyphs=[];
  for(let n=walker.nextNode();n;n=walker.nextNode())if(n.nodeValue.trim()&&!n.parentElement.closest('.sr')){
   q.selectNodeContents(n);glyphs.push(...[...q.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>r.toJSON()))
  }
  const forecast=button(fore),pauseTarget=button(pause),assets=rect(cash);
  const sameState=expectForecast?!fore.hidden:fore.hidden;
  const valid=sameState&&glyphs.length>0&&glyphs.every(r=>r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&
   !cross(r,assets)&&!cross(r,pauseTarget.at)&&(!expectForecast||!cross(r,forecast.at)))&&pauseTarget.accessible&&(!expectForecast||forecast.accessible);
  return {text:kicker.innerText,valid,box,glyphs,assets,forecast,pauseTarget}
 },expectForecast)
}
async function pressureGeometry(t,label){
 try{
  return [await geometry(cov(t)),await geometry(t.button('keepPressure'),true),
   await geometry(t.button('confirmPressure'),true)]
 }catch(e){
  // Capture the original failure without scrolling the warning into view
  // or waiting an extra frame before measuring its actual first layout.
  await Promise.allSettled([shot(t,label+'-FAILED'),writeFile(resolve(dir,label+'-FAILED.json'),
   JSON.stringify({reason:e.message,expected:e.expected,actual:e.actual},null,2)+'\n')]);
  throw e
 }
}
async function planning(t,size,keelBranch){
 const g=paidLace(14,keelBranch);
 await openWatch(t,clone(g.s),{pauseEdit:false,autoNext:true,autoDelay:0});
 const board=()=>t.p.locator('#board').boundingBox(),before=await board();
 const closed=await rail(t,false);
 assert(closed.valid,'closed dock overlaps HUD: '+JSON.stringify(closed));
 await t.act('site',id(kilnSite));
 const risky=branch(t);
 await revealWorkshop(risky);await workshopGlyphs(risky);
 assert.match(await risky.innerText(),outletText);
 assert.equal(await risky.getAttribute('data-price'),'95');
 const risk=await geometry(risky,true);
 await turnBranch(t,1);
 await cov(t).waitFor();
 assert.match(await cov(t).innerText(),outletText);
 assert.match(await cov(t).innerText(),/Quick vent keeps coverage/);
 assert.equal(await t.money(),133);
 assert.equal((await read(t)).towers[kilnSite].grade,1);
 assert.equal(await t.p.locator(':focus').getAttribute('data-do'),'keepPressure');
 const terms=await pressureGeometry(t,'quote-'+size.width+'-keel'+keelBranch);
 await shot(t,'quote-'+size.width+'-keel'+keelBranch);
 const hud=await rail(t,true);
 assert.deepEqual(await board(),before,'opening pressure confirmation moved the board');
 assert.match(hud.text,/Wave 14\s*\/\s*24/i);
 assert(hud.valid,'actual pressure confirmation overlaps HUD: '+JSON.stringify(hud));
 await writeFile(resolve(dir,'quote-'+size.width+'-keel'+keelBranch+'-hud.json'),JSON.stringify(hud,null,2)+'\n');
 if(size.width===390)await t.p.keyboard.press('Escape');else await t.act('keepPressure');
 assert.equal(await cov(t).count(),0);
 assert.equal(await t.money(),133);
 assert.equal((await read(t)).towers[kilnSite].grade,1);
 if(keelBranch===0){
  await turnBranch(t,1);await t.act('confirmPressure');
  assert.equal(await t.money(),38);
  assert.equal((await read(t)).towers[kilnSite].grade,3);
  await close(t);await t.act('site',id(keelSite));
  assert.match(await t.p.locator('#towerWorkshop .keelDuty').innerText(),/No active outlet/);
 }else{
  await turnBranch(t,0);
  assert.equal(await t.money(),38);
  assert.equal((await read(t)).towers[kilnSite].grade,2);
  await close(t);await t.act('site',id(keelSite));
  assert.match(await t.p.locator('#towerWorkshop .keelDuty').innerText(),/2 outlets/);
 }
 report.push({kind:'paid-plan',size,keelBranch,risk,terms});t.noErrors()
}
async function live(t){
 const g=paidLace(13,0);assert(g.start());
 while(g.s.money<95){g.step();assert.equal(g.s.mode,'sail')}
 const risk=pressureQuote(g,kilnSite,1);assert.equal(risk.wave,14);
 await openWatch(t,clone(g.s),{pauseEdit:false,autoNext:true,autoDelay:0,speed:1});
 await t.panel('pause').waitFor();await t.act('resume');
 await t.act('site',id(kilnSite));
 await turnBranch(t,1);
 await cov(t).waitFor();
 assert.match(await cov(t).innerText(),outletText);
 assert.match(await cov(t).innerText(),/This wave is unchanged/);
 assert.equal((await read(t)).towers[kilnSite].grade,1);
 assert.deepEqual(coverage(restore({s:await read(t)})),[[0],[1]]);
 await pressureGeometry(t,'combat-next');
 await shot(t,'combat-next');
 await t.p.waitForFunction(()=>document.querySelector('#pressureTerms')?.innerText.includes('Auto-start cancelled'),null,{timeout:55000});
 assert.doesNotMatch(await cov(t).innerText(),/This wave is unchanged/);
 await pressureGeometry(t,'combat-settled');
 assert.equal((await read(t)).wave,13);
 assert.equal((await read(t)).mode,'plan');
 const purse=await t.money();
 await t.act('confirmPressure');
 assert.equal(await t.money(),purse,'stale combat quote must not purchase after a transition');
 assert.equal((await read(t)).towers[kilnSite].grade,1);
 assert.equal(await t.p.locator(':focus').getAttribute('data-do'),'keepPressure');
 await t.act('confirmPressure');
 assert.equal(await t.money(),purse-95);
 assert.equal((await read(t)).towers[kilnSite].grade,3);
 const prefs=(await t.log()).prefs;
 assert.equal(prefs.autoNext,true);assert.equal(prefs.autoDelay,0);assert.equal(prefs.pauseEdit,false);
 await close(t);assert.match(await t.button('start').innerText(),/wave 14/i);
 report.push({kind:'live-stale-instant',purse,mode:'plan',grade:3});
 t.noErrors()
}
async function recovery(t){
 const g=paidLace();
 await openWatch(t,clone(g.s),{pauseEdit:false,autoNext:false,speed:3});
 await t.act('site',id(kilnSite));await turnBranch(t,1);await t.act('confirmPressure');
 await close(t);await t.act('start');
 await t.panel('report').waitFor({timeout:55000});
 assert.equal((await read(t)).mode,'lost');assert.equal(await t.life(),0);
 await t.act('retry');
 assert.equal((await read(t)).mode,'plan');assert.equal(await t.life(),6);
 await t.act('site',id(kilnSite));await t.act('sell');
 if(await t.button('confirmSell').count())await t.act('confirmSell');
 assert.equal(await t.money(),278);
 await t.act('site',id(keelSite));
 assert.match(await t.p.locator('#towerWorkshop .keelDuty').innerText(),/2 outlets/);
 const c=t.p.context();
 await c.setOffline(true);
 try{
  await t.p.reload({waitUntil:'domcontentloaded'});await t.ready();await t.act('go');
  await t.p.locator('#seabed').waitFor({state:'hidden'});
  await t.act('site',id(keelSite));
  assert.match(await t.p.locator('#towerWorkshop .keelDuty').innerText(),/2 outlets/);
  assert.equal(await t.money(),278);
  assert.equal((await read(t)).towers[kilnSite],null);
  await shot(t,'retry-sale-offline')
 }finally{await c.setOffline(false)}
 report.push({kind:'retry-sale-offline',money:278});t.noErrors()
}
async function reverse(t){
 const g=paidLace();
 assert(g.sell(keelSite));assert(g.upgrade(kilnSite,1));
 await openWatch(t,clone(g.s),{pauseEdit:false});
 await t.act('site',id(keelSite));await t.act('pick','[data-type="keel"]');
 const action=await t.p.locator('#buildCard .placeAction').innerText();
 assert.match(action,/Brine Kiln at site 4 blocks this wave/);
 assert.equal(await t.button('build').count(),0);
 assert.equal(await t.money(),g.s.money);
 await shot(t,'reverse-order');
 report.push({kind:'reverse',action});t.noErrors()
}
try{
 host=await serve();browser=await launch(engine);
 for(const size of [{width:320,height:568},{width:390,height:844},{width:568,height:320}]){
  const c=await contextFor(browser,size,true),unexpected=[];
  try{
   const origin=new URL(host.url).origin;
   await c.route(/^https?:/,r=>{
    if(new URL(r.request().url()).origin===origin)return r.continue();
    unexpected.push(new URL(r.request().url()).origin);return r.abort()
   });
   const t=await watchPage(c,host.url,'keel-pressure-'+engine+'-'+size.width);
   for(const b of [0,1])await planning(t,size,b);
   if(size.width===390){await live(t);await recovery(t);await reverse(t)}
   assert.deepEqual(unexpected,[])
  }finally{await c.close()}
 }
 console.log('A7 paid compact before/after, safe choice, live/next, stale Instant, reverse order: '+engine)
}finally{
 await writeFile(resolve(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 await browser?.close();host?.server.close()
}
