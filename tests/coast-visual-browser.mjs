import assert from 'node:assert/strict';
import {copyFile,mkdir,writeFile} from 'node:fs/promises';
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
const [a,b]=await Promise.all([serve(0,pinned),serve(0)]),browser=await launch(engine),rows=[],failures=[];
const rawProfiles=new Set();
const resultsBasename=label=>join(evidence,label+'.png');
const shot=(p,label)=>p.screenshot({path:resultsBasename(label),animations:'disabled'});
async function hook(p){
 await p.evaluate(async()=>{
  const {Board}=await import('./board.js'),{WIDTH}=await import('./routes.js');
  const bind=Board.prototype.bind,emit=Board.prototype.emit;
  const state=globalThis.coastReview={hit:null,width:WIDTH};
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
 const p=t.p,c=p.context(),diagnose=process.env.KELP_VISUAL_SETUP_DIAGNOSTICS==='1',requests=[];
 const failed=r=>{
  if(requests.length>=32)return;
  const u=new URL(r.url());
  if(u.origin!==new URL(p.url()).origin)return;
  requests.push({path:u.pathname,error:r.failure()?.errorText});
 };
 if(diagnose)c.on('requestfailed',failed);
 try{await t.offlineReady()}
 catch(e){
  if(diagnose){
   let diagnostic,timer;
   try{
    diagnostic=await Promise.race([p.evaluate(async()=>{
     const sw=navigator.serviceWorker,local=window.harbor?.status?.(),s=w=>w&&({state:w.state,path:new URL(w.scriptURL).pathname});
     const registration=await sw?.getRegistration();
     return {cached:local?.cached??null,update:local?.update??null,online:navigator.onLine,
      controller:s(sw?.controller),active:s(registration?.active),waiting:s(registration?.waiting),installing:s(registration?.installing),
      caches:await Promise.all((await caches.keys()).map(async key=>({key,resources:(await (await caches.open(key)).keys()).length})))};
    }),new Promise(done=>{timer=setTimeout(()=>done({diagnosticTimeout:true}),1600)})]);
   }catch(x){diagnostic={error:String(x)}}finally{clearTimeout(timer)}
   const receipt={seal,label:t.label,diagnostic,requests};
   await writeFile(join(evidence,t.label+'-offline-ready-FAILED.json'),JSON.stringify(receipt,null,2)).catch(()=>{});
   console.error('Initial isolated offline setup '+JSON.stringify(receipt));
  }
  throw e
 }finally{if(diagnose)c.off('requestfailed',failed)}
 await c.setOffline(true);
 await assertWorker(t,seal);
 await hook(t.p);await t.act('go');
 await t.p.waitForFunction(()=>globalThis.coastReview?.board?.bg&&document.querySelector('#seabed').hidden);
 if(await t.button('trayClose').count())await t.act('trayClose');
 await t.p.locator('#towerTray').waitFor({state:'hidden'});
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
   const commands=document.querySelector('#commands'),pointing=!!document.querySelector('#stage.pointing');
   const tray=commands.querySelector('#towerTray[data-open=true][data-placing=false][data-selecting=false][data-previewing=false]:not([hidden])');
   const style=tray&&getComputedStyle(tray),ordinary=commands.dataset.view==='open'&&!pointing&&
    !!style&&style.display!=='none'&&style.visibility==='visible'&&Number(style.opacity)>0&&style.pointerEvents!=='none';
   const rosterHit=n=>!!ordinary&&!!n&&tray.contains(n);
   const padAccess=[...document.querySelectorAll('#posts button[data-do="site"]')].map(b=>{
    const r=b.getBoundingClientRect(),n=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {id:b.dataset.id,rect:[r.x,r.y,r.width,r.height],hit:b.contains(n),roster:rosterHit(n),
     blocker:n?.closest('#commands > *')?.id||n?.id||n?.tagName||null}
   });
   const bellAccess=q.ports.map(g=>{
    const n=document.elementFromPoint(...p(g.end.x,g.end.y));
    return {roster:rosterHit(n),blocker:n?.closest('#commands > *')?.id||n?.id||n?.tagName||null}
   });
   const rosterStyle={background:style?.backgroundImage,color:style?.backgroundColor};
   const base={ordinary,pointing,rosterStyle,padAccess,bellAccess,id:l.id,zoom:q.zoom,dpr:q.dpr,camera:[q.dx,q.dy,r.x,r.y,r.width,r.height],height:l.height,paths:l.routes.map(r=>r.samples.map(p=>[p.x,p.y])),
   pads:l.pads.map(({x,y})=>p(x,y)),ports:q.ports.map(g=>({x:g.x,y:g.y,end:[g.end.x,g.end.y],visible:!!exposed(g.end.x,g.end.y),roster:!!document.elementFromPoint(...p(g.end.x,g.end.y))?.closest('#towerTray:not([hidden])')})),
   contrast:q.contrast,reduce:!q.motion,exposed:Math.floor(Math.min(...[...document.querySelectorAll('#commands button')].filter(x=>x.offsetHeight).map(n=>n.getBoundingClientRect().top))-(r.top+q.dy+l.height*q.zoom))};
  if(!pixels)return base;
  const h=Math.min(canvas.height,Math.floor(m.f+m.d*l.height));
  const hash=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))]
    .map(v=>v.toString(16).padStart(2,'0')).join('');
  const art=c.getImageData(0,0,canvas.width,h).data;
  base.artHash=await hash(art);
  base.artBounds=[0,0,canvas.width,h];
  // All 24 atlas scenes use the direct authored painting draw. Refuse to
  // silently use a different source transform if future maps need one.
  if(!l.portrait||l.transform||!q.bg)throw Error('No exact bare-paint reference for '+l.name);
  const layer=(alpha=true)=>{
   const p=document.createElement('canvas');p.width=canvas.width;p.height=h;
   const g=p.getContext('2d',{alpha});g.setTransform(m);return g
  };
  const solid=layer();
  for(const g of q.ports)for(const shape of g.pieces)solid.fill(shape);
  const bare=layer(false);
  bare.imageSmoothingEnabled=c.imageSmoothingEnabled;bare.imageSmoothingQuality=c.imageSmoothingQuality;
  bare.drawImage(q.bg,0,0,globalThis.coastReview.width,l.height);
  base.authoredHash=await hash(bare.getImageData(0,0,canvas.width,h).data);
  // Preserve exact normal paint/cues outside the actual nonzero,
  // anti-aliased Bell union. Inside it, both modes are separately checked
  // against bare artwork with the unchanged eroded-stencil threshold.
  const alpha=solid.getImageData(0,0,canvas.width,h).data;
  let scope=0;
  for(let i=3;i<alpha.length;i+=4)if(alpha[i]){
   scope++;art[i-3]=art[i-2]=art[i-1]=art[i]=0
  }
  base.outsideBellHash=await hash(art);
  base.bellScope=scope;
  base.faces=q.ports.map(g=>{
   // Use a tiny architecture-union raster strictly as a QA stencil, not
   // production. Erode before comparing to ignore clip anti-aliasing.
   const size=130,probe=document.createElement('canvas');probe.width=probe.height=size;
   const z=probe.getContext('2d'),x=Math.round(m.e+m.a*g.x)-size/2,y=Math.round(m.f+m.d*g.y)-size/2;
   z.setTransform(m.a,0,0,m.d,m.e-x,m.f-y);
   for(const p of g.pieces)z.fill(p);
   const mask=z.getImageData(0,0,size,size).data;
   const img=c.getImageData(x,y,size,size).data,paint=bare.getImageData(x,y,size,size).data;
   const face=[],authored=[],points=[];
   // Visit every backing pixel; a 2px stride can discard most of a
   // compact painted Bell's eligible interior without testing its color.
   for(let j=3;j<size-3;j++)for(let k=3;k<size-3;k++){
    if(k+x<0||k+x>=canvas.width||j+y<0||j+y>=canvas.height)continue;
    const n=j*size+k;if([-2,0,2,2*size,-2*size].every(d=>mask[(n+d)*4+3]>254)){
     if(j+y>=h)throw Error('Bell stencil outside authored paint: '+l.name);
     face.push([img[n*4],img[n*4+1],img[n*4+2]]);
     authored.push([paint[n*4],paint[n*4+1],paint[n*4+2]]);
     points.push([x+k,y+j])
    }
   }
   return {box:[x,y,size,size],registered:[g.x,g.y,g.sx,g.sy],face,authored,points}
  });
  return base;
 },pixels);
}
async function baseEvidence(t,label,previous=false){
 const pair=await t.p.evaluate(()=>{
  const q=globalThis.coastReview.board,c=q.base.getContext('2d'),mask=document.createElement('canvas');
  mask.width=q.base.width;mask.height=q.base.height;
  const brush=mask.getContext('2d');brush.setTransform(c.getTransform());
  for(const gate of q.ports)for(const shape of gate.pieces)brush.fill(shape);
  return {staticBoard:q.base.toDataURL('image/png'),bellUnion:mask.toDataURL('image/png')}
 });
 for(const [name,url] of Object.entries(pair))
  await writeFile(join(evidence,label+(previous?'-previous-':'-')+name+'-FAILED.png'),Buffer.from(url.split(',')[1],'base64'));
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
const geometry=q=>[q.id,q.zoom,q.dpr,q.camera,q.height,q.paths,q.pads,q.ports.map(({x,y,end})=>({x,y,end})),
 q.padAccess.map(({id,rect})=>({id,rect}))];
function closedRoster(s,title){
 assert(!s.ordinary&&!s.pointing,title+' must be the closed, ordinary board');
 assert(s.ports.every(q=>q.visible&&!q.roster),title+' closed Bell contact must be exposed');
 assert.equal(s.padAccess.length,s.pads.length,title+' each registered pad needs a target');
 assert(s.padAccess.every(q=>q.hit&&!q.roster),title+' every closed pad must be natively exposed: '+JSON.stringify(s.padAccess.filter(q=>!q.hit)));
}
function rosterOverlay(closed,open,title){
 assert.deepEqual(geometry(open),geometry(closed),title+' must not move camera, routes, Bell or pad hitboxes');
 assert(open.ordinary&&!open.pointing,title+' must be an actual visible ordinary roster, not placement or pointing');
 // Standard portrait uses translucent background; the existing high
 // contrast mode has an intentionally solid panel for legible text.
 if(!open.contrast)assert.match(open.rosterStyle.background,/rgba\([^)]*,\s*0?\.\d+\)/,title+' ordinary panel retains translucent paint');
 assert(open.ports.every((q,i)=>q.visible||q.roster&&open.bellAccess[i].roster),
  title+' an occluded Bell must actually be hit by the open roster, not another UI: '+JSON.stringify(open.bellAccess));
 assert(open.padAccess.every(q=>q.hit||q.roster),title+' any covered pad must actually be hit by the open roster: '+JSON.stringify(open.padAccess));
}
async function toggleRoster(t,closed,label){
 await t.act('trayOpen');const open=await snap(t,false);
 await shot(t.p,label+'-open');rosterOverlay(closed,open,label);
 await t.act('trayClose');await t.p.locator('#towerTray').waitFor({state:'hidden'});
 const restored=await snap(t,false);
 closedRoster(restored,label+' restored by native Hide');
 assert.deepEqual(parity(restored),parity(closed),label+' native Hide restores Bell and exact board parity');
 assert.deepEqual(geometry(restored),geometry(closed),label+' native Hide restores pad hitboxes');
 await shot(t.p,label+'-restored');
 return {coveredBells:open.ports.filter(q=>!q.visible).length,coveredPads:open.padAccess.filter(q=>!q.hit).length,
  allPadsRestored:restored.padAccess.length};
}
function paintMatch(probe,reference,label,build,bare=false){
 assert.equal(probe.faces.length,reference.faces.length,label+' '+build+' Bell count');
 return probe.faces.map(({face,box,registered,points},i)=>{
  const target=reference.faces[i],v=bare?target.authored:target.face;
  const info=JSON.stringify({label,build,gate:i,box,registered,zoom:probe.zoom,
   camera:probe.camera,actualPixels:face.length,referencePixels:v.length});
  assert.deepEqual(target.box,box,'Bell probe drift '+info);
  assert.deepEqual(target.points,points,'Bell stencil parity '+info);
  assert(face.length>20,'actual protected stencil pixels '+info);
  let missed=0;const mismatch=[];
  for(const [j,rgb] of face.entries()){
   if(rgb.some((c,k)=>Math.abs(c-v[j][k])>3)){
    missed++;
    if(mismatch.length<60)mismatch.push({backing:points[j],screen:[
      probe.camera[2]+points[j][0]/probe.dpr,probe.camera[3]+points[j][1]/probe.dpr],
      actual:rgb,reference:v[j]})
   }
  }
  return {survival:1-missed/face.length,missed,mismatch}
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
  await shot(prior.p,label+'-previous-normal');
  await shot(t.p,label+'-normal');
  assert.equal(normal.authoredHash,old.authoredHash,'unchanged authored painting inside art bounds');
  assert.equal(normal.bellScope,old.bellScope,'same exact Bell paint scope');
  const outsideEqual=normal.outsideBellHash===old.outsideBellHash;
   if(!outsideEqual&&!rawProfiles.has(key)){
    rawProfiles.add(key);
    await Promise.all([baseEvidence(t,label),baseEvidence(prior,label,true)]);
   }
  assert.deepEqual(parity(normal),parity(old),'no geometry changes from sealed baseline');
   closedRoster(normal,label+' closed normal');
   const normalRoster=await toggleRoster(t,normal,label+'-normal');
  await Promise.all([prefs(t,['contrast']),prefs(prior,['contrast'])]);
  const high=await snap(t),oldHigh=await snap(prior);
  assert(high.contrast&&oldHigh.contrast);
   closedRoster(high,label+' closed high contrast');
   assert.deepEqual(parity(high),parity(normal),label+' closed contrast preserves visible contact and geometry');
   assert.deepEqual(geometry(high),geometry(normal),label+' closed contrast preserves pad targets');
  // Preserve actual pixels even when the stencil floor or survival fails.
  await shot(prior.p,label+'-previous-contrast');
  await shot(t.p,label+'-contrast');
  const title=label+' '+l.name;
  const normalArt=paintMatch(normal,normal,title,'normal vs authored paint',true);
  const contrastArt=paintMatch(high,normal,title,'contrast vs authored paint',true);
  const modeParity=paintMatch(high,normal,title,'contrast vs normal');
  const priorArt=paintMatch(oldHigh,old,title,'previous contrast vs authored paint',true);
  const priorModes=paintMatch(oldHigh,old,title,'previous contrast vs normal');
  const protectedPixels=normal.faces.map(q=>q.face.length),releasedPixels=old.faces.map(q=>q.face.length);
  const score=rows=>rows.map(q=>q.survival);
  const stencil={map:l.name,label,protectedPixels,releasedPixels,bellScope:normal.bellScope,artBounds:normal.artBounds,
   normalSurvival:score(normalArt),survival:score(contrastArt),modeParity:score(modeParity),
   oldSurvival:score(priorModes),oldArt:score(priorArt),
   hashes:{normal:normal.artHash,previousNormal:old.artHash,authored:normal.authoredHash,outsideBell:normal.outsideBellHash}};
  if(!outsideEqual||![normalArt,contrastArt,modeParity].flat().every(q=>q.survival>.985)){
   await writeFile(join(evidence,label+'-FAILED-pixels.json'),JSON.stringify({stencil,outsideEqual,priorOutside:old.outsideBellHash,normalArt,contrastArt,modeParity,priorArt},null,2));
    assert.equal(normal.outsideBellHash,old.outsideBellHash,'normal paint and route cues pixel-identical outside Bell solids');
   assert.fail('route cues still change registered Bell architecture '+JSON.stringify(stencil))
  }
  // Positive control: the released Slackwater image in Chrome at this
  // size must visibly fail the same strict gate; do not certify a no-op.
  if(label==='390-03')assert(priorArt.some(q=>q.survival<.9),'released contrast defect not detected');
   const contrastRoster=await toggleRoster(t,high,label+'-contrast');
  let pace;
  if(process.env.KELP_VISUAL_PERF==='1'&&[7,16,24].includes(l.ordinal)){
   const before=await timings(prior),after=await timings(t);pace={before,after};
   assert(after.warmP95<=before.warmP95*1.3+2,'warm render penalty before/after '+JSON.stringify(pace));
   assert(after.staticMedian<=before.staticMedian*1.6+6,'static raster penalty before/after '+JSON.stringify(pace));
  }
  t.noErrors();prior.noErrors();
  return {...stencil,exposed:normal.exposed,bells:normal.ports.length,pace,worker:expected,roster:{normal:normalRoster,contrast:contrastRoster}}
 }catch(e){
  console.error('Coast atlas failure '+JSON.stringify({label,map:l.name,engine,w,h,expected,previous,error:String(e)}));
  if(t)await shot(t.p,label+'-FAILED').catch(()=>{});
  if(prior)await shot(prior.p,label+'-previous-FAILED').catch(()=>{});
  // Keep the original pre-toggle pixels for comparison after a failure.
  for(const prefix of ['','-previous']){
   const source=resultsBasename(label+prefix+'-normal');
   await copyFile(source,resultsBasename(label+prefix+'-normal-FAILED')).catch(()=>{})
  }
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
   }else{
    try{const row=await atlas(l,key,w,h);rows.push(row);console.log(JSON.stringify(row))}
    catch(e){
     failures.push({label:key+'-'+String(l.ordinal).padStart(2,'0'),map:l.name,id:l.id,w,h,engine,expected,previous,
      error:String(e),actual:e.actual,expectedValue:e.expected});
    }
   }
  }
 }
}finally{
 await writeFile(join(evidence,'observations.json'),JSON.stringify({engine,mode,expected,previous,rows},null,2));
 if(mode==='atlas')await writeFile(join(evidence,'failures.json'),JSON.stringify({engine,mode,expected,previous,failures},null,2));
 await browser.close();a.server.close();b.server.close()
}
if(mode==='atlas'){
 assert.equal(rows.length+failures.length,profiles.length*maps.length,'every independent map/profile was attempted');
 assert.equal(failures.length,0,'one or more strict atlas cases failed; see failures.json and matched native frames')
}
