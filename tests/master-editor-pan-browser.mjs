import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {levels} from '../docs/levels.js';
import {journey} from '../docs/navigation.js';
import {KEY} from '../docs/storage.js';
import {launch,options,watchPage} from './ui.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';

// The narrow detail sheet used to cover the selected map marker. Use real
// player taps on the deepest authored stand of every island, on both sides
// of the compact layouts. No setup is saved by this visual/editor exercise.
const engine=process.argv[2];
assert(['chromium','webkit'].includes(engine));
assert.equal(new Set(journey).size,24);
const seal=await releaseOf('docs');
const seed={schema:3,selected:'classic',prefs:{muted:true,reduced:true,still:true},
 charts:Object.fromEntries(['classic','surge','tempest'].map(mode=>[mode,{coastScore:{stars:Array(24).fill(3),last:0}}]))};
const control=[0,8,19,22];
const profiles=[[320,568,journey],[390,680,journey],[390,681,control],[390,844,control],[568,320,control]];
const {server,url}=await serve();
const browser=await launch(engine);
const frames=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
function observeControls(){
 const events=[];
 const state=()=>{
  const s=document.querySelector('#sheet'),selected=s.querySelector('.masterSiteInfo')?.dataset.open;
  const f=document.activeElement;
  return {open:s.open,panel:s.dataset.panel,selected,focus:f?.dataset.do||f?.id||f?.tagName,
   focusSite:f?.dataset.id,touchPoints:navigator.maxTouchPoints,activation:navigator.userActivation?.isActive};
 };
 for(const type of ['pointerdown','pointerup','touchstart','touchend','click','keydown','cancel','close'])document.addEventListener(type,e=>{
  if(type==='keydown'&&e.key!=='Escape')return;
  const control=e.target instanceof Element?e.target.closest('button[data-do]'):null;
  const row={type,key:e.key,pointer:e.pointerType,trusted:e.isTrusted,cancelable:e.cancelable,
   control:control?.dataset.do,id:control?.dataset.id,before:state()};
  events.push(row);
  queueMicrotask(()=>{row.prevented=e.defaultPrevented;row.after=state()});
  if(type==='keydown')setTimeout(()=>{row.finalPrevented=e.defaultPrevented},0);
 },true);
 window.masterPanControlProof={events,state};
}
function read(e,i){
 const b=n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
 const plate=e.querySelector('.masterPlate'),pool=b(e.querySelector('.masterPool'));
 const pad=e.querySelector('.masterPad[data-id="'+i+'"]'),panel=b(e.querySelector('.masterSiteInfo'));
 const meta=e.querySelector(':scope > .masterMeta');
 const label=n=>{const range=document.createRange();range.selectNodeContents(n);
  return {text:n.textContent,box:b(n),lines:[...range.getClientRects()].map(q=>[q.left,q.top,q.right,q.bottom])}
 };
 const [l,t,r,h]=b(pad),x=(l+r)/2,y=(t+h)/2,transform=getComputedStyle(plate).transform;
 const visible=([a,b,c,d])=>c>a&&d>b&&a>=pool[0]-.6&&b>=pool[1]-.6&&c<=pool[2]+.6&&d<=pool[3]+.6&&
   !(a<panel[2]-.6&&c>panel[0]+.6&&b<panel[3]-.6&&d>panel[1]+.6);
 return {pad:[l,t,r,h],board:b(plate),x,y,hit:pad.contains(document.elementFromPoint(x,y)),
  active:pad===document.activeElement,pressed:pad.getAttribute('aria-pressed'),id:e.querySelector('[name=masterSite]').value,
  shown:visible(b(pad.querySelector('span')))&&visible(b(pad.querySelector('small'))),effect:pad.dataset.effect,
  meta:{box:b(meta),title:label(meta.querySelector('b')),summary:label(meta.querySelector('span'))},
  pool,panel,sheet:b(e),scroll:[e.scrollTop,e.querySelector('.masterSiteInfo').scrollTop],
  inert:plate.inert,translate:transform==='none'?0:new DOMMatrixReadOnly(transform).m42};
}
const sameBox=(a,b,key)=>a[key].every((v,i)=>Math.abs(v-b[key][i])<=.2);
function stableHeader(q,l,n,notice,first){
 const {meta}=q;
 assert.equal(meta.title.text,l.name+' · '+l.pads.length+' sites',notice+' full map name and site count');
 assert.equal(meta.summary.text,'Sites changed: '+n,notice+' accurate override count');
 assert.equal(meta.summary.lines.length,1,notice+' override count on a single line');
 const [[left,,right]]=meta.summary.lines;
 assert(left>=meta.summary.box[0]-.6&&right<=meta.summary.box[2]+.6&&
  meta.title.lines.every(b=>b[2]<left),notice+' header text is not obscured '+JSON.stringify(meta));
 if(first)assert(sameBox(first.meta,meta,'box')&&sameBox(first.meta.title,meta.title,'box')&&
  sameBox(first.meta.summary,meta.summary,'box'),notice+' preserved header geometry '+JSON.stringify({first:first.meta,meta}));
}
async function profile(width,height,maps){
 const ctx=await browser.newContext(options({width,height},true));
 const name=width+'x'+height,compact=width<height&&height<=680;
 let t,id;
 try{
  await ctx.addInitScript(([key,value])=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value))},[KEY,seed]);
  t=await watchPage(ctx,url,'master-map-pan-'+engine+'-'+name);
  const p=t.p;await t.offlineReady();await assertWorker(t,seal);await ctx.setOffline(true);
  await p.reload();await t.ready();
  // Linux WebKit may report zero hardware touch points even when Playwright
  // delivers real emulated touch input. Verify the event, not that hint.
  t.touch=true;await p.evaluate(observeControls);
  const storage=()=>p.evaluate(()=>Object.entries(localStorage).sort()),before=await storage();
  await p.locator('[data-trophy-open=home]').tap();
  await p.getByRole('dialog',{name:'Trophy Chart'}).locator('[data-master-open]').tap();
  const setup=t.panel('masters'),editor=t.panel('masterSites');
  const choose=setup.getByLabel('Island');
  assert.deepEqual(await choose.locator('option').evaluateAll(items=>items.map(n=>Number(n.value)).sort((a,b)=>a-b)),
   [...journey].sort((a,b)=>a-b),'the fixture reaches every real course');
  let moved=0,escapes=0;
  const countMap=maps.includes(20)?20:22; // Actual Convoy reflow case or a long-title boundary control.
  for(id of maps){
   const l=levels[id],i=l.pads.reduce((best,point,j)=>point.y>l.pads[best].y?j:best,0);
   await choose.selectOption(String(id));await t.act('masterSites');
   await editor.locator('.masterPlate img').evaluate(img=>img.decode());
   const notice=()=>JSON.stringify({engine,name,id,site:i+1});
   const point=()=>editor.evaluate(read,i);
   await frames(p);const first=await point();
   stableHeader(first,l,0,notice());
   assert(first.hit&&!first.inert&&first.translate===0&&first.pad[2]-first.pad[0]>=43.9&&first.pad[3]-first.pad[1]>=43.9,notice());
   await p.evaluate(()=>{window.masterPanControlProof.events.length=0});
   await p.touchscreen.tap(first.x,first.y);
   await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
   const trustedTouch=await p.evaluate(i=>window.masterPanControlProof.events.some(e=>e.trusted&&e.control==='masterSite'&&e.id===String(i)&&
    (e.type==='touchstart'||e.type==='touchend'||e.pointer==='touch')),i);
   assert(trustedTouch,notice()+' explicit touch did not reach the numbered site');
   await t.act('masterEffect','[data-key="slow"]');await frames(p);
   const selected=async small=>{
    const q=await point();
    assert(q.pressed==='true'&&q.id===String(i)&&q.effect==='slow'&&q.shown&&q.inert===small&&
     (small?q.translate<=0:q.translate===0),notice()+' '+JSON.stringify(q));
    return q;
   };
   const open=await selected(compact);
   stableHeader(open,l,1,notice(),first);
   if(open.translate<0)moved++;
   if(name==='390x680'&&id===19){
    await p.setViewportSize({width,height:681});await frames(p);stableHeader(await selected(false),l,1,notice());
    await p.setViewportSize({width,height:680});await frames(p);stableHeader(await selected(true),l,1,notice(),first);
   }
   const method=id%2===0?'Escape':'Back to map';
   const previous=await p.evaluate(()=>{
    const proof=window.masterPanControlProof;proof.events.length=0;return proof.state()
   });
   try{
    if(method==='Escape'){escapes++;await p.keyboard.press('Escape')}else await t.act('masterBackMap');
    await editor.locator('.masterSiteInfo[data-open=false]').waitFor();await frames(p);
   }catch(err){
    const after=await p.evaluate(()=>{const q=window.masterPanControlProof;return {state:q.state(),events:q.events}});
    console.error('Master site return diagnostic',notice(),JSON.stringify({method,escapes,previous,after}));throw err;
   }
   if(method==='Escape'){
    const events=await p.evaluate(()=>window.masterPanControlProof.events);
    assert(events.some(e=>e.type==='keydown'&&e.key==='Escape'&&e.trusted&&e.finalPrevented)&&!events.some(e=>e.type==='close'),
     notice()+' trusted Escape must take the inner Back action without closing its dialog '+JSON.stringify(events));
   }
   const back=await point();
   assert(back.hit&&back.active&&!back.inert&&back.translate===0&&back.effect==='slow',notice()+' Back restores the same focus and click target');
   const delta=['board','pad'].filter(key=>!sameBox(back,first,key));
   if(delta.length){
    // Preserve the failure. Independently reopen the same edited draft and
    // repeat a no-change return to locate reflow versus a retained pan.
    let editedFresh,editedSelected,editedBack,probeError;
    try{
     await t.act('masterDone');await setup.waitFor();await t.act('masterSites');
     await editor.locator('.masterSiteInfo[data-open=false]').waitFor();await frames(p);
     editedFresh=await point();assert(editedFresh.hit&&editedFresh.effect==='slow'&&editedFresh.translate===0);
     await p.touchscreen.tap(editedFresh.x,editedFresh.y);await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
     await frames(p);editedSelected=await selected(compact);
     if(method==='Escape')await p.keyboard.press('Escape');else await t.act('masterBackMap');
     await editor.locator('.masterSiteInfo[data-open=false]').waitFor();await frames(p);editedBack=await point();
    }catch(e){probeError=e.message}
    assert.fail(notice()+' editor geometry changed '+JSON.stringify({method,delta,first,open,back,editedFresh,editedSelected,editedBack,probeError}));
   }
   stableHeader(back,l,1,notice(),first);
   if(id===countMap){
    const j=i===0?1:0,point2=()=>editor.evaluate(read,j),base=await point2();
    for(const [action,attribute,number,effect] of [
     ['masterEffect','[data-key="fast"]',2,'fast'],['masterAll','',l.pads.length,'fast'],['masterDefaults','',0,'map']
    ]){
     const q=await point2();assert(q.hit,notice()+' edit the second real site');
     await p.touchscreen.tap(q.x,q.y);
     await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
     await t.act(action,attribute);await frames(p);
     const updated=await point2();
     assert(updated.pressed==='true'&&updated.id===String(j)&&updated.effect===effect&&updated.shown,notice()+' '+action+' uses the selected site');
     stableHeader(updated,l,number,notice(),first);
     assert.equal(await editor.locator('.masterPad:not([data-effect="map"])').count(),number,notice()+' physical map count matches the header');
     await t.act('masterBackMap');await editor.locator('.masterSiteInfo[data-open=false]').waitFor();await frames(p);
     const returned=await point2();
     stableHeader(returned,l,number,notice(),first);
     assert(returned.hit&&returned.active&&returned.translate===0&&sameBox(base,returned,'board')&&sameBox(base,returned,'pad'),
      notice()+' '+action+' retains unpanned board, pad, and focus');
     await t.screenshot('header-'+number);
    }
   }
   await t.act('masterDone');await setup.waitFor();
  }
  assert(compact?moved>0:moved===0,name+' exercises the intended preview mode');
  // Escape on the unselected overview or setup must still work as before.
  await t.act('masterSites');await editor.locator('.masterSiteInfo[data-open=false]').waitFor();
  await p.keyboard.press('Escape');await setup.waitFor();
  await p.keyboard.press('Escape');await p.locator('#sheet').waitFor({state:'hidden'});await t.ready();
  assert.deepEqual(await storage(),before,'preview edits, Escape and Back do not write any progress or named slots');
  await assertWorker(t,seal);t.noErrors();
  console.log(engine,seal,name,maps.length+' real islands; '+moved+' selected previews panned; markers, effects, focus and offline isolation passed');
 }catch(e){if(t)await t.screenshot('course-'+id+'-selected-preview-failure',true);throw e}
 finally{await ctx.close()}
}
try{for(const pass of profiles)await profile(...pass)}
finally{await browser.close();server.close()}
