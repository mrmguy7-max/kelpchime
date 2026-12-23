import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium,webkit} from 'playwright';
import {gear} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {keelOutlets} from '../docs/keel.js';
import {serve} from '../tools/serve.mjs';
import {assertWorker} from './release-origin.mjs';
import {clone,currentCheckpoint,openWatch} from './scenario.mjs';
import {orders} from './plans.mjs';
import {contextFor,watchPage} from './ui.mjs';
import {revealWorkshop,stickyWorkshop,workshopGlyphs,workshopView} from './workshop-native.mjs';

const engine=process.argv[2]||'chromium',browserType=engine==='webkit'?webkit:chromium;
const baseline=process.env.KELP_KEEL_BASE_DOCS,record=process.env.KELP_KEEL_RECORD==='1';
const docs=resolve(baseline||'docs'),out=resolve(process.env.KELP_KEEL_OUT||'test-results/keel-targeting-'+engine);
const only=process.env.KELP_KEEL_CASES?.split(','),clipKeys=process.env.KELP_KEEL_RECORD_CASES?.split(',');
// Diagnostic: deliberately retain a late single frame of the first crest to
// exercise the exact cross-pulse alias that a sparse native renderer can cause.
const delayCapture=process.env.KELP_KEEL_DELAY_CAPTURE==='1';
const sw=await readFile(resolve(docs,'sw.js')),sha=createHash('sha256').update(sw).digest('hex');
if(process.env.KELP_KEEL_SW_SHA256)assert.equal(sha,process.env.KELP_KEEL_SW_SHA256);
const worker=sw.toString().match(/const RELEASE="([0-9a-f]+)"/)?.[1];assert(worker);
const dock=(t)=>t.p.locator('#towerWorkshop .keelDuty'),site=i=>'[data-id="'+i+'"]';
const contexts=[
 {key:'ferry-long',name:'Ferry Switch',wave:12,i:1,grades:[0,0],rank:3,gates:['1'],next:true,width:320,height:568},
 {key:'ferry-heavy',name:'Ferry Switch',wave:12,i:1,grades:[0,1],rank:3,gates:['1'],next:true,width:390,height:844,contrast:true},
 {key:'kite-left-base',name:'Kitewater Reach',wave:12,i:0,grades:[],rank:1,gates:['0'],left:true,width:1366,height:768},
 {key:'kite-left-ii',name:'Kitewater Reach',wave:12,i:0,grades:[0],rank:2,gates:['0'],left:true,width:390,height:844,reduced:true},
 {key:'lace-dual-long',name:'Lace Reef',wave:14,i:1,grades:[0,0,0],rank:4,gates:['0','1'],newGates:['1','0'],width:390,height:844},
 {key:'lace-dual-heavy',name:'Lace Reef',wave:14,i:1,grades:[0,1,1],rank:4,gates:['0','1'],newGates:['1','0'],width:568,height:320,contrast:true}
].filter(c=>!only||only.includes(c.key));
assert(contexts.length);
const rows=[],failures=[],videos=[];
await mkdir(out,{recursive:true});
const host=await serve(0,docs),browser=await browserType.launch(engine==='webkit'?{}:{
 executablePath:process.env.KELP_CHROME,args:['--disable-dev-shm-usage','--disable-background-networking']
});
const origin=new URL(host.url).origin;
function earned(c){
 const level=levels.find(l=>l.name===c.name);assert(level);
 if(c.next){
  const g=currentCheckpoint(level.id,c.wave,'classic',orders(level.id,'classic',['D4 d3 k7 b6 p2 u5 D1',2]),false).game;
  assert.equal(g.s.money,148);assert.equal(g.refund(6),300);assert(g.sell(6));assert.equal(g.s.money,448);
  return g
 }
 const g=currentCheckpoint(level.id,c.wave,'classic').game;
 for(const [j,t]of g.s.towers.entries())if(t)assert(g.sell(j));
 return g
}
async function snap(t,key){await t.p.screenshot({path:resolve(out,key+'.png'),animations:'disabled'})}
async function startClip(t,c){
 const session=await t.p.context().newCDPSession(t.p),frames=[],markers={plan:Date.now()};
 session.on('Page.screencastFrame',e=>{
  frames.push({time:e.metadata.timestamp?e.metadata.timestamp*1000:Date.now(),data:e.data});
  session.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
 });
 await session.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:c.width,maxHeight:c.height,everyNthFrame:2});
 return {session,frames,markers}
}
async function saveClip(clip,name){
 const {session,frames,markers}=clip,folder=resolve(out,name+'-recorded-frames');
 await session.send('Page.stopScreencast');await session.detach();
 assert(frames.length>30,'native full-page screencast');
 await mkdir(folder,{recursive:true});
 const timeline=[];
 for(let i=0;i<frames.length;i+=16)await Promise.all(frames.slice(i,i+16).map(async ({time,data},j)=>{
  const path=String(i+j).padStart(4,'0')+'.jpg',body=Buffer.from(data,'base64');
  await writeFile(resolve(folder,path),body);timeline[i+j]={path,time,bytes:body.length}
 }));
 await writeFile(resolve(folder,'timeline.json'),JSON.stringify({markers,timeline},null,2)+'\n');
 videos.push({name,folder:name+'-recorded-frames',frames:timeline.length,markers})
}
async function hooks(t,slot){
 await t.p.evaluate(async ({i,delayCapture})=>{
  const [{Board},{keelOutlets},{sampleChannel}]=await Promise.all([import('./board.js'),import('./keel.js'),import('./swim.js')]);
  const {draw,emit}=Board.prototype;
  const rec=window.keelNative={world:{},frames:{},events:[],observed:{},restarts:{},delayed:{},lifecycle:[],perf:[],watch:null};
  Board.prototype.emit=function(e){
   if(e.kind==='crest'&&e.index===i){rec.firstCrest??=Date.now();rec.events.push([this.game.s.wave+1,this.game.s.tick,e.outlet])}
   return Reflect.apply(emit,this,[e])
  };
  Board.prototype.draw=function(dt,...args){
   const time=performance.now(),done=Reflect.apply(draw,this,[dt,...args]),g=this.game,s=g.s,t=s.towers[i];
   if(!t||t.type!=='keel')return done;
   if(dt&&rec.perf.length<300)rec.perf.push(performance.now()-time);
   const paths=keelOutlets(g,i,t);
   rec.watch={wave:s.wave+1,mode:s.mode,tick:s.tick,hearts:s.life,money:s.money,grade:t.grade,
     paths:paths.map(({lane,lanes,start,end})=>[lane,lanes,start,end])};
   const key=s.mode+'/'+s.wave;
   if(rec.lifecycle.at(-1)?.key!==key)rec.lifecycle.push({key,...rec.watch});
   if(s.mode==='sail')paths.forEach((q,j)=>{
    const phase=t.crest?.[j],cursor=phase?.cursor;
    let rows=rec.frames[j]??=[];
    if(!Number.isFinite(cursor)||cursor<=q.start||rows.length>=2)return;
    // `next` is assigned once when fireKeel emits this exact crest, remains
    // constant until a new crest starts, and is validated by validKeelPhase.
    // A native renderer can miss the rest of a short pulse entirely; never
    // mistake its next visible pulse for movement within the previous one.
    const emitted=rec.events.findLast(e=>e[0]===s.wave+1&&e[2]===j);
    if(!emitted)return;
    const identity=phase.next,started=emitted[1];
    const sample={wave:s.wave+1,tick:s.tick,cursor,phase:identity,started};
    const observations=rec.observed[j]??=[];
    if(!observations.some(p=>p.tick===sample.tick&&p.phase===identity))observations.push(sample);
    if(delayCapture){
     const delayed=rec.delayed[j]??={first:null,next:null};
     if(!delayed.first){if(cursor<q.start+75)return;delayed.first=sample}
     else if(!delayed.next){
      if(delayed.first.phase===identity||cursor>=delayed.first.cursor)return;
      delayed.next=sample;
     }
    }
    if(rows.length&&rows[0].phase!==identity){(rec.restarts[j]??=[]).push({from:rows[0],to:sample});rows=rec.frames[j]=[]}
    if(rows.at(-1)?.cursor===cursor)return;
    const route=g.level.routes[q.lane],point=sampleChannel(route,cursor),begin=sampleChannel(route,q.start);
    const raw=document.createElement('canvas');raw.width=this.canvas.width;raw.height=this.canvas.height;
    raw.getContext('2d').drawImage(this.canvas,0,0);
    rows.push({...sample,start:q.start,end:q.end,lane:q.lane,lanes:q.lanes,
      zoom:this.zoom,dpr:this.dpr,dx:this.dx,dy:this.dy,point,begin,raw})
   });
   return done
  }
 },{i:slot,delayCapture})
}
function sameBoard(a,b,key){
 assert.deepEqual(a.canvas,b.canvas,key+' viewport');assert.deepEqual(a.transform,b.transform,key+' world transform');
 assert.deepEqual(a.outer,b.outer,key+' outer scroll');
}
async function paid(t,c,g){
 const b=t.button('build'),initial=g.s.money;
 await t.act('site',site(c.i));await t.act('pick','[data-type="keel"]');
 assert.equal(await b.getAttribute('data-price'),'235');
 await snap(t,c.key+'-placement');await t.act('build');
 assert.equal(await t.money(),initial-235);
 await t.act('site',site(c.i));
 let refund=235;
 for(const [j,branch]of c.grades.entries()){
  const control=t.button('upgrade',site(branch));
  await revealWorkshop(control);await workshopGlyphs(control);
  assert.equal(await control.getAttribute('data-price'),String(gear.keel.price[j]));
  await control[t.touch?'tap':'click']();
  refund+=gear.keel.price[j];assert.equal(await t.money(),initial-refund)
 }
 const s=await t.state(g.s.id,'classic',false,g.s.scoreRevision),owner=s.towers[c.i];
 assert.equal(owner?.type,'keel');assert.equal(owner.grade,c.rank<=2?c.rank-1:c.rank===3?2+c.grades.at(-1):4+c.grades.at(-1));
 assert.equal(await t.button('point').count(),0);assert.equal(await t.button('aim').count(),0);
 return s;
}
async function describe(t,g,c,mode,gate){
 const text=await dock(t).innerText();
 assert.match(text,baseline?/Automatic channels/i:mode==='plan'?/Updates each wave/i:/Locked this wave/i);
 assert.match(text,new RegExp(c.gates.length+(c.gates.length===1?' outlet':' outlets')));
 const values=gate??(baseline?c.gates:c.newGates??c.gates).map(k=>k.split('').map(i=>'ABC'[i]).join('+')).join(' / ');
 assert.ok(text.includes(values),c.key+' expected gates '+values+': '+text);
 const rect=await workshopGlyphs(dock(t),{button:false}),actions=await stickyWorkshop(t.p);
 if(!baseline){
  const note=t.p.locator('#keelCoverage .keelNote');
  assert.match(await note.innerText(),/Arrows show crest travel, not swimmer push/);
  if(c.next)assert.match(await note.innerText(),new RegExp('Not scheduled: '+(values==='A'?'B':'A')+'[.]'));
  await revealWorkshop(note);await workshopGlyphs(note,{button:false});
 }
 return {text,actions,rect};
}
try{
 for(const c of contexts){
  const k=c.key,g=earned(c),size={width:c.width,height:c.height};
  const context=await contextFor(browser,size);
  let t,clip;
  assert(!record||engine==='chromium','the optional recorder uses the native Chromium canvas stream');
  const outsiders=[];
  try{
   await context.route(/^https?:/,route=>{
    if(new URL(route.request().url()).origin===origin)return route.continue();
    outsiders.push(new URL(route.request().url()).origin);return route.abort()
   });
   t=await watchPage(context,host.url,k);
   const measured=()=>workshopView(t.p);
   await openWatch(t,clone(g.s),{contrast:!!c.contrast,reduced:!!c.reduced,still:!!c.reduced,pauseEdit:false,speed:2,autoNext:false});
   await assertWorker(t,worker);
   const closed=await measured();
   await hooks(t,c.i);
   const state=await paid(t,c,g);
   sameBoard(closed,await measured(),k+' paid selected');
   await snap(t,k+'-first-open');
   const plan=await describe(t,g,c,'plan');
   await snap(t,k+'-automatic-plan');
   if(record&&(!clipKeys||clipKeys.includes(k))){clip=await startClip(t,c);await t.p.waitForTimeout(1100)}
   assert.deepEqual(await t.state(g.s.id,'classic',false,g.s.scoreRevision),state,'inspect/scroll must not buy, steer or write');
   await t.act('cancel');await t.act('start');await t.act('site',site(c.i));
   const live=await describe(t,g,c,'sail');
   assert.equal(await t.button('sell').count(),0);
   assert.equal(await t.button('upgrade').count(),0);
   // The live view is read-only; dismiss it to capture the unmasked combat board.
   await snap(t,k+'-locked-live');
   await t.act('cancel');
   await t.p.waitForFunction(n=>Object.values(window.keelNative?.frames||{}).filter(a=>a.length>=2).length===n,
     c.gates.length,{timeout:45000});
   const read=await t.p.evaluate(()=>{const {frames,events,watch,lifecycle,perf,observed,restarts,delayed}=window.keelNative;return {
    events,watch,lifecycle,perf,observed,restarts:Object.fromEntries(Object.entries(restarts).map(([j,a])=>[j,a.map(({from:{raw,...from},to})=>({from,to}))])),delayed,frames:Object.fromEntries(Object.entries(frames).map(([j,a])=>[j,a.map(({raw,...p})=>({...p,png:raw.toDataURL()}))]))
   }});
   for(const [j,a]of Object.entries(read.frames)){
    assert.equal(a.length,2);const pair=a.map(({png,...p})=>p);
    assert.equal(a[0].phase,a[1].phase,JSON.stringify(pair));assert.equal(a[0].started,a[1].started,JSON.stringify(pair));
    assert(a[1].tick>a[0].tick&&a[1].cursor>a[0].cursor,JSON.stringify(pair));
    assert.ok((a[1].cursor-a[0].cursor)%25===0,'physical crest step');
    assert(a.every(p=>p.cursor>=p.start+25&&p.cursor<p.end&&p.wave===c.wave));
    assert.equal(read.events.some(e=>e[0]===c.wave&&e[1]===a[0].started&&e[2]===+j),true,JSON.stringify(pair));
    if(delayCapture){const d=read.delayed[j];assert(d?.first&&d?.next&&d.first.phase!==d.next.phase,JSON.stringify(d));assert(d.first.cursor>d.next.cursor,JSON.stringify(d));assert(read.restarts[j]?.length,JSON.stringify(d))}
    if(c.left)assert(baseline?a[0].point.x<a[0].begin.x&&a[1].point.x<a[0].point.x:a[0].point.x>a[0].begin.x&&a[1].point.x>a[0].point.x,'the selected real stretch follows the actual guide direction');
    assert.equal(a[0].lanes.join(''),(baseline?c.gates:c.newGates??c.gates)[+j]);
    for(const [n,f]of a.entries()){
     await writeFile(resolve(out,k+'-outlet'+(+j+1)+'-frame'+(n+1)+'.png'),Buffer.from(f.png.split(',')[1],'base64'));
     delete f.png
    }
   }
   if(clip){clip.markers.crest=await t.p.evaluate(()=>window.keelNative.firstCrest);await t.p.waitForTimeout(650)}
   let next;
   if(c.next){
    await t.p.waitForFunction(()=>window.keelNative?.watch?.wave===13&&window.keelNative.watch.mode==='plan',null,{timeout:45000});
    await t.act('site',site(c.i));next=await describe(t,g,c,'plan','A');await snap(t,k+'-automatic-next');
    const s=await t.state(g.s.id,'classic',false,g.s.scoreRevision);
    assert.equal(s.life,6);assert.equal(s.money,142);assert.equal(s.wave,12);
    assert.equal(s.towers[c.i].uid,state.towers[c.i].uid);assert.equal(s.towers[c.i].grade,state.towers[c.i].grade);
    assert.equal(s.towers[c.i].azimuth,undefined);
    assert.deepEqual(read.lifecycle[0].paths.map(q=>q[1]),[[1]]);
    if(clip){clip.markers.next=Date.now();await t.p.waitForTimeout(1400)}
   }
   if(clip){await saveClip(clip,k);clip=null}
   assert.deepEqual(outsiders,[]);t.noErrors();
   const durations=read.perf.sort((a,b)=>a-b),p95=durations[Math.floor(durations.length*.95)];
   rows.push({c,worker,plan,live,next,events:read.events,watch:read.watch,lifecycle:read.lifecycle,frames:read.frames,observed:read.observed,restarts:read.restarts,delayed:read.delayed,drawP95Ms:p95});
   console.log(worker,engine,k,'native + paid',read.frames[0].map(x=>[x.tick,x.cursor]),next?.text||'');
  }catch(e){
   const capture=t?await t.p.evaluate(()=>{const n=window.keelNative;if(!n)return null;const {events,watch,observed,restarts,delayed,frames}=n;return {events,watch,observed,restarts:Object.fromEntries(Object.entries(restarts).map(([j,a])=>[j,a.map(({from:{raw,...from},to})=>({from,to}))])),delayed,frames:Object.fromEntries(Object.entries(frames).map(([j,a])=>[j,a.map(({raw,...p})=>p)]))}}).catch(()=>null):null;
   failures.push({case:c.key,error:e.stack,capture});
   console.error(c.key,e.stack,JSON.stringify(capture));
   if(t)await snap(t,c.key+'-FAILED').catch(()=>{});
  }finally{
   if(clip){await clip.session.send('Page.stopScreencast').catch(()=>{});await clip.session.detach().catch(()=>{})}
   await context.close();
  }
 }
}finally{
 await writeFile(resolve(out,'report.json'),JSON.stringify({engine,worker,sha,baseline:!!baseline,rows,failures,videos},null,2)+'\n');
 await browser.close();await new Promise(ok=>host.server.close(ok));
}
assert.equal(failures.length,0,failures.map(x=>x.case).join(', '));
