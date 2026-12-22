// Public app, cached and offline. Exercise legal watches without reaching into
// the running game or changing its clock. Lost pixels and events are injected
// independently. Neither is a claim about the phone's underlying driver.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,phone,desktop,iphone} from './ui.mjs';
import {Game} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {levelFor,levels} from '../docs/levels.js';
import {clone,openWatch} from './scenario.mjs';
import {pinnedPrior} from './pinned-prior.mjs';
import {installEarnedActivities} from './earned-activities.mjs';

function iron(layout){
 const g=new Game(2,undefined,'classic',{layout,revision:layout===levels[2].layout?normalScore('classic'):1});g.s.runId='qa-iron';
 assert.ok(g.build(3,'dart')&&g.upgrade(3,0)&&g.upgrade(3,0)&&g.start());
 while(g.s.mode==='sail')g.step();
 assert.ok(g.start());while(g.s.tick<173)g.step();
 const snapshot=[g.s.life,g.s.money,g.s.enemies.length,g.wave.queue.length-g.s.next];
 if(layout===null||layout==='four-seas-tall-v1')assert.deepEqual(snapshot,layout?[6,69,4,11]:[6,71,3,11]);
 else {assert.equal(g.s.life,6);assert(g.s.enemies.length&&g.wave.queue.length>g.s.next)}
 assert.ok(Game.restore(g.s));return clone(g.s)
}

function surfaces(){
 const canvas=HTMLCanvasElement.prototype,context=CanvasRenderingContext2D.prototype;
 const get=canvas.getContext,draw=context.drawImage,isLost=context.isContextLost;
 const seen=new Set(),expired=new Set(),lost=new WeakSet(),images=[],sheets=[];
 let backing,dimensionWrites;
 // Track only the two actual board buffers. All deliberate context/pixel
 // fault injections outside the resize check remain unconstrained.
 for(const key of ['width','height']){
  const descriptor=Object.getOwnPropertyDescriptor(canvas,key);
  Object.defineProperty(canvas,key,{...descriptor,set(value){
   if(dimensionWrites&&(this.id==='board'||this===backing)){
    const before=descriptor.get.call(this);
    dimensionWrites.push({buffer:this.id==='board'?'board':'seabed',key,before,value})
   }
   return descriptor.set.call(this,value)
  }})
 }
 canvas.getContext=function(type,...args){
  const ctx=get.call(this,type,...args);
  if(type==='2d'&&ctx)seen.add(this);
  return ctx
 };
 context.isContextLost=function(){return lost.has(this.canvas)||!!isLost?.call(this)};
 context.drawImage=function(src,...args){
  if(this.canvas.id==='board'&&src instanceof HTMLCanvasElement&&
     src.width===this.canvas.width&&src.height===this.canvas.height)backing=src;
  if(lost.has(this.canvas)||expired.has(src.src))return;
  if(probe.fault==='board'&&this.canvas.id==='board'&&src.width===this.canvas.width)return;
  return draw.call(this,src,...args)
 };
 const decode=HTMLImageElement.prototype.decode;
 HTMLImageElement.prototype.decode=async function(){
  images.push(this.src);
  if(this.src.includes('/towers.webp'))sheets.push(this.src);
  await decode.call(this);
  if(!this.src.includes('/towers.webp'))return;
  if(probe.fault==='reject')throw Error('Unavailable atlas');
  if(probe.fault==='blank')expired.add(this.src);
  if(probe.fault==='slow')await new Promise(resolve=>{probe.release=resolve})
 };
 function hide(mode='both'){
  Object.defineProperty(document,'hidden',{configurable:true,value:true});
  window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
  document.dispatchEvent(new Event('visibilitychange'));
  document.dispatchEvent(new Event('freeze'));
  if(mode!=='layers')for(const url of images)expired.add(url);
  for(const c of seen)if(mode==='both'||mode==='layers'&&!c.isConnected)c.width=c.width;
  seen.clear()
 }
 function show(){
  document.dispatchEvent(new Event('resume'));
  delete document.hidden;
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
 }
 function score(){
  function count(c,solid){
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let n=0;
   for(let i=0;i<data.length;i+=4){
    if(solid?data[i+3]>64:data[i]+data[i+1]+data[i+2]>90)n++
   }
   return solid?n:Math.round(4000*n/data.length)/10
  }
  const icons={};
  for(const c of document.querySelectorAll('.kit canvas[data-sprite]'))icons[c.dataset.sprite]=count(c,true);
  return {lit:count(document.querySelector('#board')),icons,loads:sheets.length}
 }
 window.probe={hide,show,seen,lost,images,sheets,score,
  dimensions(){dimensionWrites=[];return !!backing},
  finishDimensions(){const result=dimensionWrites;dimensionWrites=null;return result}
 }
}
const score=p=>p.evaluate(()=>probe.score());
const ready=p=>p.locator('#seabed').waitFor({state:'hidden'});
const idle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
function intact(actual,before){
 assert.ok(actual.lit>65&&actual.lit>=before.lit-5,'dark terrain '+JSON.stringify(actual));
 assert.deepEqual(actual.icons,before.icons,'portraits changed');
 assert.ok(Object.values(actual.icons).every(n=>n>1000),'missing portraits')
}
async function away(t,id,mode,state=()=>t.state(id)){
 const {p}=t,before=await score(p);
 await p.evaluate(mode=>probe.hide(mode),mode);
 const saved=await state();
 assert.equal((await score(p)).loads,before.loads,'decoding while hidden');
 await p.evaluate(()=>probe.show());await ready(p);await idle(p);
 const actual=await score(p);
 assert.equal(actual.loads,before.loads+1,'one redraw per return');
 assert.deepEqual(await state(),saved);
 intact(actual,before);t.noErrors();return saved
}

// Rotation is a real Playwright viewport change; the idle event sequence
// intentionally supplies redundant resize notifications. None is a claim
// about the frequency of orientation events on a physical phone.
async function sameBackingSize(t){
 const {p}=t,before=p.viewportSize();
 const start=()=>p.evaluate(()=>probe.dimensions());
 const finish=()=>p.evaluate(()=>probe.finishDimensions());
 const pose=()=>p.evaluate(()=>{
  const c=document.querySelector('#board');
  return {size:[c.width,c.height],sites:[...document.querySelectorAll('#posts button')].map(b=>b.style.cssText)}
 });
 assert.ok(await start(),'missing real cached seabed');
 const original=await pose();
 await p.setViewportSize({height:before.width,width:before.height});await idle(p);
 const rotated=await pose(),written=await finish();
 assert.notDeepEqual(rotated.size,original.size);
 for(const buffer of ['board','seabed'])
  assert.ok(written.some(x=>x.buffer===buffer&&x.before!==x.value),buffer+' did not scale');
 assert.ok(written.every(x=>x.before!==x.value),'rotation reset an equal backing dimension');
 await p.setViewportSize(before);await idle(p);
 assert.deepEqual(await pose(),original,'rotation changed restored pad projection');
 const paints=await score(p),saved=await t.state(2);
 assert.ok(await start());
 for(let n=0;n<4;n++){
  await p.evaluate(()=>window.dispatchEvent(new Event('resize')));await idle(p)
 }
 assert.deepEqual(await finish(),[],'same-size resize cleared a board canvas');
 assert.deepEqual(await pose(),original,'resize displaced pad targets');
 assert.deepEqual(await t.state(2),saved,'resize advanced or rewrote the held wave');
 intact(await score(p),paints);
 console.log(t.label,'real portrait/landscape resize still scales both buffers; same-size notifications leave both intact')
}
async function ironReturn(t,layout){
 const {p}=t;
 await openWatch(t,iron(layout),{speed:2,autoNext:true,autoDelay:0,pauseEdit:true});
 await t.act('resume');
 if(await t.button('trayOpen').count())await t.act('trayOpen');
 const before=await score(p);
 // The current campaign carries Shoalkeeper into Iron Narrows. The real
 // pinned renderer still has exactly its original six portraits.
 const names=layout===levels[2].layout?
   ['bomb','dart','kelp','lens','loom','shoal','urchin']:['bomb','dart','kelp','lens','loom','urchin'];
 assert.deepEqual(Object.keys(before.icons).sort(),names,'actual Iron Narrows portraits for this edition');
 assert.ok(Object.values(before.icons).every(n=>n>1000),'all Iron Narrows roster portraits already paint');
 const saved=await away(t,2,'layers');
 await t.panel('pause').waitFor();await idle(p);
 assert.equal(await t.autoChoice().inputValue(),'instant');
 assert.deepEqual(await t.state(2),saved);
 await t.act('resume');await t.site(4);
 await away(t,2,'both');
 await t.act('resume');await t.button('cancel').waitFor();await t.act('cancel');
 intact(await score(p),before);
 await t.act('pause');
 await away(t,2,'images');
 await t.screenshot('restored');
 console.log(t.label,'Iron Narrows wave 2 · layers, detached picker, expired images',await score(p))
}
async function failures(t){
 const {p}=t,before=await score(p);
 await t.act('resume');
 await p.evaluate(()=>{
   const c=[...probe.seen].findLast(c=>!c.isConnected&&c.width===306&&c.height===300);
   if(!c)throw Error('Missing tower housing');
   c.width=c.width;c.dispatchEvent(new Event('contextlost',{cancelable:true}))
 });
 await t.panel('pause').waitFor();await p.waitForFunction(n=>probe.sheets.length>n,before.loads);
 await ready(p);intact(await score(p),before);
 await t.act('resume');
 await p.evaluate(()=>{
   const c=document.querySelector('#board');
   probe.lost.add(c);c.dispatchEvent(new Event('contextlost',{cancelable:true}))
 });
 await t.panel('failedArt').waitFor();
 const saved=await t.state(2);
 await idle(p);
 await p.evaluate(()=>{
   const c=document.querySelector('#board');
   probe.lost.delete(c);c.dispatchEvent(new Event('contextrestored'))
 });
 await t.panel('pause').waitFor();await ready(p);intact(await score(p),before);
 for(const fault of ['reject','blank','board']){
   await p.evaluate(fault=>{probe.fault=fault;probe.hide();probe.show()},fault);
   await t.panel('failedArt').waitFor();
   await idle(p);assert.deepEqual(await t.state(2),saved);
   assert.ok(await p.locator('#seabed').isVisible());
   await t.screenshot(fault);
   await p.evaluate(()=>{probe.fault=null});await t.act('retryArt');
   await t.panel('pause').waitFor();await ready(p);
   intact(await score(p),before);assert.deepEqual(await t.state(2),saved)
 }
 console.log(t.label,'detached and front loss, restore and retry · same saved tick',saved.tick)
}
async function overlap(t){
 const {p}=t,before=await score(p),saved=await t.state(2);
 await p.evaluate(()=>{probe.fault='slow';probe.hide();probe.show()});
 await p.waitForFunction(()=>!!probe.release);
 assert.ok(await p.locator('#seabed').isVisible());
 await p.evaluate(()=>{probe.fault=null;probe.hide();probe.show()});
 await ready(p);
 await p.evaluate(()=>probe.release());await idle(p);
 await t.panel('pause').waitFor();intact(await score(p),before);
 assert.equal((await score(p)).loads,before.loads+2);
 assert.deepEqual(await t.state(2),saved);
 await t.act('resume');await t.act('pause');t.noErrors();
 console.log(t.label,'out-of-order completion preserved newer artwork')
}
async function returnToExercises(t){
 const {p}=t;
 if(await t.button('home').count())await t.act('home');await t.ready();
 const snapshot=()=>p.evaluate(()=>Object.entries(localStorage).sort());
 const before=await snapshot();
 for(const [name,id,site] of [['practice',8,3],['rescue',19,8]]){
   await t.act('activities');await t.act(name);
   if(name==='practice')await t.act('drill','[data-key="armor"]');
   else await t.act('takeWatch');
   await ready(p);
   await t.issue(['build',site,'arc']);await t.act('start');
   await t.button('ring',':enabled').waitFor();
   await away(t,id,'both');
   await t.panel('pause').waitFor();
   await t.act('resume');await ready(p);
   await t.button('ring',':enabled').waitFor();
   assert.match(await t.button('site','[data-id="'+site+'"]').getAttribute('aria-label'),/Arc/);
   await t.act('pause');await t.act('home');await t.ready();
   assert.deepEqual(await snapshot(),before);
   console.log(t.label,name,'restored during battle without changing campaign storage')
 }
}
async function islands(t,list,current){
 const {p}=t;
 await t.unlock(17);await t.act('chart');
 for(const id of list){
   const l=levels[id],roster=current?levelFor(id,'classic',normalScore('classic')).open:l.open;
   await t.act('sea','[data-id="'+l.chapter+'"]');await t.act('island','[data-id="'+id+'"]');await t.act('sail');
   await ready(p);
   if(l.open.includes('ram'))await t.issue(['build',0,'ram']);
   // Cumulative Ferry ends with Ram, just built above. A second real
   // tap on the same active card would intentionally clear the choice.
   const selected=current?await p.locator('.kit button[data-do=pick][aria-pressed="true"]')
    .evaluateAll(buttons=>buttons.map(b=>b.dataset.type)):[];
   assert(selected.length<=1,'one prior focused tower at most');
   const last=current?roster.toReversed().find(key=>key!==selected[0]):roster.at(-1);
   assert.ok(last&&roster.includes(last),'a distinct legal near-end card');
   await t.act('pick','[data-type="'+last+'"]');
   assert.equal(await t.button('pick','[aria-pressed="true"]').getAttribute('data-type'),last,'the real choice exists before loss/restore');
   const x=()=>p.locator('.towerStrip').evaluate(node=>node.scrollLeft),offset=await x();
   // On a fresh visit each edition uses its own course and key.
   // Do not inherit the current worktree's layout names in the pinned app.
   const state=()=>p.evaluate(async id=>{
    const [{runKey},{levels}]=await Promise.all([import('./storage.js'),import('./levels.js')]);
    const layout=levels[id].layout??null,keeper=JSON.parse(localStorage.getItem('kelpchime.v3.keeper'));
    const key=runKey(id,'classic',false,keeper.scoreRevision??1,layout);
    const s=JSON.parse(localStorage.getItem(key))?.state;
    if(!s||s.id!==id||(s.layout??null)!==layout)throw Error('Missing the actual edition course at '+key);
    return s;
   },id);
   const saved=await away(t,id,'both',state);
   assert.equal(saved.mode,'plan');
   if(l.open.includes('ram')){
    assert.equal(saved.towers[0].type,'ram');
    if(!l.reefTrial)assert.ok(await p.evaluate(()=>probe.images.slice(-6).some(src=>src.includes('seawork-ram.webp'))))
   }
   assert.equal(await t.button('pick','[aria-pressed="true"]').getAttribute('data-type'),last);
   assert.equal(await x(),offset);assert.deepEqual(Object.keys((await score(p)).icons).sort(),[...roster].sort());
   console.log(t.label,l.ordinal,l.name,(await score(p)).lit+'% lit',roster.length,'portraits');
   await t.act('pause');await t.act('chart')
 }
}
const {server,url}=await serve(0,process.env.KELP_DOCS);
async function run(name,layout=null,origin=url,whole=true){
 const profile={compact,phone,desktop,webkit:iphone,maps:phone}[name];
 assert.ok(profile);
 const b=await launch(name==='webkit'?'webkit':'chromium'),c=await contextFor(b,profile);
 let t;
 try{
   t=await watchPage(c,origin,'recovery-'+name+(layout?'-current':'-pinned-original'),{before:p=>p.addInitScript(surfaces)});
   await t.offlineReady();await c.setOffline(true);
   if(name==='maps')await islands(t,levels.map(l=>l.id),true);
   else{
    await ironReturn(t,layout);await sameBackingSize(t);await failures(t);await overlap(t);
    if(whole){
     await islands(t,[0,4,8,17],!!layout);
     if(name==='compact'){
      // Side-mode recovery starts in a separate eligible profile. The
      // campaign navigation above intentionally opens the unearned finale.
      const side=await contextFor(b,profile);
      try {
       await installEarnedActivities(side);
       const hands=await watchPage(side,origin,t.label+'-earned-activities',{before:p=>p.addInitScript(surfaces)});
       await hands.offlineReady();await side.setOffline(true);
       await returnToExercises(hands);
      } finally {await side.close()}
     }
    }
   }
   t.noErrors()
 }catch(e){if(t)await t.screenshot('failed',true);throw e}
 finally{await b.close()}
}
let historical;
const args=process.argv.slice(2),currentOnly=args.includes('--current-only'),names=args.filter(x=>x!=='--current-only');
try{
 for(const name of names.length?names:['compact','webkit','maps']){
  if(name==='maps'){await run(name,levels[2].layout);continue}
  // Preserve the exact old recovery fixture on the real prior renderer.
  // Also exercise current geometry in both engines, including real rotation.
  if(!currentOnly){historical??=await pinnedPrior();await run(name,null,historical.url)}
  await run(name,levels[2].layout,url);
 }
}finally{server.close();await historical?.close()}
