import assert from 'node:assert/strict';
import {options,watchPage} from './ui.mjs';
import {currentCheckpoint,openWatch} from './scenario.mjs';
import {gear} from '../docs/catalog.js';
import {preview} from '../docs/board.js';
const wait=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const board=p=>p.evaluate(()=>{
 const c=document.querySelector('#board'),r=c.getBoundingClientRect(),m=c.getContext('2d').getTransform();
 return {ratio:Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(2600000/(c.clientWidth*c.clientHeight))),rect:[r.x,r.y,r.width,r.height],matrix:[m.a,m.b,m.c,m.d,m.e,m.f],pads:[...document.querySelectorAll('#posts .post')].map(e=>{const x=e.getBoundingClientRect();return [x.x,x.y,x.width,x.height]})}
});
// A selected portrait purchase card may translate the existing picture upward;
// all projected sites must follow exactly the same shift, and no scale/X change.
async function purchaseFrame(t,base,site,portrait){
 await wait(t.p);const frame=await board(t.p);
 if(!portrait){assert.deepEqual(frame,base);return}
 assert.deepEqual(frame.rect,base.rect);assert.equal(frame.ratio,base.ratio);
 assert.deepEqual(frame.matrix.slice(0,5),base.matrix.slice(0,5),'placement never changes map scale or X');
 const dy=(frame.matrix[5]-base.matrix[5])/frame.ratio;assert(dy<=0,'placement never moves map downward');
 assert.equal(frame.pads.length,base.pads.length);
 for(const [i,r] of frame.pads.entries()){const b=base.pads[i];assert.deepEqual([r[0],r[2],r[3]],[b[0],b[2],b[3]],'pad size/X preserved');assert(Math.abs(r[1]-b[1]-dy)<=.15,'all pad Y positions follow camera shift')}
 assert(await t.p.locator('#posts .post[data-id="'+(site-1)+'"]').evaluate(e=>{const r=e.getBoundingClientRect();return e===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.post')}),'selected pad center remains reachable');
}
const selected=t=>t.p.locator('#posts .post[aria-pressed=true]');
const active=t=>t.p.locator('.pick[aria-pressed=true]');
const pick=(t,type)=>t.act('pick','[data-type="'+type+'"]');
const blank=async t=>{
 const p=t.p,point=await p.locator('#board').evaluate(c=>{const r=c.getBoundingClientRect();for(const y of [.15,.22,.32,.42])for(const x of [.04,.12,.28,.69,.92]){const a=Math.round(r.x+x*r.width),b=Math.round(r.y+y*r.height);if(document.elementFromPoint(a,b)===c)return [a,b]}return null});
 assert(point,'actual uncovered map tap-away');if(t.touch)await p.touchscreen.tap(...point);else await p.mouse.click(...point);
 await wait(p);assert.equal(await t.button('trayOpen').count(),1);assert.equal(await selected(t).count(),0);
};
async function fullText(t,type,portrait){
 const e=t.p.locator('#towerTray .towerDescription');await e.waitFor();
 assert.equal(await e.textContent(),gear[type].info);
 const title=t.p.locator('#towerTray .previewCopy b');assert.equal(await title.textContent(),gear[type].name);
 const titleFit=await title.evaluate(e=>{const r=e.getBoundingClientRect(),q=document.createRange();q.selectNodeContents(e);const cue=e.closest('.trayDetail')?.querySelector('.siteCue')?.getBoundingClientRect();return [...q.getClientRects()].every(a=>a.left>=r.left-.6&&a.right<=r.right+.6&&(!cue||cue.width===0||Math.min(a.right,cue.right)-Math.max(a.left,cue.left)<=1||Math.min(a.bottom,cue.bottom)-Math.max(a.top,cue.top)<=1))});
 assert(titleFit,'full name cannot overlap its site instruction: '+type);

 const check=await e.evaluate(e=>{const r=e.getBoundingClientRect(),rng=document.createRange();rng.selectNodeContents(e);const lines=[...rng.getClientRects()].filter(x=>x.width&&x.height),tray=e.closest('#towerTray'),d=tray.getBoundingClientRect(),h=document.querySelector('#hud').getBoundingClientRect();return {height:e.clientHeight,scroll:e.scrollHeight,lines:lines.length,painted:lines.every(a=>a.left>=Math.max(0,r.left,d.left)-.6&&a.right<=Math.min(innerWidth,r.right,d.right)+.6&&a.top>=Math.max(0,d.top, h.bottom)-.6&&a.bottom<=Math.min(innerHeight,d.bottom)+.6),trayScroll:tray.scrollHeight-tray.clientHeight}});
 if(!portrait&&!check.painted){await e.scrollIntoViewIfNeeded();return await fullText(t,type,true)}
 assert(check.painted&&check.lines&&check.scroll<=check.height+1,JSON.stringify({type,check}));
 if(portrait)assert(check.trayScroll<=1,'normal portrait must not scroll vertically: '+JSON.stringify({type,check}));
 return check;
}
export async function verifyRosterPreview(browser,url){
 const wide=[1366,768],profiles=[[320,568],[390,757],[412,915],[568,320],[740,360],wide,[1920,1080]],notes=[];
 for(const [width,height] of profiles){
 const c=await browser.newContext(options({width,height}));try{
 const t=await watchPage(c,url,'roster-preview-'+width+'x'+height),p=t.p,g=currentCheckpoint(17,12).game;
 await openWatch(t,g.s,{pauseEdit:false,reduced:true});
 if(await t.button('trayClose').count())await t.act('trayClose');
 const map=await board(p),money=await t.money(),site=g.s.towers.findIndex(x=>!x)+1;assert(site);
 const all=width<height?Object.keys(gear):['ram','keel','well'];
 for(const type of all){
  await t.site(site);assert.equal(await selected(t).getAttribute('data-id'),String(site-1));
  assert.equal(await active(t).count(),0,'empty pad must show roster with no stale selection');
  assert.equal(await t.button('build').count(),0);
  if(width<height){
   const image=await t.p.locator('.towerStrip .pick .sprite').first().boundingBox();
   assert(image.width>=42&&image.height>=42,'larger portrait card art');
  }
  await pick(t,type);
  assert.equal(await selected(t).getAttribute('data-id'),String(site-1));
  const check=await fullText(t,type,width<height);
  assert.equal(await t.money(),money);await purchaseFrame(t,map,site,width<height);
  assert.equal(await t.button('changeTower').count(),1);
  const close=await t.button('cancel').boundingBox();assert(close.width>=43.9&&close.height>=43.9);
  if(type==='keel'&&width===568&&height===320){
   const notice=t.p.locator('#placeCoverage');await notice.waitFor({state:'visible'});
   assert.match(await notice.textContent(),/outlet.*[A-C]/i);
   const info=await notice.boundingBox(),buy=await t.button('build').boundingBox();
   assert(info.y>=0&&info.y+info.height<=height+.5,'ordinary planned coverage stays visible');
   assert([close,buy].every(r=>r.width>=43.9&&r.height>=43.9&&r.y>=0&&r.y+r.height<=height+.5),'planned Keel actions stay pinned and readable');
   assert.equal(check.scroll,check.height,'ordinary planned Keel copy must not require inner scrolling');
  }
  await t.act('cancel');await wait(p);assert.equal(await selected(t).count(),0);assert.equal(await t.button('trayOpen').count(),1);
  assert.deepEqual(await board(p),map);notes.push({width,height,type,check})
 }
 // The separate tower-first browsing preview also exposes the same full
 // guide text for every portrait tower, not just the longest specimen.
 await t.act('trayOpen');
 for(const type of width<height?Object.keys(gear):['keel']){
   await pick(t,type);const check=await fullText(t,type,width<height);
   assert.equal(await selected(t).count(),0);assert.equal(await t.money(),money);
   notes.push({width,height,type,check,towerFirst:true});
 }
 if(width>height&&height<=450){
  await t.act('changeTower');assert.deepEqual(await active(t).evaluateAll(xs=>xs.map(x=>x.dataset.type)),['keel']);
  await t.act('trayClose');await t.site(site);assert.equal(await selected(t).getAttribute('data-id'),String(site-1));
  await fullText(t,'keel',false);
 }
 await blank(t);assert.equal(await t.money(),money);assert.deepEqual(await board(p),map);
 t.noErrors();console.log(width,height,all.length,'all selected-purchase descriptions full / no pad default / cost and camera scale unchanged, exact close restore')
 }finally{await c.close()}
 }
 const c=await browser.newContext(options({width:390,height:757}));try{
 const t=await watchPage(c,url,'roster-first-choice'),p=t.p,g=currentCheckpoint(3,5).game;
 if(g.s.towers[5])assert(g.sell(5));await openWatch(t,g.s,{pauseEdit:false,reduced:true});
 const baseline=await board(p),money=await t.money();await t.site(6);assert.equal(await active(t).count(),0);await pick(t,'ram');
 await fullText(t,'ram',true);await t.act('changeTower');assert.equal(await selected(t).getAttribute('data-id'),'5');await pick(t,'ram');
 await t.act('build');assert.equal(await t.money(),money-gear.ram.cost);
 const g2=(await t.state(3,'classic',false,g.s.scoreRevision));assert.equal(g2.towers[5].type,'ram');
 const next=g2.towers.findIndex(x=>!x)+1;
 await t.site(next);assert.equal(await active(t).count(),0,'previous purchase must not leak to the next pad');
 assert.equal(await t.button('changeTower').count(),0);
 await pick(t,'bomb');await blank(t);assert.equal(await t.money(),money-gear.ram.cost);
 await t.site(next);assert.equal(await active(t).count(),0,'canceled preview is not a pending tower');
 await t.act('trayClose');assert.equal(await selected(t).count(),0);
 await t.act('trayOpen');await pick(t,'dart');await t.act('trayClose');await t.site(next);
 assert.equal(await t.button('changeTower').count(),1);assert.match(await t.button('build').innerText(),/Build Harpoon/);
 await t.act('build');assert.equal(await t.money(),money-gear.ram.cost-gear.dart.cost);
 assert.deepEqual(await board(p),baseline);t.noErrors();console.log('Actual pad-first, no stale last purchase or canceled preview, deliberate tower-first through Hide, and exact two paid builds')
 }finally{await c.close()}
 return notes;
}
