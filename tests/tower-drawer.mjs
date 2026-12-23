// The real game entry point, real pointer interactions and deterministic
// checkpoints. Only disposable profiles are filled; clocks are never stubbed.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {accessibility,hit} from './controls.mjs';
import {currentCheckpoint,clone,loadWatch} from './scenario.mjs';
import {gear} from '../docs/catalog.js';
import {normalScore} from '../docs/scores.js';
import {levels} from '../docs/levels.js';
import {runKey} from '../docs/storage.js';

const views={compact:[320,568],phone:[390,844],landscape:[740,360],desktop:[1280,720]};
const {server,url}=await serve(0,process.env.KELP_TRAY_DOCS);
const engine=await launch(process.env.KELP_TOWER_DRAWER_ENGINE);
const island=3;
const realSlot=runKey(island,'classic',false,normalScore('classic'),levels[island].layout);
const delay=(p,n=2)=>p.evaluate(n=>new Promise(r=>{function f(){if(--n)requestAnimationFrame(f);else r()}requestAnimationFrame(f)}),n);
const current=t=>t.p.evaluate(()=>{
 const s=window.trayProbe.game.s;
 return {wave:s.wave,tick:s.tick,mode:s.mode,cash:s.money,towers:s.towers.map(x=>x&&[x.type,x.grade])}
});
const raw=t=>t.p.evaluate(k=>localStorage.getItem(k),realSlot);
const scroll=t=>t.p.locator('.towerStrip').evaluate(e=>e.scrollLeft);
async function hook(t){
 await t.p.evaluate(async()=>{
  const {Board}=await import('./board.js');
  const before=Board.prototype.bind;
  Board.prototype.bind=function(g){window.trayProbe={game:g};return Reflect.apply(before,this,[g])};
 })
}
async function geometry(p){
 return p.evaluate(()=>{
  const bounds=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
  const pads=[...document.querySelectorAll('#posts .post')];
  const under=e=>{
    const r=e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  };
  const interactive=[...document.querySelectorAll('#commands button,#commands select')].filter(e=>e.getClientRects().length&&!e.closest('.towerStrip'));
  return {board:bounds(document.getElementById('board')),pads:pads.map(bounds),hits:pads.every(under),
   overlaySafe:pads.every(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.contains(hit)||!!hit?.closest('#towerTray:not([hidden])')}) ,
   controls:interactive.every(e=>{const [x,y,w,h]=bounds(e);return x>=-.51&&y>=-.51&&x+w<=innerWidth+.51&&y+h<=innerHeight+.51&&h>=43.9})}
 })
}
async function naturalSwipe(t){
 const p=t.p,s=await p.context().newCDPSession(p),r=await p.locator('.towerStrip').boundingBox();
 const y=r.y+r.height*.67,x=r.x+r.width*.86;
 const evt=(type,left)=>s.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:left,y,id:1,force:1,radiusX:1,radiusY:1}]});
 const before=await scroll(t);
 await evt('touchStart',x);
 try{for(let i=1;i<=8;i++){await evt('touchMove',x-i*r.width*.088);await p.waitForTimeout(18)}}
 finally{await evt('touchEnd');await s.detach()}
 await p.waitForFunction(x=>document.querySelector('.towerStrip').scrollLeft>x+10,before);
}
async function trayOpen(t){
 if(await t.button('trayOpen').count())await t.act('trayOpen');
 await t.button('trayClose').waitFor()
}
async function trayClose(t){
 if(await t.button('trayClose').count())await t.act('trayClose');
 await t.button('trayOpen').waitFor()
}
async function testView(name,[width,height]){
 const ctx=await contextFor(engine,{width,height},name!=='desktop');
 let t;
 try{
  t=await watchPage(ctx,url,'floating-tray-'+name);const p=t.p;
  await t.unlock(island);await hook(t);
  if(name==='compact')await p.evaluate(()=>{
    for(const [key,v] of Object.entries({'--t':'10px','--b':'16px','--l':'5px','--r':'7px'}))document.documentElement.style.setProperty(key,v);
    document.body.classList.add('contrast','reduced');
  });
  await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
  if(name!=='desktop')assert.equal(await t.button('trayClose').count(),0,'mobile defaults collapsed');
  await trayClose(t);await delay(p);
  const a=await geometry(p),opening=await raw(t),initial=await current(t);
  assert(a.controls&&a.hits,'collapsed controls and world touch targets');
  await trayOpen(t);await delay(p);
  const b=await geometry(p);
  assert(b.controls&&b.overlaySafe,'expanded controls and only deliberate ordinary roster overlay');await trayClose(t);await delay(p);assert((await geometry(p)).hits);await trayOpen(t);
  assert.deepEqual([a.board,a.pads],[b.board,b.pads],'disclosure never shifts world rectangles');
  assert.equal(await raw(t),opening);
  await t.act('pick','[data-type="dart"]');
  assert.equal(await t.button('build').count(),0);
  assert.equal(await p.locator('#posts [data-preview="legal"]').count(),initial.towers.length);
  assert.deepEqual(await current(t),initial);
  if(t.touch){if(await t.button('changeTower').count())await t.act('changeTower');await naturalSwipe(t);}
  else{
    await t.button('pick','[data-type="dart"]').focus();
    await p.keyboard.press('End');await delay(p);
    assert.equal(await p.evaluate(()=>document.activeElement.className.includes('pick')),true);
    assert.ok(await scroll(t)>5);
  }
  // Playwright's touch end can hand over a native fling: read only when settled.
  await p.waitForTimeout(330);const offset=await scroll(t);assert.ok(offset>5);
  await trayClose(t);await trayOpen(t);
  assert.ok(Math.abs((await scroll(t))-offset)<=4,'same run remembers its horizontal place');
  await p.locator('.pick[data-type=dart][aria-pressed=true]').waitFor();
  assert.equal(await raw(t),opening,'roster-only actions cannot alter durable combat');
  if(['compact','landscape'].includes(name))await accessibility(t,'floating tower drawer');
  await hit(t,island,8);await t.button('build').waitFor();
  assert.equal(await raw(t),opening,'even an empty pad is only a placement preview');
  const buying=await geometry(p);assert(buying.controls&&buying.overlaySafe,'edge placement controls fully fit');
  await t.act('build');assert.equal((await current(t)).cash,initial.cash-gear.dart.cost);
  assert.deepEqual((await current(t)).towers.at(-1),['dart',0]);assert.equal((await current(t)).mode,'plan');
  await t.act('start');await p.waitForFunction(()=>window.trayProbe.game.s.tick>=8);
  let tick=(await current(t)).tick;
  await trayClose(t);await trayOpen(t);
  await t.act('pick','[data-type="bomb"]');
  await p.waitForFunction(prior=>window.trayProbe.game.s.tick>=prior+5,tick);
  const cruising=await current(t);assert.equal(cruising.mode,'sail');assert.equal(cruising.wave,0);
  assert.equal(cruising.towers.filter(Boolean).length,1);
  assert.doesNotMatch(await p.locator('#hud .kicker').innerText(),/hold/i);
  await t.site(8);assert.match(await p.locator('#hud .kicker').innerText(),/hold/i);
  tick=(await current(t)).tick;await p.waitForTimeout(370);assert.equal((await current(t)).tick,tick);
  await t.act('upgrade');assert.deepEqual((await current(t)).towers.at(-1),['dart',1]);
  assert.equal((await current(t)).tick,tick);
  await t.act('sell');await t.button('confirmSell').waitFor();
  assert.equal((await current(t)).towers.filter(Boolean).length,1);
  await t.act('unsell');await t.act('cancel');
  await p.waitForFunction(prior=>window.trayProbe.game.s.tick>prior,tick);
  await t.act('pause');await t.panel('pause').waitFor();const paused=await raw(t);
  await ctx.setOffline(true);await p.reload();await t.ready();await t.offlineReady();await hook(t);
  await t.act('go');await t.panel('pause').waitFor();
  assert.equal(await raw(t),paused);
  await t.act('resume');await trayOpen(t);
  assert.equal(await p.locator('.pick[aria-pressed=true]').count(),0,'no stale pending tower restored after offline reload');
  t.noErrors();console.log(name,'real controls, scrolling, stable pads, legal preview, buy/upgrade guard, continuous sailing, and exact offline pause passed');
 }catch(e){await t?.screenshot('failed-tray',true);throw e}
 finally{await ctx.close()}
}
async function countdown(){
 const c=await contextFor(engine,{width:390,height:844});
 try{
  const t=await watchPage(c,url,'floating-tray-countdown'),p=t.p;
  const {game}=currentCheckpoint(island,1);
  assert(game.start());let before;
  while(game.s.mode==='sail'){before=clone(game.s);game.step()}
  assert.equal(game.s.mode,'plan');
  await loadWatch(t,before,{autoNext:true,autoDelay:3,pauseEdit:true});await hook(t);
  await t.act('go');await t.panel('pause').waitFor();await t.act('resume');
  await t.button('stopAuto').waitFor();
  await t.act('trayOpen');await t.act('trayClose');await t.act('trayOpen');
  await t.act('pick','[data-type="bomb"]');
  await p.waitForFunction(()=>window.trayProbe.game.s.wave===1&&window.trayProbe.game.s.mode==='sail',null,{timeout:6000});
  assert.equal(await t.button('trayClose').count(),1);
  assert.equal((await current(t)).towers.filter(Boolean).length,before.towers.filter(Boolean).length);
  t.noErrors();console.log('A real three-second autoplay claim launched the next wave while the tray was browsed, without replacing a tower.')
 }finally{await c.close()}
}
async function unclipped(label,type){
 await label.waitFor({state:'visible'});
 const painted=await label.evaluate(e=>{
  const range=document.createRange();range.selectNodeContents(e);
  const lines=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
  const host=(e.closest('.pick,.previewCopy')??e.parentElement).getBoundingClientRect();
  const viewport=e.closest('.towerStrip')?.getBoundingClientRect();
  return lines.length>0&&lines.every(r=>r.left>=Math.max(0,host.left,viewport?.left??0)-.5&&
   r.right<=Math.min(innerWidth,host.right,viewport?.right??innerWidth)+.5&&
   r.top>=Math.max(0,host.top,viewport?.top??0)-.5&&
   r.bottom<=Math.min(innerHeight,host.bottom,viewport?.bottom??innerHeight)+.5)&&
   getComputedStyle(e).textOverflow!=='ellipsis';
 });
 assert.ok(painted,'Each line is visible without ellipsis: '+type)
}
async function fullNames(name){
 const [width,height]=name==='short'?[568,320]:name==='middle'?[667,375]:views[name],c=await contextFor(engine,{width,height},name!=='desktop');
 try{
  const t=await watchPage(c,url,'floating-tray-all-names-'+name),p=t.p;
  const {state}=currentCheckpoint(17,12);
  await loadWatch(t,state,{contrast:true,reduced:true});await hook(t);await t.act('go');
  await p.locator('#seabed').waitFor({state:'hidden'});await trayOpen(t);
  const typeNames=await p.locator('.towerStrip .pick').evaluateAll(xs=>xs.map(x=>[x.dataset.type,x.querySelector('b').textContent]));
  assert.equal(typeNames.length,16);
  assert.deepEqual(typeNames.map(([x])=>gear[x].name),typeNames.map(([,y])=>y));
  const site=state.towers.findIndex(tower=>!tower)+1;assert(site);
  const active=name==='short'||name==='middle'||name==='landscape';
  // Native portrait intentionally reveals the placement details for a
  // tapped pad, keeping the deep Bell visible while only browsing.
  const placement=name==='compact'||name==='phone'||active;
  if(active){
   await t.act('start');await t.button('ring').waitFor();
  }
  let paintedActions=0;
  for(const [key,n] of typeNames){
   const card=t.button('pick','[data-type="'+key+'"]');
   if(!await card.count()){if(await t.button('changeTower').count())await t.act('changeTower');else await trayOpen(t)}
   for(let i=0;i<16;i++){
    const dir=await card.evaluate(e=>{const a=e.getBoundingClientRect(),r=e.closest('.towerStrip').getBoundingClientRect();return a.left<r.left-.51?-1:a.right>r.right+.51?1:0});
    if(!dir)break;await t.act('browse','[data-id="'+dir+'"]')
   }
   const shown=t.button('pick','[data-type="'+key+'"]');
   await unclipped(shown.locator('b'),name+' card '+n);
   await t.act('pick','[data-type="'+key+'"]');
   if(placement){
    // With the short side dock, verify actual valid placement where possible.
    const actualSite=!active?site:await p.evaluate(async type=>{
     const {preview}=await import('./board.js'),g=window.trayProbe.game;
     return 1+g.s.towers.findIndex((tower,i)=>!tower&&preview(g,{index:i,type})?.legal);
    },key)||site;
    await hit(t,17,actualSite);
   }
   const detail=p.locator('#buildCard .trayDetail b');
   assert.equal(await detail.textContent(),n);
   await unclipped(detail,name+' detail '+n);
   if(active){
    const build=t.button('build'),cancel=t.button('cancel'),exit=await cancel.boundingBox();
    assert(exit.width>=43.9&&exit.height>=43.9,name+' '+n+': Cancel remains touch-sized '+JSON.stringify(exit));
    const g=await geometry(p);assert(g.controls&&g.overlaySafe,name+' active placement remains within the side dock');
    const description=p.locator('#buildCard .towerDescription');
    assert.equal(await description.textContent(),gear[key].info);
    await unclipped(description,name+' complete description '+n);
    const actions=p.locator('#buildCard .placeAction');
    assert(await cancel.evaluate(e=>{const r=e.getBoundingClientRect(),d=e.closest('#commands').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom+.5&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),name+' actual Cancel remains inside and hittable');
    if(key==='keel'){
     const reason=actions.locator('.placement');assert.match(await reason.innerText(),/Build Keel between waves/);
     await unclipped(reason,name+' Keel wave restriction');
     assert(await reason.evaluate(e=>{const r=e.getBoundingClientRect(),d=e.closest('#commands').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom+.5}),name+' whole blocked reason inside dock');
     if(name==='short'){
      // Layout-only stress: future longer/localized descriptions must keep real
      // controls reachable without changing current tower copy or game state.
      const original=await description.textContent();
      const expanded=original+' '+('Additional description text that must remain readable. '.repeat(10)).trim();
      await description.evaluate((e,text)=>e.textContent=text,expanded);
      assert(await description.evaluate(e=>e.scrollHeight>e.clientHeight+30),'long copy has an actual scrollable body');
      const pinned=await cancel.boundingBox(), change=await t.button('changeTower').boundingBox();
      assert([pinned,change].every(r=>r.width>=43.9&&r.height>=43.9&&r.y>=0&&r.y+r.height<=height+.5));
      const long=await geometry(p);assert(long.controls&&long.overlaySafe,'long text cannot displace real controls or pads');
      assert.deepEqual([long.board,long.pads],[g.board,g.pads],'long copy cannot move the map or pads');
      for(const button of [cancel,t.button('changeTower')])assert(await button.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
      const dockScroll=await p.locator('#commands').evaluate(e=>e.scrollTop);
      const r=await description.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
      await p.mouse.wheel(0,2000);
      await p.waitForFunction(()=>{const e=document.querySelector('#buildCard .towerDescription');return e.scrollTop>0&&e.scrollTop+e.clientHeight>=e.scrollHeight-2});
      assert.deepEqual(await cancel.boundingBox(),pinned,'scrolling only the description must not move Cancel');
      assert.deepEqual(await t.button('changeTower').boundingBox(),change,'scrolling only the description must not move Towers');
      assert.equal(await p.locator('#commands').evaluate(e=>e.scrollTop),dockScroll,'outer dock must not scroll with description');
      const scrolled=await geometry(p);assert.deepEqual([scrolled.board,scrolled.pads],[g.board,g.pads]);assert(scrolled.overlaySafe&&scrolled.controls);
      await description.evaluate((e,text)=>{e.textContent=text;e.scrollTop=0},original);
      await unclipped(description,name+' ordinary full text after stress');
     }
    }
    if(await build.count()){
     const c=await build.boundingBox();assert(c.width>=44&&c.height>=44&&c.x>=exit.x+exit.width);
     await unclipped(build.locator('[data-build]'),name+' Build '+n);
     await unclipped(build.locator('.coins'),name+' cost '+n);
     paintedActions++;
    }
   }
   if(placement)await t.act('cancel');
  }
  if(active)assert(paintedActions>=6,'Exercise actual enabled or costed placement, not just labels');
  if(name==='phone')await accessibility(t,'16 canonical drawer names at high contrast and reduced motion');
  await t.screenshot('full-name',true);
  t.noErrors();console.log(name+': 16/16 complete visible Field Guide card names and selection details, including Leviathan Keel.')
 }finally{await c.close()}
}
async function bossTell(){
 const c=await contextFor(engine,{width:390,height:844});
 try{
  const t=await watchPage(c,url,'floating-tray-boss-tell'),p=t.p;
  const {state}=currentCheckpoint(17,40,'surge');
  await loadWatch(t,state,{speed:1});await hook(t);await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});await trayOpen(t);
  const board=await p.locator('#board').boundingBox();
  async function bossReadout(expected,timeout){
   const result=await p.waitForFunction(cue=>{
    const hud=document.querySelector('#hud'),name=hud.querySelector('.bossReadout b'),tip=hud.querySelector('.bossTell');
    const enemy=window.trayProbe.game.s.enemies.find(s=>s.kind==='unmooredB');
    if(!enemy||!hud.classList.contains('bossPeek')||tip.textContent!==cue)return false;
    const limits=hud.getBoundingClientRect(),wallet=hud.querySelector('.assets').getBoundingClientRect();
    const painted=e=>{
     const style=getComputedStyle(e),r=e.getBoundingClientRect(),range=document.createRange();
     range.selectNodeContents(e);const text=range.getBoundingClientRect();
     return style.visibility==='visible'&&Number(style.opacity)>.9&&r.width>0&&r.height>0&&
       text.width>0&&text.left>=r.left-1&&text.right<=r.right+1&&text.top>=limits.top&&text.bottom<=limits.bottom&&
       (Math.min(text.right,wallet.right)-Math.max(text.left,wallet.left)<=1||
        Math.min(text.bottom,wallet.bottom)-Math.max(text.top,wallet.top)<=1);
    };
    const label='The Unmoored '+Math.ceil(enemy.hp*100/enemy.max)+'%';
    if(name.textContent!==label||!painted(name)||!painted(tip))return false;
    return {hp:enemy.hp,max:enemy.max,label,signal:tip.textContent};
   },expected,{timeout});
   try{return await result.jsonValue()}finally{await result.dispose()}
  }
  // The initial warning lasts only 1.6 seconds. Begin observing before the
  // actual tap; require real geometry, full name, live HP and a visible cue.
  const [entry]=await Promise.all([bossReadout('Boss approaching',8000),t.act('start')]);
  assert.equal(await t.button('trayClose').count(),1);
  const phase=await bossReadout('Undertow incoming',27000);
  assert.equal(phase.max,entry.max);assert(phase.hp<entry.hp,'Real health must fall between arrival and Undertow');
  assert.equal(await t.button('trayClose').count(),1);
  assert.deepEqual(await p.locator('#board').boundingBox(),board);
  await t.screenshot('open-real-undertow',true);
  await p.waitForFunction(()=>{
   const hud=document.querySelector('#hud'),kicker=hud.querySelector('.kicker'),s=window.trayProbe.game.s;
   return s.mode==='sail'&&!s.enemies.some(e=>e.kind==='unmooredB')&&
     hud.querySelector('.bossReadout').hidden&&getComputedStyle(kicker).opacity==='1'&&/Wave 40\/40/.test(kicker.textContent);
  },null,{timeout:27000});
  assert.equal(await t.button('trayClose').count(),1);
  t.noErrors();console.log('Real open-drawer Unmoored arrival and Undertow:',entry.label,'→',phase.label,'then ordinary Wave 40/40 returned.')
 }finally{await c.close()}
}
try{
 const names=process.argv.length>2?process.argv.slice(2):[...Object.keys(views),'countdown','names','boss'];
 for(const n of names)if(views[n])await testView(n,views[n]);else if(n==='countdown')await countdown();else if(n==='names')for(const v of ['compact','phone','short','middle','landscape','desktop'])await fullNames(v);else if(n==='short-names')for(const v of ['short','middle','landscape'])await fullNames(v);else if(n==='phone-names')await fullNames('phone');else if(n==='boss')await bossTell();else throw Error('Unknown tray profile '+n)
}finally{await engine.close();server.close()}
