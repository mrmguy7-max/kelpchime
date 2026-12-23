// Sanctioned hosted candidate test only. Use a sealed candidate and exact URL
// supplied by the release coordinator; never run against the public user's app.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {COAST_SCORE} from '../docs/scores.js';
import {KEY,runKey} from '../docs/storage.js';
import {launch,contextFor,watchPage} from '../tests/ui.mjs';
import {loadWatch} from '../tests/scenario.mjs';
import {assertWorker} from '../tests/release-origin.mjs';

const engine=process.argv[2];assert(['chromium','webkit'].includes(engine));
const url=new URL(process.env.KELP_LOOM_APP_PRIVATE_URL),allowedOrigin=process.env.KELP_LOOM_APP_AUTHORIZED_ORIGIN;
assert.equal(url.origin,allowedOrigin,'coordinator must provide and separately allow exact private origin');
const worker=process.env.KELP_LOOM_APP_WORKER;
assert.match(worker??'',/^[a-f0-9]{16}$/);assert.notEqual(worker,'2b73d7a000847daa');
const evidence=resolve(process.env.KELP_LOOM_APP_EVIDENCE||'test-results/loom-app-native-'+engine);
await mkdir(evidence,{recursive:true});
const records=[],b=await launch(engine),ID=2,site=1,layout=levels[ID].layout;
const k=runKey(ID,'classic',false,COAST_SCORE,layout);
const census=JSON.parse(await readFile(new URL('./loom-witnesses.json',import.meta.url),'utf8'));
const setup=census.evidence.find(l=>l.id===ID).actions[1].pads[site];
const witness=(n,i=0)=>setup.grades[n].anchors[i].point;
const watch=async(t,fromSide=false)=>t.p.evaluate(([key,side])=>{
 const value=JSON.parse(localStorage.getItem(key+(side?'.loom1':'')));
 return side?JSON.parse(value?.slot??'null')?.state:value?.state
},[k,fromSide]);
const raw=t=>t.p.evaluate(([key,keeper])=>({state:localStorage.getItem(key),side:localStorage.getItem(key+'.loom1'),keeper:localStorage.getItem(keeper)}),[k,KEY]);
const note=t=>t.p.locator('#loomDraftStatus').innerText();
const sizes=[{width:320,height:568},{width:390,height:680},{width:390,height:681},{width:390,height:844},{width:568,height:320},{width:1024,height:720}];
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
   return {x:box.x+points[0][0]+z*(q.x-coords[0].x),y:box.y+points[0][1]+z*(q.y-coords[0].y),z};
 },{picks:P,coords:P.map(i=>pads[i]),q:world})
}
async function tapMap(t,world,l){
 const p=await screenPoint(t,world,l);
 const hit=await t.p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,p);
 assert.equal(hit,'board','world coordinate should hit the actual canvas, not HUD or mask: '+JSON.stringify(p));
 if(t.touch)await t.p.touchscreen.tap(p.x,p.y);else await t.p.mouse.click(p.x,p.y);
 return p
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
   return {box:[x,y,w,h],visible:[Math.min(rect[2],x+w)-Math.max(rect[0],x),Math.min(rect[3],y+h)-Math.max(rect[1],y)],
    hit:hit===e||e.contains(hit),ink:[...range.getClientRects()].filter(z=>z.width&&z.height).map(z=>[z.left,z.top,z.right,z.bottom]),text:e.textContent,clip:rect};
  };
  return {viewport:[innerWidth,innerHeight],v:[visualViewport.width,visualViewport.height],room:box(document.querySelector('#towerWorkshop')),
   board:box(document.querySelector('#board')),apply:test(document.querySelector('#loomDraftApply')),
   cancel:test(document.querySelector('[data-do=loomAbort]')),message:test(document.querySelector('#loomDraftStatus'))}
 });
 records.push({engine,label,state,...out});
 await t.p.screenshot({path:resolve(evidence,label+'-'+state+'.png')});
 if(state==='ready'||state==='invalid'||state==='warning'){
   for(const name of ['apply','cancel']){
    const w=out[name];assert(w.visible.every(px=>px>=43.9)&&w.hit,label+' '+name+' is not actually usable: '+JSON.stringify(w));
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
   await assertWorker(t,worker);
   const g=studio();
   await loadWatch(t,g.s,{pauseEdit:false,autoNext:false,reduced:size.height===681,contrast:size.height===680});
   await t.act('chart');await t.act('island','[data-id="2"]');await t.act('sail');
   await t.p.locator('#seabed').waitFor({state:'hidden'});await t.site(site+1);
   const original=await watch(t);
   await t.act('turn');assert.notEqual((await watch(t)).towers[site].link,original.towers[site].link,'keeps native older post cycle');
   await t.act('loomMove');
   assert(await t.p.locator('#board').evaluate(e=>e===document.activeElement),'anchor edit starts at the labeled keyboard surface');
   await tapMap(t,witness(1),g.level);
   await nativeMeasure(t,l,'first-preview');
   assert.match(await note(t),/solid bank/);
   if(!t.touch){
    await t.p.keyboard.press('ArrowLeft');
    await t.p.keyboard.press('Escape');
    assert.equal(await t.p.locator('#loomDraftStatus').count(),0,'keyboard can cancel the draft');
   }else await t.act('loomAbort');
   assert.equal((await raw(t)).side,null,'cancel cannot persist or spend');
   assert.equal(await t.money(),g.s.money);
   await t.act('upgrade','[data-id="1"]');
   const trail=g.level.routes[0].samples[118];
   await tapMap(t,trail,g.level);
   assert.match(await note(t),/outside the swim lane/);
   assert.equal(await t.button('loomApply').isEnabled(),false);
   await nativeMeasure(t,l,'invalid');
   await tapMap(t,witness(3),g.level);
   assert.match(await note(t),/Choose the second anchor/);
   await t.act('loomStep','[data-id="1"]');
   await tapMap(t,witness(3,1),g.level);
   const ready=await nativeMeasure(t,l,'ready');
   assert.match(await note(t),/Anchor 1:.*Anchor 2:/);assert(await t.button('loomApply').isEnabled());
   const firstCopy=await raw(t);
   await t.act('loomApply');
   const q=await watch(t,true);
   assert.deepEqual(q.towers[site].loomV1.points,[witness(3),witness(3,1)]);
   assert.equal(q.money,g.s.money-90);assert.equal(q.towers[site].grade,3);
   assert.equal((await raw(t)).state,firstCopy.state,'legacy bytes preserved after actual two-wire purchase');
   assert.equal((await t.p.locator('#board').boundingBox()).width,ready.board[2],'controller must not move actual board camera');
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
    await t.site(site+1);await t.button('loomMove').waitFor();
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
