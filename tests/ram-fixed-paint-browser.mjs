import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {assertNativeRamFrames,paidPlan,ramCases,ramSampleAges,site} from './ram-fixed-paint-fixture.mjs';
import {loadWatch} from './scenario.mjs';
import {launch,options,watchPage} from './ui.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {serve} from '../tools/serve.mjs';

// Approved hosted browser environment only. Pure Node regression above is
// the local gate. This is a real 1x watch, not a substituted Canvas or clock.
// Prefer both exact worker pins; keep private output and review the pixels.
assert.equal(process.env.KELP_HOSTED_VISUAL_QA,'1','Use an approved hosted browser environment');
const base=process.env.KELP_RAM_PAINT_BASE_DOCS,oldPin=process.env.KELP_RAM_PAINT_BASE_SHA256;
const newPin=process.env.KELP_RAM_PAINT_CANDIDATE_SHA256;
assert(base&&oldPin&&newPin&&resolve(base)!==resolve('docs'),'Supply two distinct exact sealed folders and their worker SHA256 pins');
const output=resolve(process.env.KELP_RAM_PAINT_OUT||'test-results/ram-fixed-paint');
const recordVideo=process.env.KELP_RAM_PAINT_VIDEO==='1';
const engines=(process.env.KELP_SCORE3_ENGINES||'chromium,webkit').split(',');
const labels=process.env.KELP_RAM_PAINT_CASES?.split(',');
const specs=labels?ramCases.filter(c=>labels.includes(c.name)):ramCases;
assert(specs.length>0&&(!labels||specs.length===labels.length));
await mkdir(output,{recursive:true});
async function sealed(name,dir,pin){
 const actual=createHash('sha256').update(await readFile(join(dir,'sw.js'))).digest('hex');
 assert.equal(actual,pin,name+' physical worker');
 return {name,hash:actual,release:await releaseOf(dir),...await serve(0,dir)}
}
const sources=[];
async function inspectBoard(p,spec,frozenWebKit=false){
 await p.evaluate(async ({tick,site,limits,frozenWebKit})=>{
  const {Board}=await import('./board.js');
  const {pivot}=await import('./rig.js');
  const {bind,emit,draw}=Board.prototype;
  const q=window.ramPaintQA={pivot,board:null,event:null,frames:[],snapshots:[],paint:[],draws:0,startedAt:null,frameWindow:frozenWebKit?'effect-lifetime':'eight-ticks'};
  Board.prototype.bind=function(...args){q.board=this;return bind.apply(this,args)};
  Board.prototype.emit=function(e){
   if(e.kind==='sail'){q.startedAt=performance.now();q.event=null;}
   if(e.kind==='surge'&&e.index===site&&e.changes.length&&(tick===null?!q.event:this.game.s.tick===tick))
    q.event={tick:this.game.s.tick,elapsed:performance.now()-q.startedAt,grade:e.grade,meet:e.meet||null,victim:e.victim??null,
      start:e.start,end:e.end,changes:structuredClone(e.changes)};
   return emit.call(this,e)
  };
  Board.prototype.draw=function(...args){
   const started=performance.now(),result=draw.apply(this,args),duration=performance.now()-started;
   const drawNumber=++q.draws;
   if(!q.event)return result;
   const early=this.game.s.tick<=q.event.tick+8;
   if(early)q.paint.push(duration);
   if((!early&&!frozenWebKit)||q.frames.length===limits.length)return result;
   // Only the exact frozen WebKit arm may observe past eight ticks,
   // and only while the same naturally painted native effect is alive.
   const hit=q.event.changes[0];
   const matching=e=>e.kind==='surge'&&e.index===site&&e.changes?.[0]?.id===hit.id&&e.changes[0].d===hit.d;
   const fx=this.effects.find(matching),prior=q.frames.at(-1);
   if(fx&&fx.age<fx.ttl&&fx.age>=limits[q.frames.length]&&(!prior||fx.age>prior.age)){
    // Copy actual pixels atomically after draw. Do not PNG-encode here:
    // synchronous compression itself can starve the next renderer frame.
    const snapshot=document.createElement('canvas');
    snapshot.width=this.canvas.width;snapshot.height=this.canvas.height;
    snapshot.getContext('2d',{alpha:false}).drawImage(this.canvas,0,0);
    const t=this.ctx.getTransform();
    q.snapshots.push(snapshot);
    q.frames.push({age:fx.age,ttl:fx.ttl,grade:fx.grade,yaw:fx.pose.yaw,pivot:fx.pose.p,from:fx.from,
     zoom:this.zoom,offsets:[this.dx,this.dy],dpr:this.dpr,motion:this.motion,contrast:this.contrast,
     atTick:this.game.s.tick,shot:[site,q.event.tick,fx.changes[0].id,fx.changes[0].d],drawNumber,transform:[t.a,t.b,t.c,t.d,t.e,t.f]});
   }
   return result
  };
 },{tick:spec.tick,site,limits:ramSampleAges,frozenWebKit})
}
async function readActualFrames(p){
 return p.evaluate(()=>{
  const {board,event,frames,snapshots,paint,frameWindow}=window.ramPaintQA;
  return {event,frames:frames.map((f,i)=>({...f,image:snapshots[i].toDataURL('image/png')})),
   paint,frameWindow,captureSize:[board.canvas.width,board.canvas.height],view:board.canvas.getBoundingClientRect().toJSON()}
 })
}
async function bearing(t,angle,source){
 await t.site(site+1);
 if(angle!==null){
  await t.act('point');const dial=t.p.locator('#azimuth');
  await dial.focus();let n=Number(await dial.inputValue());
  const home=Math.abs(angle),end=Math.abs(360-angle);
  if(Math.min(home,end)<Math.abs(angle-n)){
   await dial.press(home<=end?'Home':'End');n=Number(await dial.inputValue())
  }
  if(n===angle){
   // A tracking dial can already show the wanted bearing. A real move
   // and return, not just Done, is required to select Fixed mode.
   await dial.press(n===360?'ArrowLeft':'ArrowRight');
   n=Number(await dial.inputValue());assert.notEqual(n,angle)
  }
  const key=angle<n?'ArrowLeft':'ArrowRight';
  for(let i=0;i<Math.abs(angle-n);i++)await t.p.keyboard.press(key);
  assert.equal(Number(await dial.inputValue()),angle);
  await t.act('aimDone')
 }
 const placed=(await t.state(16,'classic',false,3)).towers[site];
 if(angle===null){
  assert.equal(placed.tracking,placed.link);
  assert(placed.tracking!=null&&placed.azimuth===undefined);
 }else{
  assert.equal(placed.azimuth,angle);assert.equal(placed.tracking,undefined);
 }
 if(source==='before'){
  const attr=angle===null?/auto-aim/i:new RegExp('^'+angle+'\\D');
  assert.match(await t.button('point').getAttribute('aria-label'),attr);
 }else{
  assert.equal(await t.p.locator('#towerWorkshop [data-target-value]').innerText(),
   angle===null?'Auto · Intercept':'Fixed · '+angle+'°');
 }
}
async function run(browser,engine,source,spec) {
 const label=engine+'-'+source.name+'-'+spec.name,{size,reduced,contrast}=spec;
 const [width,height]=size;
 const extra=recordVideo?{recordVideo:{dir:join(output,'clips'),size:{width,height}}}:{};
 const ctx=await browser.newContext({...options({width,height}),reducedMotion:reduced?'reduce':'no-preference',...extra});
 const allowed=new URL(source.url).origin,unexpected=[];
 ctx.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==allowed)unexpected.push(r.url())});
 try {
  const t=await watchPage(ctx,source.url,label);await t.offlineReady();await assertWorker(t,source.release);
  const g=paidPlan(spec.grade);g.s.runId='visual-ram-paint-23-'+spec.name;
  await loadWatch(t,g.s,{speed:1,reduced:!!reduced,still:false,contrast:!!contrast,pauseEdit:false,autoNext:false});
  await ctx.setOffline(true);await assertWorker(t,source.release);
  if(spec.name==='east'){
   await t.act('settings');
   const copy=await t.p.locator('#sheet[open] [data-key="contrast"]').innerText();
   assert.match(copy,source.name==='after'?/Outlined swimmers and prioritized health bars/:/persistent health bars/);
   await t.p.screenshot({path:join(output,label+'-settings.png')});await t.act('dismiss')
  }
  const frozenWebKit=engine==='webkit'&&source.name==='before'&&source.release==='3390e4c91e4831bd';
  await inspectBoard(t.p,spec,frozenWebKit);await t.act('go');
  await t.p.locator('#seabed').waitFor({state:'hidden'});
  assert.match(await t.p.locator('#hud h2').innerText(),/Stormwall/);
  assert.match(await t.button('start').innerText(),/wave 30/i);
  await bearing(t,spec.angle,source.name);
  await t.p.screenshot({path:join(output,label+'-heading.png')});
  // Deselect any tower inspector before the native launch button.
  await t.site(site+1);
  await t.act('start');
  try{
   await t.p.waitForFunction(()=>window.ramPaintQA.frames.length===3,null,{timeout:26000});
  }catch(error){
   // Keep the real deadline and collected limbs/contact evidence; show
   // which exact prior/candidate step never reached its capture threshold.
   const detail=await t.p.evaluate(()=>{
    const q=window.ramPaintQA,s=q?.board?.game?.s;
    return {startedAt:q?.startedAt??null,seenEvent:q?.event??null,frames:q?.frames,frameWindow:q?.frameWindow,
     live:s?{tick:s.tick,wave:s.wave,mode:s.mode}:null,hidden:document.hidden,
     motion:q?.board?.motion??null,contrast:q?.board?.contrast??null,
     kicker:document.querySelector('#hud .kicker')?.innerText??null,
     dialog:document.querySelector('dialog[open]')?.getAttribute('aria-label')??null};
   }).catch(problem=>({captureError:problem.message}));
   const failure={label,worker:source.release,workerHash:source.hash,case:spec,detail,error:error.message};
   console.error('Actual Ram capture failed:',JSON.stringify(failure));
   await Promise.allSettled([writeFile(join(output,label+'-capture-failed.json'),JSON.stringify(failure,null,2)+'\n'),
    t.p.screenshot({path:join(output,label+'-capture-failed.png'),animations:'disabled'})]);
   throw error;
  }
  const q=await readActualFrames(t.p);
  assertNativeRamFrames(q,frozenWebKit,label);
  const video=t.p.video();
  assert.equal(q.event.tick,spec.tick);assert.equal(q.event.changes.length,spec.hits);
  // Internal 30 Hz time, at the normal 1x playback. Not device FPS proof.
  assert(q.event.elapsed>spec.tick/30*850&&q.event.elapsed<spec.tick/30*2200,label+' real 1x clock');
  assert.equal(q.event.grade,spec.grade);assert.equal(q.event.meet!==null,spec.angle===null);
  assert(q.event.changes.every(m=>m.after<m.d));
  for(const [i,f] of q.frames.entries()){
   assert.equal(f.motion,!reduced);assert.equal(f.contrast,!!contrast);assert.equal(f.grade,spec.grade);
   const path=join(output,label+'-release-'+i+'.png');
   const {image,...rest}=f;
   await writeFile(path,Buffer.from(image.split(',')[1],'base64'));
   q.frames[i]={...rest,path};
  }
  await t.p.screenshot({path:join(output,label+'-screen.png')});
  t.noErrors();assert.deepEqual(unexpected,[]);
  if(video){await t.p.close();await video.saveAs(join(output,'clips',label+'.webm'))}
  return {engine,label,source:source.name,hash:source.hash,release:source.release,...q}
 }finally{await ctx.close()}
}
async function dragBearing(browser,engine,source){
 const label=engine+'-after-dial-drag',size={width:390,height:844};
 const ctx=await browser.newContext(options(size));
 try{
  const t=await watchPage(ctx,source.url,label),p=t.p;await t.offlineReady();await assertWorker(t,source.release);
  const g=paidPlan(4);g.s.runId='visual-ram-drag-23';
  await loadWatch(t,g.s,{speed:1,reduced:false,still:false,pauseEdit:false,autoNext:false});
  await ctx.setOffline(true);await assertWorker(t,source.release);
  await inspectBoard(p,{tick:null});await t.act('go');
  await p.locator('#seabed').waitFor({state:'hidden'});
  assert.match(await p.locator('#hud h2').innerText(),/Stormwall/);
  await t.site(site+1);await t.act('point');
  const dial=p.locator('#azimuth');await dial.waitFor();
  const box=await dial.boundingBox();assert(box&&box.width>170&&box.height>0);
  await dial.evaluate(node=>{
   const log=window.ramNativeDrag={events:[],held:false};
   for(const kind of ['pointerdown','pointermove','input','pointerup'])node.addEventListener(kind,e=>{
    if(kind==='pointerdown')log.held=true;
    log.events.push({kind,trusted:e.isTrusted,held:log.held,value:Number(node.value),pointer:e.pointerType??null});
    if(kind==='pointerup')log.held=false;
   });
  });
  const y=box.y+box.height/2;
  const pose=()=>p.evaluate(i=>{
   const {board:b,pivot}=window.ramPaintQA,head=b.slots[i].head;
   return {yaw:head.yaw,mount:pivot(head.foot,'ram')};
  },site);
  const waitHeading=()=>p.waitForFunction(i=>{
   const {board:b,pivot}=window.ramPaintQA,head=b.slots[i].head,q=b.game.bearing(i).end,m=pivot(head.foot,'ram');
   const d=head.yaw-Math.atan2(q.y-m.y,q.x-m.x);
   return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.015;
  },site,{timeout:4000});
  const touch=engine==='chromium'?await ctx.newCDPSession(p):null;
  async function slide(kind,x){
   if(touch)return touch.send('Input.dispatchTouchEvent',{type:kind,touchPoints:kind==='touchEnd'?[]:[{x,y,id:1}]});
   if(kind==='touchStart'){await p.mouse.move(x,y);return p.mouse.down();}
   if(kind==='touchEnd')return p.mouse.up();
   return p.mouse.move(x,y,{steps:14});
  }
  const startX=box.x+box.width*.66,endX=box.x+box.width*.264,pointer=touch?'touch':'mouse';
  await slide('touchStart',startX);let from;
  try{
   await waitHeading();from={value:Number(await dial.inputValue()),pose:await pose()};
   if(touch){for(let j=1;j<=14;j++)await slide('touchMove',startX+(endX-startX)*j/14);}
   else await slide('touchMove',endX);
  }finally{await slide('touchEnd',endX);if(touch)await touch.detach();}
  const selected=Number(await dial.inputValue());
  assert(selected>=83&&selected<=97&&Math.abs(selected-from.value)>60,label+' native drag picked a viable east bearing');
  await waitHeading();
  const to=await pose(),delta=to.yaw-from.pose.yaw;
  assert(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))>.8,label+' actual tower head turned');
  assert.deepEqual(to.mount,from.pose.mount,label+' mount stays planted');
  const events=await p.evaluate(()=>window.ramNativeDrag.events);
  for(const action of ['pointerdown','pointerup'])assert(events.some(e=>e.kind===action&&e.trusted&&e.pointer===pointer),label+' trusted '+action);
  const held=events.filter(e=>e.kind==='input'&&e.trusted&&e.held);
  assert(new Set(held.map(e=>e.value)).size>=3&&held.at(-1).value===selected,label+' multiple trusted input changes during drag');
  await t.act('aimDone');
  const value=p.locator('#towerWorkshop [data-target-value]');
  assert.match(await value.innerText(),new RegExp('^Fixed.*'+selected+'\\D'));
  const fixed=(await t.state(16,'classic',false,3)).towers[site];
  assert.equal(fixed.azimuth,selected);assert.equal(fixed.tracking,undefined);
  await p.screenshot({path:join(output,label+'-heading.png')});
  await t.site(site+1);await t.act('start');
  await p.waitForFunction(()=>window.ramPaintQA.frames.length===3,null,{timeout:20000});
  const q=await readActualFrames(p);
  assertNativeRamFrames(q,false,label);
  const {start,end,changes,tick,elapsed}=q.event;
  const bearing=(Math.atan2(end.y-start.y,end.x-start.x)*180/Math.PI+450)%360;
  assert(Math.abs(bearing-selected)<.01,label+' surge vector follows the untouched drag bearing');
  assert.equal(q.event.meet,null);assert(changes.length>0&&changes.every(m=>m.after<m.d));
  assert(elapsed>tick/30*850&&elapsed<tick/30*2200,label+' real 1x clock');
  for(const [i,f] of q.frames.entries()){
   const path=join(output,label+'-release-'+i+'.png'),{image,...rest}=f;
   await writeFile(path,Buffer.from(image.split(',')[1],'base64'));q.frames[i]={...rest,path};
  }
  await t.site(site+1);await t.act('trackRam');
  assert.match(await value.innerText(),/^Auto.*Intercept$/);
  const auto=(await t.state(16,'classic',false,3)).towers[site];
  assert.equal(auto.azimuth,undefined);assert.equal(auto.tracking,auto.link);assert(auto.link!=null);
  await p.screenshot({path:join(output,label+'-auto.png')});
  t.noErrors();
  console.log(label,'actual native drag',from.value,'to',selected,'real surge',bearing,'at',tick,changes.length,'contacts, then Auto');
  return {engine,label,source:source.name,release:source.release,hash:source.hash,selected,from,to,events,pointer,actualBearing:bearing,auto:true,...q};
 }finally{await ctx.close()}
}
const results=[];
try{
 sources.push(await sealed('before',resolve(base),oldPin.toLowerCase()),await sealed('after',resolve('docs'),newPin.toLowerCase()));
 for(const engine of engines){
  assert(['chromium','webkit'].includes(engine));const browser=await launch(engine);
  try{for(const spec of specs){
   const a=await run(browser,engine,sources[0],spec),b=await run(browser,engine,sources[1],spec);
   const immutable=r=>{const {elapsed,...rest}=r.event;return rest};
   assert.deepEqual(immutable(a),immutable(b),'aim/hit lanes, contacts, shove distances and timing belong to simulation, not the paint');
   for(const [k,value] of Object.entries(a.frames[0]))
    if(['grade','yaw','pivot','from','zoom','offsets','dpr','motion','contrast'].includes(k))assert.deepEqual(value,b.frames[0][k],k);
   results.push(a,b);
   await writeFile(join(output,'witness.json'),JSON.stringify(results,null,2));
   console.log(engine,spec.name,spec.tick,'real hits',spec.hits,sources.map(s=>s.release).join(' vs '))
  }
  if(!labels){
   results.push(await dragBearing(browser,engine,sources[1]));
   await writeFile(join(output,'witness.json'),JSON.stringify(results,null,2));
  }}finally{await browser.close()}
 }
}finally{
 for(const {server} of sources){server.closeAllConnections();await new Promise(done=>server.close(done))}
}
