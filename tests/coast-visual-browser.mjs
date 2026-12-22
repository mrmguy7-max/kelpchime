import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {launch,contextFor,watchPage} from './ui.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {loadWatch} from './scenario.mjs';

// Run only in the isolated approved hosted QA environment. Baseline is a
// verified local extraction of 3390, not the public site or a live profile.
const pinned=process.env.KELP_VISUAL_BASE_DOCS;
assert(pinned,'Provide the local, verified release 3390 docs directory');
const expected=await releaseOf(resolve('docs'));
const previous=await releaseOf(pinned);
assert.equal(previous,'3390e4c91e4831bd');
assert.notEqual(expected,previous,'compare against the intended changed seal');
if(process.env.KELP_VISUAL_EXPECT)assert.equal(expected,process.env.KELP_VISUAL_EXPECT);
const engine=process.argv[2]||'chromium',mode=process.argv[3]||'atlas';
assert(['atlas','contacts'].includes(mode));
const evidence=resolve(process.env.KELP_VISUAL_RESULTS||'test-results/coast-visual',engine+'-'+mode);
await mkdir(evidence,{recursive:true});
const all=levels.toSorted((a,b)=>a.ordinal-b.ordinal);
const wanted=process.env.KELP_VISUAL_MAPS?.split(',').map(Number);
const maps=wanted?all.filter(l=>wanted.includes(l.ordinal)):all;
const sizes={'320':[320,568],'360':[360,840],'390':[390,844],'412':[412,915],'568':[568,320],'1366':[1366,768]};
const profiles=(process.env.KELP_VISUAL_SIZES||(mode==='atlas'?'320,390,412':'320,390')).split(',');
const [a,b]=await Promise.all([serve(0,pinned),serve(0)]),browser=await launch(engine),rows=[];
const resultsBasename=label=>join(evidence,label+'.png');
const shot=(p,label)=>p.screenshot({path:resultsBasename(label),animations:'disabled'});
async function hook(p){
 await p.evaluate(async()=>{
  const {Board}=await import('./board.js'),bind=Board.prototype.bind,emit=Board.prototype.emit;
  const state=globalThis.coastReview={hit:null};
  Board.prototype.bind=function(...args){state.board=this;return bind.apply(this,args)};
  Board.prototype.emit=function(e){
   const x=emit.call(this,e);
   if(e.kind==='leak'&&!state.hit){
    const g=this.ports.find(p=>Math.hypot(e.x-p.end.x,e.y-p.end.y)<1),p=this.game;
    const matching=this.effects.find(f=>f.kind==='leak'&&f.port===g);
    state.hit={x:e.x,y:e.y,tick:p.s.tick,life:p.s.life,mask:!!g?.face?.width,
     effect:!!matching,port:g?[g.end.x,g.end.y]:null}
   }
   return x
  }
 });
}
async function loadFromHome(t,seal){
 await t.offlineReady();await t.p.context().setOffline(true);
 await assertWorker(t,seal);
 await hook(t.p);await t.act('go');
 await t.p.waitForFunction(()=>globalThis.coastReview?.board?.bg&&document.querySelector('#seabed').hidden);
 if(await t.button('trayClose').count())await t.act('trayClose');
}
async function prefs(t,items,alreadyPaused=false){
 if(!alreadyPaused)await t.act('pause');
 await t.act('settings');
 for(const key of items)await t.act('toggle','[data-key="'+key+'"]');
 await t.act('dismiss');await t.panel('pause').waitFor();await t.act('resume');
}
async function snap(t,pixels=true){
 return t.p.evaluate(async pixels=>{
  const q=globalThis.coastReview.board,l=q.game.level,canvas=q.base,c=q.base.getContext('2d');
  q.draw(0);
  const m=c.getTransform(),r=q.canvas.getBoundingClientRect(),p=(x,y)=>[r.left+q.dx+x*q.zoom,r.top+q.dy+y*q.zoom];
  const exposed=(x,y)=>{const [a,b]=p(x,y),n=document.elementFromPoint(a,b);return n&&!n.closest('#commands')};
  const base={id:l.id,zoom:q.zoom,camera:[q.dx,q.dy,r.x,r.y,r.width,r.height],height:l.height,paths:l.routes.map(r=>r.samples.map(p=>[p.x,p.y])),
   pads:l.pads.map(({x,y})=>p(x,y)),ports:q.ports.map(g=>({x:g.x,y:g.y,end:[g.end.x,g.end.y],visible:!!exposed(g.end.x,g.end.y)})),
   contrast:q.contrast,reduce:!q.motion,exposed:Math.floor(Math.min(...[...document.querySelectorAll('#commands button')].filter(x=>x.offsetHeight).map(n=>n.getBoundingClientRect().top))-(r.top+q.dy+l.height*q.zoom))};
  if(!pixels)return base;
  const h=Math.min(canvas.height,Math.floor(m.f+m.d*l.height));
  const hash=async y=>{
   const a=c.getImageData(0,0,canvas.width,y).data;
   return [...new Uint8Array(await crypto.subtle.digest('SHA-256',a))]
    .map(v=>v.toString(16).padStart(2,'0')).join('')
  };
  base.artHash=await hash(h);
  base.faces=q.ports.map(g=>{
   // Use a tiny architecture-union raster strictly as a QA stencil, not
   // production. Erode before comparing to ignore clip anti-aliasing.
   const size=130,probe=document.createElement('canvas');probe.width=probe.height=size;
   const z=probe.getContext('2d'),x=Math.round(m.e+m.a*g.x)-size/2,y=Math.round(m.f+m.d*g.y)-size/2;
   z.setTransform(m.a,0,0,m.d,m.e-x,m.f-y);
   for(const p of g.pieces)z.fill(p);
   const mask=z.getImageData(0,0,size,size).data;
   const img=c.getImageData(x,y,size,size).data;
   const face=[];
   // Visit every backing pixel; a 2px stride can discard most of a
   // compact painted Bell's eligible interior without testing its color.
   for(let j=3;j<size-3;j++)for(let k=3;k<size-3;k++){
    if(k+x<0||k+x>=canvas.width||j+y<0||j+y>=canvas.height)continue;
    const n=j*size+k;if([-2,0,2,2*size,-2*size].every(d=>mask[(n+d)*4+3]>254))
      face.push([img[n*4],img[n*4+1],img[n*4+2]])
   }
   return {box:[x,y,size,size],registered:[g.x,g.y,g.sx,g.sy],face}
  });
  return base;
 },pixels);
}
async function timings(t){
 return t.p.evaluate(()=>{
  const r=globalThis.coastReview.board,c=r.base.getContext('2d'),warm=[],cold=[];
  const sample=(n,arr,invalidate)=>{
   for(let i=0;i<n;i++){
    if(invalidate)r.backgroundKey=null;
    const started=performance.now();r.draw(0);c.getImageData(0,0,1,1);arr.push(performance.now()-started)
   }
  };
  sample(8,[],false);sample(24,warm,false);sample(8,cold,true);
  const percentile=(rows,p)=>rows.toSorted((a,b)=>a-b)[Math.ceil(rows.length*p)-1];
  return {warmP95:percentile(warm,.95),staticMedian:percentile(cold,.5),staticWorst:Math.max(...cold)}
 })
}
const parity=q=>[q.id,q.zoom,q.camera,q.height,q.paths,q.pads,q.ports];
function paintMatch(normal,contrast,label,build){
 assert.equal(normal.faces.length,contrast.faces.length,label+' '+build+' Bell count');
 return normal.faces.map(({face,box,registered},i)=>{
  const high=contrast.faces[i],v=high.face;
  const info=JSON.stringify({label,build,gate:i,box,registered,zoom:normal.zoom,
   camera:normal.camera,normalPixels:face.length,contrastPixels:v.length});
  assert.deepEqual(high.box,box,'Bell probe drift '+info);
  assert.equal(face.length,v.length,'Bell stencil parity '+info);
  assert(face.length>20,'actual protected stencil pixels '+info);
  let same=0;
  for(const [p,j] of face.map((p,j)=>[p,j])){
   if(p.every((a,c)=>Math.abs(a-v[j][c])<=3))same++;
  }
  return same/face.length
 });
}
async function atlas(l,key,w,h){
 let t,prior;const label=key+'-'+String(l.ordinal).padStart(2,'0');
 const x=await contextFor(browser,{width:w,height:h}),y=await contextFor(browser,{width:w,height:h});
 try{
  [t,prior]=await Promise.all([watchPage(x,b.url,label),watchPage(y,a.url,label+'-baseline')]);
  for(const u of [t,prior])await u.unlock(l.id);
  await Promise.all([loadFromHome(t,expected),loadFromHome(prior,previous)]);
  const old=await snap(prior),normal=await snap(t);
  assert.equal(normal.artHash,old.artHash,'entire normal painted map inside art bounds');
  assert.deepEqual(parity(normal),parity(old),'no geometry changes from sealed baseline');
  if(w<h)assert(normal.ports.every(q=>q.visible));
  await shot(prior.p,label+'-previous-normal');
  await shot(t.p,label+'-normal');
  await t.act('trayOpen');const open=await snap(t,false);
  assert.deepEqual(parity(open),parity(normal),'towers do not shift camera or hitboxes');
  await shot(t.p,label+'-normal-open');
  await t.act('trayClose');
  await Promise.all([prefs(t,['contrast']),prefs(prior,['contrast'])]);
  const high=await snap(t),oldHigh=await snap(prior);
  assert(high.contrast&&oldHigh.contrast);
  assert.deepEqual(parity(high),parity(normal));
  // Preserve actual pixels even when the stencil floor or survival fails.
  await shot(prior.p,label+'-previous-contrast');
  await shot(t.p,label+'-contrast');
  const survival=paintMatch(normal,high,label+' '+l.name,'candidate');
  const oldSurvival=paintMatch(old,oldHigh,label+' '+l.name,'released');
  const protectedPixels=normal.faces.map(q=>q.face.length),releasedPixels=old.faces.map(q=>q.face.length);
  const stencil={map:l.name,label,protectedPixels,releasedPixels,survival,oldSurvival};
  assert(survival.every(v=>v>.985),'dark ink still changes registered Bell architecture '+JSON.stringify(stencil));
  await t.act('trayOpen');assert.deepEqual(parity(await snap(t,false)),parity(normal));
  await shot(t.p,label+'-contrast-open');
  let pace;
  if(process.env.KELP_VISUAL_PERF==='1'&&[7,16,24].includes(l.ordinal)){
   const before=await timings(prior),after=await timings(t);pace={before,after};
   assert(after.warmP95<=before.warmP95*1.3+2,'warm render penalty before/after '+JSON.stringify(pace));
   assert(after.staticMedian<=before.staticMedian*1.6+6,'static raster penalty before/after '+JSON.stringify(pace));
  }
  t.noErrors();prior.noErrors();
  return {...stencil,exposed:normal.exposed,bells:normal.ports.length,pace,worker:expected}
 }catch(e){
  console.error('Coast atlas failure '+JSON.stringify({label,map:l.name,engine,w,h,expected,previous,error:String(e)}));
  if(t)await shot(t.p,label+'-FAILED').catch(()=>{});
  if(prior)await shot(prior.p,label+'-previous-FAILED').catch(()=>{});
  throw e
 }finally{await x.close();await y.close()}
}
function contactState(id){
 const g=new Game(id,undefined,'classic',{revision:normalScore('classic')});
 g.s.runId='coast-visual-contact-'+id;
 const hits=[],prev=[];g.emit=e=>{if(e.kind==='leak')hits.push({x:e.x,y:e.y,life:g.s.life,tick:g.s.tick})};
 assert(g.start());
 while(!hits.length&&g.s.mode==='sail'){prev.push(structuredClone(g.s));g.step()}
 assert(hits.length&&prev.length>18);
 return {s:prev.at(-18),expectedHit:hits[0]}
}
async function contactCase(l,key,w,h,reduced){
 const label=key+'-'+l.ordinal+(reduced?'-reduced':'-motion');
 const c=await contextFor(browser,{width:w,height:h});
 try{
  const t=await watchPage(c,b.url,label),{s,expectedHit}=contactState(l.id);
  await t.offlineReady();await c.setOffline(true);
  // Model reached with real empty-defense start, not by pushing an actor
  // past the frame. Actual last 17 ticks run at normal game speed by tap.
  await loadWatch(t,s,{contrast:true,reduced,speed:1,autoNext:false,pauseEdit:false});
  await loadFromHome(t,expected);await t.panel('pause').waitFor();
  await shot(t.p,label+'-before');
  await t.act('resume');await t.p.waitForFunction(()=>globalThis.coastReview.hit,null,{timeout:6500});
  const got=await t.p.evaluate(()=>globalThis.coastReview.hit);
  const look=await snap(t,false);
  assert.deepEqual([got.x,got.y,got.tick,got.life],[expectedHit.x,expectedHit.y,expectedHit.tick,expectedHit.life]);
  assert.deepEqual(got.port,[got.x,got.y]);
  assert(got.mask&&got.effect&&look.contrast&&look.reduce===reduced);
  await shot(t.p,label+'-contact');
  t.noErrors();return {label,map:l.name,got,worker:expected}
 }finally{await c.close()}
}
try{
 for(const key of profiles){
  const [w,h]=sizes[key]||[];
  assert(w&&h,'known CSS profile '+key);
  for(const l of maps){
   if(mode==='contacts'){
    if(!wanted&&![6,8,16,20,22,23,24].includes(l.ordinal))continue;
    for(const less of [false,true]){const row=await contactCase(l,key,w,h,less);rows.push(row);console.log(JSON.stringify(row))}
   }else{const row=await atlas(l,key,w,h);rows.push(row);console.log(JSON.stringify(row))}
  }
 }
}finally{
 await writeFile(join(evidence,'observations.json'),JSON.stringify({engine,mode,expected,previous,rows},null,2));
 await browser.close();a.server.close();b.server.close()
}
