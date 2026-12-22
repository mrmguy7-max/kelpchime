import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,options,compact,phone,desktop,watchPage} from './ui.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {KEY,LogBook} from '../docs/storage.js';
import {orders} from './plans.mjs';
import {initial,memory,id as keelId,mode as keelMode} from './score-keel-fixture.mjs';

const events={
 crownB:['crownCrack'],
 skiffB:['skiffSignal','skiffSlap'],
 mantisB:['mantisPulse'],
 unmooredB:['weakPoint','weakPointTell','undertowTell','undertowLunge'],
 keelMax:['crest']
};
const endings=[[3,'crownB'],[7,'skiffB'],[11,'mantisB'],[17,'unmooredB'],[keelId,'keelMax']];
const through=process.argv.slice(2);
const filter=through.length?endings.filter(([,k])=>through.includes(k)):endings;
assert(filter.length);
const mode=process.env.LATE_MODE||'tempest';
const profile=process.env.LATE_VIEW||'phone';
const size={compact,phone,desktop}[profile];
const still=process.env.LATE_REDUCED==='1';
const shots=process.env.LATE_RESULTS||'test-results/strong-motion';
const targeted=process.env.LATE_TARGETED==='1', pace=+(process.env.LATE_SPEED||2);
await mkdir(shots,{recursive:true});
let server,b;
const results=[];
function earned(id){
 const disk=memory(),g=new Game(id,()=>{},mode,{revision:2});
 const q=id===17?orders(id,mode,['B7 k5 B8 P2 A4 h3 e1 k6',2]):orders(id,mode);
 while(g.s.wave+1<g.level.waves.length){
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}
  assert(g.start());while(g.s.mode==='sail')g.step();assert.equal(g.s.mode,'plan')
 }
 disk.setItem(KEY,JSON.stringify({schema:3,selected:mode,scoreRevision:2,prefs:{muted:true,speed:pace,autoNext:false,
   pauseEdit:false,reduced:still,contrast:still},charts:{[mode]:{extended:{last:id,
   stars:levels.map(l=>l.ordinal<levels[id].ordinal?3:0),probes:{},passage:{version:1,through:null}}}}}));
 const book=new LogBook(disk);
 assert(book.checkpoint(g));
 return {disk,g,mode}
}
async function trace(p,key){
 await p.evaluate(async ({key,targeted})=>{
  const {Board}=await import('./board.js'),{signals}=await import('./late-art.js');
  const stamp=window.lateProof={events:[],frames:[],nodes:{},mount:{},s:0,pictures:{},positions:[],guide:[],photos:{}};
  const prevDraw=Board.prototype.draw,prevEmit=Board.prototype.emit,img=CanvasRenderingContext2D.prototype.drawImage;
  const identify=u=>u?.src?.match(/\/assets\/late\/([a-zA-Z]+)\.webp(?:\?|$)/)?.[1];
  CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    const art=identify(image);
    if(art&&this.canvas.id==='board')stamp.pictures[art]=(stamp.pictures[art]||0)+1;
    return Reflect.apply(img,this,[image,...args])
  };
  Board.prototype.emit=function(e){
   if(['crownCrack','skiffSignal','skiffSlap','mantisPulse','weakPoint','weakPointTell','undertowTell','undertowLunge','crest','leak','won'].includes(e.kind))
    stamp.events.push({kind:e.kind,tick:this.game.s.tick,outlet:e.outlet,phase:e.phase,slot:e.slot,
      gate:e.gate,count:e.recipients?.length,hatchlings:e.hatchlings,due:e.due,first:e.kind==='skiffSlap'?this.game.s.serial+1:undefined});
   return Reflect.apply(prevEmit,this,[e])
  };
  Board.prototype.draw=function(dt,...args){
   const now=performance.now(),out=Reflect.apply(prevDraw,this,[dt,...args]),g=this.game;
   if(g.s.mode!=='sail'||!dt)return out;
   stamp.frames.push(performance.now()-now);
   const s=g.s,e=s.enemies.find(v=>v.kind===key);
   if(e&&stamp.pictures[key]){
    const p=this.swim.sample(e.id),d=g.level.routes[e.lane].length-e.d;
    const snap=(name,meta={})=>{
      if(!stamp.photos[name])stamp.photos[name]={tick:s.tick,...meta,frame:this.canvas.toDataURL('image/png')}
    };
    if(targeted&&key==='skiffB'){
      const slap=stamp.events.find(q=>q.kind==='skiffSlap');
      if(slap){
        const gatePixels=()=>{
          const q=g.level.routes[slap.gate].samples[12],pad=(v,hi)=>Math.min(hi,Math.max(12,v));
          const unit=this.zoom*this.dpr,cx=Math.round(this.dx*this.dpr+pad(q.x,408)*unit);
          const cy=Math.round(this.dy*this.dpr+Math.max(12,q.y)*unit),d=Math.floor(unit*5);
          const bits=this.ctx.getImageData(cx-d,cy-d,d*2+1,d*2+1).data;
          let solid=0,letter=0;
          for(let i=0;i<bits.length;i+=4){
            if(bits[i]===7&&bits[i+1]===39&&bits[i+2]===64)solid++;
            if(bits[i]>=245&&bits[i+1]>=225&&bits[i+2]>=175&&bits[i+2]<=210)letter++
          }
          return {solid,letter,total:bits.length/4}
        };
        for(const gap of [0,4,7])if(s.tick-slap.tick>=gap&&!stamp.photos['arm-'+gap])
          snap('arm-'+gap,{deltaTicks:s.tick-slap.tick,badge:gatePixels()});
        const first=s.enemies.find(q=>q.id===slap.first&&q.lane===slap.gate&&q.d<=36);
        if(first&&!stamp.photos['gate-with-actual-first-escort'])
          snap('gate-with-actual-first-escort',{lane:first.lane,entity:first.id,kind:first.kind,badge:gatePixels()});
      }
    }
    if(targeted&&key==='mantisB'&&e.d>145){
     const pulse=stamp.events.findLast(q=>q.kind==='mantisPulse');
     const peer=s.enemies.find(q=>q!==e&&q.mantisUntil>s.tick&&this.swim.sample(q.id)&&
       Math.hypot(this.swim.sample(q.id).x-p.x,this.swim.sample(q.id).y-p.y)<27);
     if(pulse&&s.tick-pulse.tick<=10&&peer){
       const r=this.swim.sample(peer.id);
       snap('midlane-buffed-overlap',{bossDistance:e.d,peer:peer.kind,peerId:peer.id,
         centerDistance:Math.hypot(r.x-p.x,r.y-p.y),pulseTick:pulse.tick});
     }
    }
    if(targeted&&key==='unmooredB'&&d<47)snap('bell-approach',{remaining:d});
    if(p&&s.tick%3===0)stamp.positions.push({tick:s.tick,lane:e.lane,x:p.x,y:p.y,
      angle:p.angle,d:p.d,gap:d,bell:g.s.bell});
    if(key==='unmooredB'&&e.d>30&&d>95){
     const info=signals(g,e),px=p=>Math.round((this.dx+p.x*this.zoom)*this.dpr),
          py=p=>Math.round((this.dy+p.y*this.zoom)*this.dpr);
     if(!stamp.nodes[info.slot]){
      const readings=info.nodes.map(q=>Array.from(this.ctx.getImageData(px(q),py(q),1,1).data));
      const [r,a,b]=readings[info.slot];
      if(r>224&&a>238&&b>238){
       stamp.nodes[info.slot]={tick:s.tick,readings,next:info.next};
       if(targeted)snap('weak-node-'+info.slot,{next:info.next,pixels:readings})
      }
     }
    }
   }
   return out
  };
 },{key,targeted})
}
async function guide(t,k){
 await t.act('pause');await t.act('guide');await t.act('chapter','[data-id="'+(k.startsWith('keel')?1:2)+'"]');
 const id=k==='keelMax'?'keel':k;
 await t.p.locator('#guideFind').selectOption(id);
 const chosen=t.button('painting','[data-type="'+id+'"]');
 assert.equal(await chosen.evaluate(e=>e===document.activeElement),true);
 await t.act('painting','[data-type="'+id+'"]');
 const img=t.p.locator('.fullPainting img');
 assert.deepEqual(await img.evaluate(async i=>{await i.decode();return [i.naturalWidth,i.naturalHeight]}),[486,324]);
 await t.p.screenshot({path:shots+'/'+profile+'-'+id+'-guide.png',animations:'disabled'});
 await t.act('dismiss');
 if(await t.panel('guide').isVisible())await t.act('dismiss');
 if(await t.panel('pause').isVisible())await t.act('resume')
}
try{
 server=await serve();b=await launch();
 for(const [id,k] of filter){
  const m=k==='keelMax'?keelMode:mode;
  const e=k==='keelMax'?initial(true):earned(id);
  const ctx=await b.newContext({...options(size),deviceScaleFactor:profile==='desktop'?1:3,serviceWorkers:'block',
    reducedMotion:still?'reduce':'no-preference'});
  const t=await watchPage(ctx,server.url,profile+'-'+k);
  await t.p.evaluate(list=>{for(const [key,val]of list)localStorage.setItem(key,val)},[...e.disk.m]);
  await t.p.reload();await t.ready();assert.equal(await t.p.evaluate(()=>navigator.serviceWorker.controller),null);
  await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
  assert.equal(await t.p.locator('#hud h2').textContent(),levels[id].name);
  await trace(t.p,k);await guide(t,k);
  if(k==='keelMax'){
   const keelPost=e.post,wallet=await t.money(),refund=e.g.refund(keelPost);
   await t.issue(['sell',keelPost]);await t.issue(['build',keelPost,'keel']);
   await t.p.waitForFunction(()=>window.lateProof.pictures.keel>0);
   await t.p.screenshot({path:shots+'/'+profile+'-keel-base.png',animations:'disabled'});
   for(const i of [0,1,1])await t.issue(['upgrade',keelPost,i]);
   assert.equal(await t.money(),wallet+refund-825);
  }
  await t.act('start');
  const needed=events[k];
  await t.p.waitForFunction(({needed,k})=>{
    const trace=window.lateProof;
    return trace.pictures[k]>0&&needed.every(kind=>trace.events.some(e=>e.kind===kind))&&
    (k==='keelMax'?new Set(trace.events.filter(e=>e.kind==='crest').map(e=>e.outlet)).size===2:
     k==='unmooredB'?Object.keys(trace.nodes).length===3:trace.positions.length>=6);
  },{needed,k},{timeout:47000});
  await t.p.screenshot({path:shots+'/'+profile+'-'+k+'-motion.png',animations:'disabled'});
  await t.finishWave(true);
  const {events:reported,frames,nodes,pictures,positions,photos}=await t.p.evaluate(()=>window.lateProof);
  if(targeted){
    const required={skiffB:['arm-0','arm-4','arm-7','gate-with-actual-first-escort'],
      mantisB:['midlane-buffed-overlap'],unmooredB:['weak-node-0','weak-node-1','weak-node-2','bell-approach']};
    for(const [label,frame]of Object.entries(photos)){
      await writeFile(shots+'/'+profile+'-'+k+'-'+label+'.png',Buffer.from(frame.frame.split(',')[1],'base64'));
      delete frame.frame
    }
    assert((required[k]||[]).every(q=>photos[q]),'Missing targeted evidence '+k+' '+JSON.stringify(photos));
    if(k==='skiffB')for(const [name,{badge}]of Object.entries(photos)){
      assert(badge.solid>badge.total*.2&&badge.letter>badge.total*.13,
        name+' has no readable painted Gate B: '+JSON.stringify(badge))
    }
  }
  assert.ok(reported.some(e=>e.kind==='won'));assert.ok(frames.length>15&&pictures[k]>12);
  if(k==='crownB')assert.equal(reported.filter(e=>e.kind==='crownCrack'&&e.hatchlings===3).length,2);
  if(k==='skiffB')assert.ok(reported.some(e=>e.kind==='skiffSlap'&&e.gate===1));
  if(k==='mantisB')assert.ok(reported.some(e=>e.kind==='mantisPulse'&&e.count>0));
  if(k==='unmooredB')assert.deepEqual(Object.keys(nodes),['0','1','2']);
  const log=await t.log();
  assert.equal(log.receipt.wave,e.g.level.waves.length);
  t.noErrors();
  const frame=frames.sort((a,b)=>a-b);
  const result={k,profile,reduced:still,map:levels[id].name,wave:log.receipt.wave,
   wins:1,frames:frame.length,p95DrawMs:frame[Math.floor(.95*frame.length)],draws:pictures[k],nodes,
   positions:positions.length,closestBell:Math.min(...positions.map(p=>p.gap)),events:reported,photos};
  results.push(result);console.log(k,levels[id].name,profile,'draws',pictures[k],'frames',frame.length,'p95',result.p95DrawMs,'phase events',reported.length);
  await writeFile(shots+'/'+profile+'-'+(still?'reduced':'normal')+'-'+mode+'.json',JSON.stringify(results,null,2));
  await ctx.close()
 }
}finally{
 await b?.close();server?.server.close()
}
