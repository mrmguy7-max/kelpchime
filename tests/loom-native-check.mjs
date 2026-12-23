// Sanctioned hosted candidate test only. Use a sealed candidate and exact URL
// supplied by the release coordinator; never run against the public user's app.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {COAST_SCORE} from '../docs/scores.js';
import {KEY,runKey} from '../docs/storage.js';
import {launch,contextFor,watchPage} from '../tests/ui.mjs';
import {loadWatch} from '../tests/scenario.mjs';
import {assertWorker} from '../tests/release-origin.mjs';
import {registeredLoomAtlas} from '../docs/loom-atlas.js';
import {quoteAnchorPointers} from '../docs/anchor-engine-bridge.js';
import {sampleChannel} from '../docs/swim.js';

const engine=process.argv[2];assert(['chromium','webkit'].includes(engine));
const url=new URL(process.env.KELP_LOOM_APP_PRIVATE_URL),allowedOrigin=process.env.KELP_LOOM_APP_AUTHORIZED_ORIGIN;
assert.equal(url.origin,allowedOrigin,'coordinator must provide and separately allow exact private origin');
const worker=process.env.KELP_LOOM_APP_WORKER;
assert.match(worker??'',/^[a-f0-9]{16}$/);assert.notEqual(worker,'2b73d7a000847daa');
const evidence=resolve(process.env.KELP_LOOM_APP_EVIDENCE||'test-results/loom-app-native-'+engine);
await mkdir(evidence,{recursive:true});
const records=[],b=await launch(engine),ID=2,site=1,layout=levels[ID].layout;
const k=runKey(ID,'classic',false,COAST_SCORE,layout);
// Fixed interior Iron Narrows witnesses, not a search that would follow geometry regressions.
const single={x:201,y:324},pair=[{x:139,y:393},{x:177,y:393}];
const qr=(g,grade,points,partial=false)=>{
 const edition=registeredLoomAtlas(g.level);assert(edition);
 return quoteAnchorPointers(g,{pad:site,grade,points,edition,allowMooring:edition.allowMooring,partial})
};
const nearby=({x,y},r=3)=>[-r,-r/2,0,r/2,r].flatMap(i=>[-r,-r/2,0,r/2,r].map(j=>({x:x+i,y:y+j})));
function validateWitnesses(g,trail){
 for(const p of nearby(single))assert.equal(qr(g,1,[p]).anchors?.[0].surface,'bank','interior single witness');
 for(const a of nearby(pair[0]))for(const b of nearby(pair[1])){
  const q=qr(g,3,[a,b]);
  assert.equal(q.code,'legal','robust independent pair');
  assert.deepEqual(q.anchors.map(a=>a.surface),['bank','bank']);
  assert(q.hits.some(h=>h.wire===2)&&q.hits[1]?.d-q.hits[0]?.d>=60,'pair must reach meaningfully separate bends');
 }
 for(const p of nearby(trail)){
  assert.equal(qr(g,3,[p],true).code,'in-trail','invalid lane sample is well inside');
 }
}
const watch=async(t,fromSide=false)=>t.p.evaluate(([key,side])=>{
 const value=JSON.parse(localStorage.getItem(key+(side?'.loom1':'')));
 return side?JSON.parse(value?.slot??'null')?.state:value?.state
},[k,fromSide]);
const raw=t=>t.p.evaluate(([key,keeper])=>({state:localStorage.getItem(key),side:localStorage.getItem(key+'.loom1'),keeper:localStorage.getItem(keeper)}),[k,KEY]);
const note=t=>t.p.locator('#loomDraftStatus').innerText();
const sizes=[{width:320,height:568},{width:375,height:667},{width:390,height:680},{width:390,height:681},{width:390,height:844},{width:568,height:320},{width:568,height:375},{width:1024,height:720}];
function studio(){
 const g=new Game(ID,undefined,'classic',{revision:COAST_SCORE});g.s.runId='loom-native-witness';g.s.money=535;
 assert(g.build(site,'loom'));assert(g.upgrade(site));return g
}
async function screenPoint(t,world,level){
 const pads=level.pads;
 const P=[0,pads.findIndex(p=>Math.abs(p.x-pads[0].x)>45)];
 return t.p.evaluate(({picks,coords,q})=>{
   const points=picks.map(i=>{const e=document.querySelector('#posts [data-id="'+i+'"]');return [parseFloat(e.style.left),parseFloat(e.style.top)]});
   const z=(points[1][0]-points[0][0])/(coords[1].x-coords[0].x),box=document.getElementById('board').getBoundingClientRect();
   const left=box.x+points[0][0]-z*coords[0].x,top=box.y+points[0][1]-z*coords[0].y;
   return {x:left+z*q.x,y:top+z*q.y,z,left,top};
 },{picks:P,coords:P.map(i=>pads[i]),q:world})
}
async function tapMap(t,world,l){
 const p=await screenPoint(t,world,l);
 const hit=await t.p.evaluate(({x,y})=>document.elementsFromPoint(x,y).slice(0,5).map(e=>({
  tag:e.tagName,id:e.id,classes:e.classList.value,act:e.dataset.do,site:e.dataset.id
 })),p);
 assert.equal(hit[0]?.id,'board','world coordinate must hit the canvas: '+JSON.stringify({world,point:p,hit}));
 await t.p.evaluate(()=>{
  const e=document.getElementById('board');delete e.dataset.nativeLoomInput;
  e.addEventListener('pointerdown',ev=>{
   e.dataset.nativeLoomInput=JSON.stringify([ev.clientX,ev.clientY,ev.pointerType,ev.isTrusted,ev.isPrimary])
  },{once:true,capture:true});
 });
 if(t.touch)await t.p.touchscreen.tap(p.x,p.y);else await t.p.mouse.click(p.x,p.y);
 const [x,y,type,trusted,primary]=JSON.parse(await t.p.locator('#board').getAttribute('data-native-loom-input')??'null');
 assert.equal(type,t.touch?'touch':'mouse');assert(trusted&&primary,'native pointer actually reached canvas');
 const received={x:(x-p.left)/p.z,y:(y-p.top)/p.z};
 assert(Math.max(Math.abs(received.x-world.x),Math.abs(received.y-world.y))<=3,
   'native input drifted beyond the prequalified interior: '+JSON.stringify({world,received,p,x,y}));
 return {world,received,screen:{x,y},type}
}
async function padRouting(t,i,editing){
 const q=await t.p.evaluate(i=>{
  const pads=document.querySelector('#posts'),button=pads.querySelector('[data-id="'+i+'"]');
  const r=button.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {inert:pads.inert,pointer:getComputedStyle(button).pointerEvents,hitPad:!!hit&&button.contains(hit),hitBoard:hit?.id==='board'}
 },i);
 assert.equal(q.inert,editing,JSON.stringify(q));
 if(editing)assert(q.pointer==='none'&&q.hitBoard&&!q.hitPad,JSON.stringify(q));
 else assert(q.pointer!=='none'&&q.hitPad&&!q.hitBoard,JSON.stringify(q));
}
async function nativeMeasure(t,label,state){
 const out=await t.p.evaluate(()=>{
  const box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
  const test=e=>{
   const [x,y,w,h]=box(e),hit=document.elementFromPoint(x+w/2,y+h/2),rect=[0,0,innerWidth,innerHeight];
   for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){
    const css=getComputedStyle(p), r=p.getBoundingClientRect(), keep=v=>/scroll|auto|clip|hidden/.test(v);
    if(keep(css.overflowX)){rect[0]=Math.max(rect[0],r.left+p.clientLeft);rect[2]=Math.min(rect[2],r.left+p.clientLeft+p.clientWidth)}
    if(keep(css.overflowY)){rect[1]=Math.max(rect[1],r.top+p.clientTop);rect[3]=Math.min(rect[3],r.top+p.clientTop+p.clientHeight)}
   }
   const range=document.createRange();range.selectNodeContents(e);
   return {disabled:!!e.disabled,box:[x,y,w,h],visible:[Math.min(rect[2],x+w)-Math.max(rect[0],x),Math.min(rect[3],y+h)-Math.max(rect[1],y)],
    hit:hit===e||e.contains(hit),ink:[...range.getClientRects()].filter(z=>z.width&&z.height).map(z=>[z.left,z.top,z.right,z.bottom]),text:e.textContent,clip:rect};
  };
  const port=document.querySelector('.loomDraftBody'),cue=document.querySelector('.loomDraftFooter .workshopScrollCue');
  const actualScroll={h:port.clientHeight,content:port.scrollHeight,cue:getComputedStyle(cue).visibility==='visible',top:port.scrollTop};
  const tools=[...port.querySelectorAll('button')].map(b=>({...test(b),do:b.dataset.do,id:b.dataset.id}));
  return {viewport:[innerWidth,innerHeight],v:[visualViewport.width,visualViewport.height],room:box(document.querySelector('#towerWorkshop')),
   board:box(document.querySelector('#board')),scroll:[scrollX,scrollY],actualScroll,tools,apply:test(document.querySelector('#loomDraftApply')),
   cancel:test(document.querySelector('[data-do=loomAbort]')),message:test(document.querySelector('#loomDraftStatus'))}
 });
 records.push({engine,label,state,...out});
 await t.p.screenshot({path:resolve(evidence,label+'-'+state+'.png')});
 if(state==='ready'||state==='invalid'||state==='warning'){
   assert.deepEqual(out.scroll,[0,0],'the dock cannot move the page');
   assert.equal(out.actualScroll.cue,out.actualScroll.content>out.actualScroll.h+1,'truthful local scroll cue');
   for(const [name,w] of [['apply',out.apply],['cancel',out.cancel],...out.tools.map(q=>[q.do+(q.id??''),q])]){
    assert(w.visible.every(px=>px>=43.9)&&(w.disabled||w.hit),label+' '+name+' is not fully reachable: '+JSON.stringify(w));
    assert(w.ink.every(i=>i[0]>=w.clip[0]-.5&&i[1]>=w.clip[1]-.5&&i[2]<=w.clip[2]+.5&&i[3]<=w.clip[3]+.5),label+' '+name+' has clipped text');
   }
   assert(out.message.ink.every(i=>i[0]>=out.message.clip[0]-.5&&i[1]>=out.message.clip[1]-.5&&i[2]<=out.message.clip[2]+.5&&i[3]<=out.message.clip[3]+.5),
       label+' active anchor instruction is visibly clipped');
 }
 return out
}
async function activity(t,label){
 // Purposeful native swipe through the tower strip while the actual wave runs.
 const state=await watch(t,true),tok=state?.tick;
 const strip=t.p.locator('.towerStrip:visible'),before=await strip.evaluate(e=>e.scrollLeft),box=await strip.boundingBox();
 assert(box&&box.width>50);
 if(engine==='chromium'&&t.touch){
   const c=await t.p.context().newCDPSession(t.p);const y=box.y+box.height/2,x=box.x+box.width-20;
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let j=1;j<=6;j++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-j*22,y}]});
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();
   await strip.evaluate((e,x)=>{if(e.scrollLeft===x) e.getBoundingClientRect()},before);
   await t.p.waitForFunction(([x])=>document.querySelector('.towerStrip').scrollLeft>x,[before]);
   records.push({label,actualTouchSwipe:true});
 }else{
   await t.act('browse','[data-id="1"]');
   records.push({label,actualTouchSwipe:false,input:'native next-roster control; do not call it a WebKit swipe'});
 }
 await t.p.waitForFunction(([key,tick])=>{
    const a=JSON.parse(localStorage.getItem(key+'.loom1'));return (JSON.parse(a?.slot??'null')?.state.tick??0)>tick
 },[k,tok??0]);
 assert.equal((await watch(t,true)).mode,'sail')
}
try{
 for(const size of sizes){
  const l=size.width+'x'+size.height,ctx=await contextFor(b,size);
  let t;
  try{
   t=await watchPage(ctx,url.href,engine+'-loom-app-'+l);
   await t.offlineReady(); // A first visit must be controlled before asking which worker is active.
   await assertWorker(t,worker);
   const g=studio(),trail=sampleChannel(g.level.routes[0],118);
   validateWitnesses(g,trail);
   await loadWatch(t,g.s,{pauseEdit:false,autoNext:false,reduced:size.height===681,contrast:size.height===680});
   await t.act('chart');await t.act('island','[data-id="2"]');await t.act('sail');
   await t.p.locator('#seabed').waitFor({state:'hidden'});await t.site(site+1);
   const original=await watch(t);await padRouting(t,site,false);
   await t.act('turn');assert.notEqual((await watch(t)).towers[site].link,original.towers[site].link,'keeps native older post cycle');
   await t.act('loomMove');await padRouting(t,site,true);
   if(!t.touch)assert(await t.p.locator('#board').evaluate(e=>e===document.activeElement),'anchor edit starts at the labeled keyboard surface');
   const initial=await tapMap(t,single,g.level);
   records.push({label:l,trace:'single bank',input:initial});
   await nativeMeasure(t,l,'first-preview');
   assert.match(await note(t),/solid bank/);
   if(!t.touch){
    await t.p.keyboard.press('ArrowLeft');
    await t.p.keyboard.press('Escape');
    assert.equal(await t.p.locator('#loomDraftStatus').count(),0,'keyboard can cancel the draft');
   }else await t.act('loomAbort');
   await padRouting(t,site,false);
   assert.equal((await raw(t)).side,null,'cancel cannot persist or spend');
   assert.equal(await t.money(),g.s.money);
   await t.act('upgrade','[data-id="1"]');await padRouting(t,site,true);
   await tapMap(t,g.level.pads[site],g.level);
   assert.match(await note(t),/away from tower pads/,'a real tap on a pad is now rejected by anchor geometry, not a tower-selection click');
   assert.equal(await t.button('loomApply').isEnabled(),false);
   const bad=await tapMap(t,trail,g.level);
   records.push({label:l,trace:'invalid trail',input:bad});
   assert.match(await note(t),/outside the swim lane/);
   assert.equal(await t.button('loomApply').isEnabled(),false);
   await nativeMeasure(t,l,'invalid');
   const first=await tapMap(t,pair[0],g.level);
   assert.match(await note(t),/Choose the second anchor/);
   await t.act('loomStep','[data-id="1"]');
   const duplicate=await tapMap(t,pair[0],g.level);
   assert.match(await note(t),/Cross a different stretch/,'same anchor must not buy a second copy of one wire');
   assert.equal(await t.button('loomApply').isEnabled(),false);
   const second=await tapMap(t,pair[1],g.level);
   records.push({label:l,trace:'paid independent anchors',first,duplicate,second});
   const ready=await nativeMeasure(t,l,'ready');
   assert.match(await note(t),/Anchor 1:.*Anchor 2:/);assert(await t.button('loomApply').isEnabled());
   const firstCopy=await raw(t);
   await t.act('loomApply');
   await padRouting(t,site,false);
   const q=await watch(t,true);
   const paid=q.towers[site].loomV1.points,received=[first.received,second.received];
   const round=(v)=>Math.round(v*2)/2;
   assert.equal(paid.length,2);
   for(const [i,p] of paid.entries())for(const axis of ['x','y']){
    const v=received[i][axis],delta=Math.abs(p[axis]-round(v)),atTie=Math.abs(v*2-Math.floor(v*2)-.5)<.003;
    assert(delta<1e-8||atTie&&delta===.5,'saved half-unit must equal the received native pointer '+JSON.stringify({paid,received}));
   }
   assert.deepEqual(qr(g,3,paid).points,paid,'round trip independently validates both actual placed anchors');
   await t.p.screenshot({path:resolve(evidence,l+'-applied.png')});
   assert.equal(q.money,g.s.money-90);assert.equal(q.towers[site].grade,3);
   assert.equal((await raw(t)).state,firstCopy.state,'legacy bytes preserved after actual two-wire purchase');
   const {x,y,width,height}=await t.p.locator('#board').boundingBox();
   assert.deepEqual([x,y,width,height],ready.board,'controller must not move actual board camera');
   await t.act('cancel');
   await t.act('start');await t.button('ring').waitFor();
   if(await t.button('trayOpen').count())await t.act('trayOpen');
   await t.p.locator('.towerStrip:visible').waitFor();await activity(t,l);
   await t.act('pause');const stopped=await watch(t,true);assert(stopped.tick>0);
   await t.act('resume');
   // A complete rerender or pause/resume must not replace real saved anchors.
   assert.deepEqual((await watch(t,true)).towers[site].loomV1.points,q.towers[site].loomV1.points);
   if(size.width===320){
    const selection=(await watch(t,true)).towers[site].loomV1;
    await t.act('pause');await t.p.close();await ctx.setOffline(true);
    t=await watchPage(ctx,url.href,engine+'-loom-app-cold-'+l);await t.offlineReady();await assertWorker(t,worker);
    await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
    assert.deepEqual((await watch(t,true)).towers[site].loomV1,selection,'saved custom wires survive a genuinely cold offline reopen');
    await t.panel('pause').waitFor();await t.act('resume');
    await padRouting(t,site,false);await t.site(site+1);
    assert.match(await t.p.locator('#towerWorkshop').innerText(),/custom anchors/);
    await t.p.screenshot({path:resolve(evidence,l+'-custom-cold-offline.png')});
    records.push({label:l,coldOfflineCustom:true,status:(await watch(t,true)).mode});
   }
   t.noErrors()
  }catch(e){records.push({engine,label:l,failure:String(e)});await t?.p.screenshot({path:resolve(evidence,l+'-FAILED.png')}).catch(()=>null)}
  finally{await ctx.close()}
 }
 await writeFile(resolve(evidence,'native-app-loom.json'),JSON.stringify({worker,engine,records},null,2));
 assert(records.every(r=>!r.failure),JSON.stringify(records.filter(r=>r.failure)));
}finally{await b.close()}
