// Targeted render/integration diagnostics on real 1× clocks; these are
// not physical-device FPS guarantees. Never modify a running game's state.
import assert from 'node:assert/strict';
import {cpus,loadavg} from 'node:os';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {Game} from '../docs/game.js';
import {beasts} from '../docs/catalog.js';
import {journey} from '../docs/navigation.js';
import {levels} from '../docs/levels.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {serve} from '../tools/serve.mjs';
import {registeredPlans} from './registered-plans.mjs';
import {additions,orders} from './plans.mjs';
import {Memory,currentPlans} from './score3-custody-fixture.mjs';
import {launch,options,watchPage} from './ui.mjs';
import {sameState} from './scenario.mjs';

const mode='tempest',revision=3,finale=17,crowded=10;
const bench=process.env.KELP_SCORE3_LIVE_BENCH==='1',tag=process.env.KELP_SCORE3_LIVE_TAG||'';
const rates=(process.env.KELP_SCORE3_LIVE_SPEEDS||'1').split(',').map(Number);
assert(rates.length&&rates.every(n=>[1,3].includes(n)));
const optionsByBoard={
  11:['k1 P2 k7 b5 E3 s6 Q4',2],12:['q4 q2 E6 D5 P1 B3',2],
  13:['e2 A7 P5 k3 E4 s1 H6',2],14:['b8 P5 k7 b2 E4 Q6 P3 k1',3],
  15:['K7 P8 R6 k4 b5 E3 H2 A1',2],16:['k5 A2 Q4 P6 k9 b7 E1 s3 H8',2],
  17:['R7 k5 P8 P2 B4 h3 e6 k1',2]
};
const clone=structuredClone;
const keyFor=(id,free=false)=>runKey(id,mode,free,revision,levels[id].layout);
function buy(g,q){while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}}
function play(g,bell=false){
 assert(g.start());
 let peak=0;
 while(g.s.mode==='sail'){
  if(bell&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?120:57)))assert(g.ring());
  g.step();peak=Math.max(peak,g.s.enemies.length);
  assert(g.s.tick<7500);
 }
 return peak
}
function ranked(id,until){
 const shore=currentPlans[id+'/'+mode];
 const picks=shore?[shore]:[optionsByBoard[id],...registeredPlans(id,mode,2)].filter(Boolean);
 for(const [n,open,bell]of picks){
  const g=new Game(id,undefined,mode,{revision});
  const q=orders(id,mode,[n,open]);
  while(g.s.mode==='plan'&&g.s.wave<until){buy(g,q);play(g,bell);if(g.s.life!==g.maxLife)break}
  if(g.s.life===g.maxLife&&(g.s.mode==='won'||g.s.mode==='plan'&&g.s.wave===until))return {g,q}
 }
 throw Error('No legal earned checkpoint on '+id);
}
function fixture(){
 const store=new Memory(),book=new LogBook(store,false,true);
 assert(book.select(mode,true,revision));
 Object.assign(book.prefs,{muted:true,speed:1,reduced:false,still:false,pauseEdit:false,autoNext:false});
 let carry;
 for(const id of journey){
  assert(book.canPlay(id),'actual prior earned credit '+id);
  const {g,q}=ranked(id,id===finale?49:Infinity);
  g.s.runId=id===crowded?'qa-dense-2CBOMH>':'qa-score3-live-'+id;
  if(id===finale){
   buy(g,q);assert(book.checkpoint(g));book.last=id;assert(book.save());
   const control=Game.restore(g.s);play(control);
   assert.equal(control.s.mode,'won');assert.equal(control.s.life,control.maxLife);
   carry={...(carry||{}),finale:{s:clone(g.s),expected:clone(control.s)}};
  }else{
   assert(book.finish(g));if(id===crowded)carry={rest:q.slice()};
  }
 }
 assert.equal(carry.finale.s.wave+1,50);
 assert.equal(book.total,69,'23 real Tempest perfect wins, not a pre-awarded ledger');
 const g=book.freeWatch(crowded,undefined,true);
 // A fixed test run identity chooses the seed through the real paid lineage
 // function. Neither the Freeplay seed nor payout is patched in storage.
 assert.equal(g.s.seed,1337);
 const extra=additions[crowded]?orders(crowded,mode,additions[crowded].encore):[];
 const q=[...carry.rest,...extra.filter(([f,i])=>f==='build'&&!g.s.towers[i]).flatMap(([,i])=>extra.filter(([,j])=>j===i))];
 let stress;
 while(g.s.mode==='plan'){
  buy(g,q);const s=clone(g.s),peak=play(g);
  if(peak>(stress?.peak??0))stress={s,peak,expected:clone(g.s)};
 }
 assert(g.s.mode==='won'&&g.s.life===g.maxLife);
 assert.equal(stress.peak,74);
 assert(book.checkpoint(Game.restore(stress.s)));
 return {entries:[...store.data],...carry,stress}
}
const observer=async p=>p.evaluate(async()=>{
 const [{Board},{WaveClock},{LogBook}]=await Promise.all([import('./board.js'),import('./clock.js'),import('./storage.js')]);
 const {bind,draw,emit}=Board.prototype,frame=WaveClock.prototype.frame,checkpoint=LogBook.prototype.checkpoint;
 const q=window.score3QA={sample:[],events:[],clock:[],saves:[],previous:null,on:false,board:null,phase:null};
 WaveClock.prototype.frame=function(now,running,speed,advance){
  const s=q.board?.game?.s,previous=this.previous,tick=s?.tick;
  const record=q.on&&previous!==null&&running&&s?.mode==='sail'&&document.visibilityState==='visible';
  const result=frame.call(this,now,running,speed,advance);
  if(record&&s.mode==='sail'&&s.tick>=tick)q.clock.push([previous,now,s.tick-tick,s.enemies.length,s.tick]);
  return result
 };
 LogBook.prototype.checkpoint=function(g,replace){
  const record=q.on&&g.s.mode==='sail',now=record?performance.now():0;
  const result=checkpoint.call(this,g,replace);
  if(record)q.saves.push([now,performance.now()-now,g.s.tick,result]);
  return result
 };
 Board.prototype.bind=function(...a){q.board=this;return bind.apply(this,a)};
 Board.prototype.draw=function(...a){
  const s=this.game?.s,record=q.on&&a[0]>0&&s?.mode==='sail'&&document.visibilityState==='visible'&&this.bg;
  const now=record?performance.now():0,ret=draw.apply(this,a);
  if(record){
   q.sample.push([q.phase,s.tick,s.enemies.length,q.previous===null?0:now-q.previous,performance.now()-now]);
   q.previous=now;
  }
  return ret
 };
 Board.prototype.emit=function(e){
  if(['undertowTell','undertowLunge','weakPoint','sail','pop','rest','won'].includes(e.kind)){
   const s=this.game?.s;
   if(e.kind!=='pop'||e.what==='unmooredB')q.events.push({kind:e.kind,slot:e.slot,tick:s?.tick,what:e.what});
  }
  return emit.call(this,e)
 };
});
const raw=(p,key)=>p.evaluate(key=>localStorage.getItem(key),key);
const read=(p,key)=>raw(p,key).then(JSON.parse);
const snapshot=p=>p.evaluate(()=>structuredClone(window.score3QA.board.game.s));
const tick=async p=>(await snapshot(p)).tick;
const rect=t=>t.p.locator('#board').boundingBox();
const paint=async p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
async function sample(p,phase){
 await p.evaluate(phase=>{const q=window.score3QA;q.phase=phase;q.on=!!phase;q.previous=null},phase)
}
async function pull(p){
 return p.evaluate(()=>({sample:window.score3QA.sample,events:window.score3QA.events,
  clock:window.score3QA.clock,saves:window.score3QA.saves,timeOrigin:performance.timeOrigin,
  motion:window.score3QA.board?.motion,still:window.score3QA.board?.still,
  canvas:[window.score3QA.board?.canvas.width,window.score3QA.board?.canvas.height]}))
}
function durations(xs){
 xs=xs.slice().sort((a,b)=>a-b);
 const read=i=>Math.round(xs[Math.min(xs.length-1,Math.ceil(xs.length*i)-1)]*100)/100;
 return xs.length?{median:read(.5),p95:read(.95),p99:read(.99),worst:read(1),framesOver50:xs.filter(x=>x>50).length,framesOver100:xs.filter(x=>x>100).length}:null
}
function report(data,filter=()=>true){
 const entries=data.sample.filter(filter),gaps=entries.map(row=>row[3]).filter(Boolean);
 return {frames:entries.length,peak:Math.max(0,...entries.map(row=>row[2])),gapMs:durations(gaps),drawMs:durations(entries.map(row=>row[4]))}
}
function clockReport(pages,speed){
 let time=0,ticks=0,clipped=0,samples=0,over250=0,checkpointNearCap=0,checkpoints=[],window=[];
 for(const {clock,saves}of pages){
  assert(saves.every(e=>e[3]),'normal active saves all verified');
  checkpoints.push(...saves);
  for(const [left,right,steps,enemies,tick]of clock){
   const wall=right-left;assert(wall>=0);
   const bucket=wall>250;
   const due=saves.filter(s=>s[0]>=left&&s[0]<=right);
   time+=wall;ticks+=steps;samples++;
   if(bucket){
    over250++;clipped+=wall-250;if(due.length)checkpointNearCap++;
    window.push({duration:wall,tick,enemies,afterVerifiedCheckpoint:due.length>0})
   }
  }
 }
 const round=x=>Math.round(x*100)/100;
 return {samples,wallMs:round(time),ticks,expectedTicksPerSecond:speed*30,
  actualTicksPerSecond:round(1000*ticks/time),expectedAfterCatchUpCap:round((time-clipped)*speed*30/1000),
  gapCapMs:250,over250,clippedWallMs:round(clipped),checkpointNearCap,periodicSaves:checkpoints.length,
  normalSaveMs:durations(checkpoints.map(s=>s[1])),excessFrameWindows:window}
}
async function landing(t,id,free){
 if(free){
  await t.act('chart');await t.act('sea','[data-id="'+levels[id].chapter+'"]');await t.act('island','[data-id="'+id+'"]');await t.act('free','[data-id="'+id+'"]')
 }else await t.act('go');
 await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await t.p.locator('#hud h2').textContent(),levels[id].name);
}
async function namedBoss(t){
 const mark=t.p.locator('#watchForecast .forecast:has(#progress.boss) .waveName');
 await mark.waitFor({timeout:23000});
 const text=await mark.innerText();assert.match(text,/The Unmoored\s+\d+%/);
 const r=await mark.boundingBox();assert(r.width>=40&&r.height>=12);
 return text
}
async function pause(t,id){
 await t.act('pause');await t.panel('pause').waitFor();
 const encoded=await raw(t.p,keyFor(id)),before=JSON.parse(encoded).state;
 assert.equal(before.mode,'sail');sameState(await snapshot(t.p),before);
 await t.p.waitForTimeout(480);assert.equal(await raw(t.p,keyFor(id)),encoded);
 return {encoded,before}
}
async function runCase(browser,engine,size,server,f,x,speed){
 const dense=x==='stress',id=dense?crowded:finale;
 const c=await browser.newContext({...options(size,true),deviceScaleFactor:2});
 let t;
 const samples=[];
 try{
  t=await watchPage(c,server.url,engine+'-score3-'+x+tag+'-'+speed+'x');await t.offlineReady();
  await t.p.evaluate(list=>{for(const [k,v]of list)localStorage.setItem(k,v)},f.entries);
  await c.setOffline(true);
  await t.p.reload({waitUntil:'domcontentloaded'});await t.ready();await t.offlineReady();
  await observer(t.p);await landing(t,id,dense);sameState(await snapshot(t.p),f[x].s);
  await t.speed(speed);assert.match(await t.button('speed').innerText(),new RegExp(speed+'×'));
  const ordinal=f[x].s.wave+1;assert.match(await t.button('start').innerText(),new RegExp('wave '+ordinal,'i'));
  const view=await rect(t);assert(view.width>240&&view.height>250);
  const kb=await read(t.p,KEY);
  assert.equal(kb.scoreRevision,3);
  if(dense){
   assert.equal((await read(t.p,keyFor(id,true))).campaignRunId,kb.charts[mode].coastScore.coastWins[id].runId);
   await sample(t.p,'quiet');await t.act('start');
   if(!bench){
    await t.p.waitForFunction(()=>window.score3QA.board.game.s.enemies.length>=65,null,{timeout:80000,polling:140});
    await sample(t.p,null);await t.screenshot('crowded-wave-'+ordinal,true);await sample(t.p,'quiet');
   }
   await t.finishWave(f[x].expected.mode==='won');
   sameState(await snapshot(t.p),f[x].expected);
   assert.deepEqual((await read(t.p,KEY)).charts,kb.charts,'freeplay never rewrites stars or paid receipts');
  }else{
   await sample(t.p,'quiet');await t.act('start');
   if(!bench&&speed===1){
   const first=await namedBoss(t);
   await t.p.waitForFunction(()=>window.score3QA.events.some(e=>e.kind==='undertowTell'),null,{timeout:45000});
   await sample(t.p,null);
   const hp=await namedBoss(t);assert.notEqual(first,hp);
   await t.screenshot('actual-1x-telegraph',true);
   const old=await tick(t.p);await t.act('trayOpen');
   await t.button('trayClose').waitFor();
   await t.p.waitForFunction(old=>window.score3QA.board.game.s.tick>=old+9,old);
   assert.deepEqual(await rect(t),view);await t.act('trayClose');assert.deepEqual(await rect(t),view);
   const {encoded,before}=await pause(t,id);
   await t.p.setViewportSize({width:Math.max(568,size.height),height:size.width});await paint(t.p);
   assert.notDeepEqual(await rect(t),view);assert.equal(await raw(t.p,keyFor(id)),encoded);
   await t.p.setViewportSize(size);await paint(t.p);
   assert.deepEqual(await rect(t),view);assert.equal(await raw(t.p,keyFor(id)),encoded);
   samples.push(await pull(t.p));t.noErrors();
   await t.p.close();
   t=await watchPage(c,server.url,engine+'-score3-finale-offline-reopen'+tag);await t.offlineReady();
   await observer(t.p);await landing(t,id,false);await t.panel('pause').waitFor();
   sameState(await snapshot(t.p),before);assert.equal(await raw(t.p,keyFor(id)),encoded);
   await sample(t.p,'quiet');await t.act('resume');
   }
   await t.finishWave(true);
   sameState(await snapshot(t.p),f[x].expected);
   const paid=(await read(t.p,KEY)).charts[mode].coastScore.coastWins[id];
   assert.deepEqual(paid.receipt,f[x].expected.receipt);assert.equal(paid.life,6);assert.equal(paid.uses,0);
   assert.equal(await raw(t.p,keyFor(id)),null);
   if(!bench&&speed===1){await sample(t.p,null);await t.screenshot('actual-1x-paid-finale',true)}
  }
  await sample(t.p,null);samples.push(await pull(t.p));
  const data={sample:samples.flatMap(x=>x.sample),events:samples.flatMap(x=>x.events)};
  const combat=data.sample.filter(r=>r[2]>(dense?55:0));
  const phases=data.events.filter(e=>e.kind.startsWith('undertow')||e.kind==='weakPoint');
  assert(data.sample.length>120&&combat.length>30,'real sample must cover active combat');
  assert(samples.every(x=>x.motion&&!x.still),'no reduced effects while measuring');
  if(dense)assert(Math.max(...data.sample.map(r=>r[2]))>=70,'actual presented dense frames');
  else {
    // Offline reopening can cross a very short cue, so count actual observed
    // real on-screen events; total mechanic schedule remains unit-certified.
    assert(phases.some(e=>e.kind==='undertowTell')&&phases.some(e=>e.kind==='undertowLunge'));
    assert.equal(new Set(phases.filter(e=>e.kind==='weakPoint').map(e=>e.slot)).size,3)
  }
  t.noErrors();
  const timing=clockReport(samples,speed);
  assert(timing.wallMs>4000&&timing.expectedAfterCatchUpCap>0);
  const result={engine,case:x,key:id,size,ordinal,DPR:2,speed,seed:f[x].s.seed,life:f[x].expected.life,receipt:f[x].expected.receipt,
    active:report(data),dense:report(data,r=>r[2]>(dense?55:0)),clock:timing,canvas:samples.at(-1).canvas,phases,
    rotatedDuringPause:!dense&&!bench&&speed===1,offlineCloseResume:!dense&&!bench&&speed===1};
  console.log(JSON.stringify(result));
  return {result,samples}
 }finally{await c.close()}
}
const selected=process.env.KELP_SCORE3_LIVE_CASES?.split(',')||['finale','stress'];
assert(selected.every(k=>['finale','stress'].includes(k)));
const engines=process.env.KELP_SCORE3_ENGINES?.split(',')||['chromium','webkit'];
const f=fixture();
const source=process.env.KELP_SCORE3_DOCS;
const server=await serve(0,source);
console.log(JSON.stringify({availableCPUs:cpus().length,initialLoad:loadavg(),
 worker:createHash('sha256').update(await readFile((source||'docs')+'/sw.js')).digest('hex'),
 stressOrdinal:f.stress.s.wave+1,expectedPeak:f.stress.peak,expectedFinalTick:f.finale.expected.tick}));
const host=[],results=[];const timer=setInterval(()=>host.push([Date.now(),...loadavg()]),2000);
try{
 for(const engine of engines){
  const browser=await launch(engine);
  try{
   for(const speed of rates)for(const x of selected)
    results.push(await runCase(browser,engine,engine==='webkit'?{width:375,height:667}:{width:390,height:844},server,f,x,speed))
  }finally{await browser.close()}
 }
}finally{
 clearInterval(timer);server.server.close();
 if(process.env.KELP_SCORE3_PROFILE_OUT)await writeFile(process.env.KELP_SCORE3_PROFILE_OUT,JSON.stringify({host,results}));
}
console.log(JSON.stringify({finalLoad:loadavg()}));
