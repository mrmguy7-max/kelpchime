import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {paidPlan,ramCases,site} from './ram-fixed-paint-fixture.mjs';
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
async function inspectBoard(p,spec){
 await p.evaluate(async ({tick,site})=>{
  const {Board}=await import('./board.js');
  const {bind,emit,draw}=Board.prototype;
  const q=window.ramPaintQA={board:null,event:null,frames:[],paint:[],startedAt:null};
  Board.prototype.bind=function(...args){q.board=this;return bind.apply(this,args)};
  Board.prototype.emit=function(e){
   if(e.kind==='sail'){q.startedAt=performance.now();q.event=null;}
   if(e.kind==='surge'&&e.index===site&&e.changes.length&&this.game.s.tick===tick)
    q.event={tick,elapsed:performance.now()-q.startedAt,grade:e.grade,meet:e.meet||null,victim:e.victim??null,
      start:e.start,end:e.end,changes:structuredClone(e.changes)};
   return emit.call(this,e)
  };
  Board.prototype.draw=function(...args){
   const started=performance.now(),result=draw.apply(this,args),duration=performance.now()-started;
   if(!q.event||this.game.s.tick>tick+8)return result;
   q.paint.push(duration);
   // Match the real effect by first actual victim and unchanged lane progress.
   const matching=e=>e.kind==='surge'&&e.index===site
    &&e.changes?.[0]?.id===q.event.changes[0].id&&e.changes[0].d===q.event.changes[0].d;
   const fx=this.effects.find(matching),limits=[0,.047,.125];
   if(fx&&q.frames.length<3&&fx.age>=limits[q.frames.length]){
    const t=this.ctx.getTransform();
    q.frames.push({age:fx.age,grade:fx.grade,yaw:fx.pose.yaw,pivot:fx.pose.p,from:fx.from,
     zoom:this.zoom,offsets:[this.dx,this.dy],dpr:this.dpr,motion:this.motion,contrast:this.contrast,
     atTick:this.game.s.tick,transform:[t.a,t.b,t.c,t.d,t.e,t.f],image:this.canvas.toDataURL('image/png')});
   }
   return result
  };
 },{tick:spec.tick,site})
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
  await inspectBoard(t.p,spec);await t.act('go');
  await t.p.locator('#seabed').waitFor({state:'hidden'});
  assert.match(await t.p.locator('#hud h2').innerText(),/Stormwall/);
  assert.match(await t.button('start').innerText(),/wave 30/i);
  await bearing(t,spec.angle,source.name);
  await t.p.screenshot({path:join(output,label+'-heading.png')});
  // Deselect any tower inspector before the native launch button.
  await t.site(site+1);
  await t.act('start');
  await t.p.waitForFunction(()=>window.ramPaintQA.frames.length===3,null,{timeout:26000});
  const q=await t.p.evaluate(()=>{const {event,frames,paint,board}=window.ramPaintQA;
   return {event,frames,paint,view:board.canvas.getBoundingClientRect().toJSON()}
  });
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
  }}finally{await browser.close()}
 }
}finally{
 for(const {server} of sources){server.closeAllConnections();await new Promise(done=>server.close(done))}
}
