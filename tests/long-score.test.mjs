import assert from 'node:assert/strict';
import {test} from 'node:test';
import {levels,freeWaves,levelFor} from '../docs/levels.js';
import {Game} from '../docs/game.js';
import {LogBook,KEY,runKey} from '../docs/storage.js';
import {newBosses,finalBoss,findEscortGate,bossHit,weakPoint} from '../docs/bosses.js';
import {orders,trial} from './stock-geometry.mjs';

const endings=[3,7,11,17];
const base=levels.map(l=>JSON.stringify(l.waves));
const copy=v=>JSON.parse(JSON.stringify(v));
const memory=()=>{
 const m=new Map();return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
};
const oldGame=(id,mode)=>{const g=trial(id,mode).game;assert.equal(g.s.mode,'won');return g};
function legalGame(id,mode,emit=()=>{}){const g=new Game(id,emit,mode,{revision:2,layout:null});g.s.runId='score2-'+id+'-'+mode;return g}
function spend(g,q){while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}}
function drive(g,queue,{rehydrate=false,ring=false}={}){
 const q=queue.slice(), rows=[];let peak=0,s=g.s, restored=0, waits=[];
 while(s.mode==='plan'){
  spend(g,q);const before=s.money,w=s.wave+1;assert.ok(g.start());
  while(s.mode==='sail'){
   g.step();peak=Math.max(peak,s.enemies.length);
   if(ring&&s.bell&&s.enemies.some(e=>g.left(e)<(e.kind==='unmooredB'?100:60)))g.ring();
   assert.ok(s.tick<7500);
   if(rehydrate&&s.mode==='sail'&&s.wave===g.level.waves.length-1&&s.enemies.some(e=>e.skiffPlan||e.mantisUntil||e.unmooredMotion)){
     if(!restored){
       const again=Game.restore(s,g.emit);
       assert(again);assert.deepEqual(again.s,s);assert(again.paused);
       again.paused=false;g=again;s=g.s;restored++;
     }
   }
  }
  if(s.receipt){
   const r=s.receipt;
   assert.equal(r.wave,w);assert.equal(r.balance,s.money);
   assert.equal(s.money,before+r.bounty+r.interest+r.award);assert.equal(r.award,g.level.stipend);
  }
  rows.push({w,life:s.life,pay:s.receipt,kinds:s.leaks});
 }
 assert(Game.restore(s,g.emit));
 return {g,rows,peak,q,restored}
}
const chosen=(id,mode,alt=false)=>{
 const a={3:'A4 P7 k5 b2 P6 A3 k1 b8',7:'A7 a6 K2 D3 P5 E1 a4',11:'P E k B Q s U w',17:'H7 k5 B8 P2 E4 h3 e1 k6'};
 return alt?orders(id,mode,[a[id],2]):id===17?orders(id,mode,['B7 k5 B8 P2 A4 h3 e1 k6',2]):orders(id,mode);
};
test('all 24 maps: score revision gates, six optional waves and immutable Classic',()=>{
 const kinds=Object.keys(newBosses);
 for(const l of levels){
  assert.equal(JSON.stringify(l.waves),base[l.id]);assert.equal(levelFor(l.id,'classic'),l);
  assert.equal(levelFor(l.id,'classic',2),null);
  for(const [mode,more] of [['surge',6],['tempest',12]]){
   const longer=levelFor(l.id,mode,2), f=levelFor(l.id,mode,2,true,6789);
   assert.equal(longer.waves.length,l.waves.length+more);
   assert.equal(f.waves.length,6);
   assert.equal(levelFor(l.id,mode,2,false,3),longer,'public score can never use a prior personal seed');
   assert.deepEqual(levelFor(l.id,mode,1,true,6789).waves,freeWaves(l.id,6789));
   assert.deepEqual(longer.routes,l.routes);
   const intended=endings.includes(l.id)?finalBoss[l.chapter]:undefined;
   const hits=longer.waves.flatMap(w=>w.queue).filter(q=>kinds.includes(q.kind));
   assert.deepEqual(hits.map(q=>q.kind),intended?[intended]:[]);
   assert.ok(!f.waves.some(w=>w.queue.some(q=>kinds.includes(q.kind))));
   const v=[...longer.waves.slice(-more),...f.waves];
   assert.equal(new Set(v.map(w=>w.queue.map(e=>e.kind+e.lane).join(','))).size,v.length);
   assert(v.every(w=>w.queue.every((e,i)=>e.lane>=0&&e.lane<l.routes.length&&(!i||e.tick>=w.queue[i-1].tick))));
  }
 }
 assert.equal(base.length,24);
});
test('the expanded Last Peal never promises a Soundless recharge',()=>{
 const earlier=levelFor(17,'classic',1);
 assert.match(earlier.intro,/Soundless/);assert.match(earlier.waves.at(-1).cue,/refills a peal/);
 assert.equal(levelFor(17,'surge',1),earlier);
 for(const mode of ['surge','tempest']){
   const upgraded=levelFor(17,mode,2),free=levelFor(17,mode,2,true,12345);
   assert.match(upgraded.intro,/The Unmoored/);assert.match(upgraded.shortTip,/not refill/);
   assert.match(free.intro,/Six more waves/);
   assert.match(upgraded.waves[24].alert,/Old Hull/);
   assert(upgraded.waves[24].queue.some(q=>q.kind==='h'));
   assert.match(upgraded.waves.at(-1).alert,/The Unmoored/);
   for(const course of [upgraded,free]){
     const copy=[course.intro,course.tip,course.shortTip,...course.waves.flatMap(x=>[x.name,x.cue,x.alert])].join(' ');
     assert.doesNotMatch(copy,/Soundless|refills a peal|recharges Ring Bell/);
   }
 }
});
test('four full finales, each mode and two legal formations; exact boss-phase restore',()=>{
 for(const id of endings)for(const mode of ['surge','tempest'])for(const alt of [false,true]){
   const events=[],next=legalGame(id,mode,m=>events.push(m));
   const built=drive(next,chosen(id,mode,alt),{rehydrate:true});
   const straight=drive(legalGame(id,mode),chosen(id,mode,alt));
   assert.equal(built.g.s.mode,'won',id+' '+mode+' '+alt);
   assert.equal(built.g.s.life,6);
   assert.equal(built.g.s.uses,0);
   assert.deepEqual(built.g.s,straight.g.s);
   assert.ok(built.peak<=100);
   if(id!==3)assert.equal(built.restored,1);
   assert.ok(events.every(e=>e.kind!=='crack'));
   if(id===7){
    assert.ok(events.find(e=>e.kind==='skiffSignal'&&e.gate===1));
    assert.ok(events.find(e=>e.kind==='skiffSlap'&&e.gate===1));
   }
   if(id===11)assert.ok(events.some(e=>e.kind==='mantisPulse'));
   if(id===17){
    assert.equal(events.filter(e=>e.kind==='undertowLunge').length,2);
    assert.deepEqual(new Set(events.filter(e=>e.kind==='weakPoint').map(e=>e.slot)),new Set([0,1,2]));
   }
 }
});
test('same-mode revision owns its own victory, receipt and active Freeplay',()=>{
 const id=7,mode='surge',storage=memory(),old=oldGame(id,mode);
 old.s.runId='tide-moorings-earlier';
 const stars=levels.map((_,i)=>i===id?3:0),earlier={id,runId:old.s.runId,...old.s.receipt};
 storage.setItem(KEY,JSON.stringify({schema:3,selected:mode,charts:{[mode]:{stars,last:id,wins:{[id]:old.s},probes:{},passage:{version:1,through:null},receipt:earlier}}}));
 let b=new LogBook(storage);assert.equal(b.revision,1);
 const earlierFree=b.freeWatch(id,()=>{});assert(earlierFree.start());for(let i=0;i<95;i++)earlierFree.step();
 assert(b.checkpoint(earlierFree));const oldSlot=storage.getItem(runKey(id,mode,true));assert(oldSlot);
 const stable=JSON.parse(storage.getItem(KEY)).charts[mode];
 assert(b.select(mode,true,2));assert.equal(b.revision,2);
 assert.equal(b.stars[id],3);assert.equal(b.wins.has(id),false);
 const newer=legalGame(id,mode);
 assert(b.checkpoint(newer));
 const win=drive(newer,chosen(id,mode)).g;
 assert(b.finish(win));assert.equal(b.chart.receipt.wave,18);
 const grown=b.freeWatch(id,()=>{});assert(grown.start());for(let i=0;i<105;i++)grown.step();assert(b.checkpoint(grown));
 const longerSlot=storage.getItem(runKey(id,mode,true,2));assert(longerSlot);
 b=new LogBook(storage);assert.equal(b.revision,2);
 assert.deepEqual(b.freeRuns.get(id),grown.s);
 assert.deepEqual(b.chart.receipt,JSON.parse(storage.getItem(KEY)).charts[mode].extended.receipt);
 assert.equal(storage.getItem(runKey(id,mode,true)),oldSlot);
 assert(b.select(mode,true,1));assert.deepEqual(b.chart.receipt,earlier);assert.deepEqual(b.freeRuns.get(id),earlierFree.s);
 const {extended,...reopened}=JSON.parse(storage.getItem(KEY)).charts[mode];
 assert.deepEqual(reopened,stable);
 assert.equal(extended.receipt.wave,18);
 assert.equal(storage.getItem(runKey(id,mode,true,2)),longerSlot);
 assert.equal(b.checkpoint(grown),false);
 assert(b.select(mode,true,2));assert.equal(b.checkpoint(earlierFree),false);
});
test('one-lane safe and capstone weak angles are always damageable',()=>{
 assert.equal(findEscortGate(levels[11].routes,[0,1,2],0),null);
 assert.equal(findEscortGate(levels[7].routes,[0,1],0),1);
 assert.equal(findEscortGate(levels[7].routes,[0,1],1),0);
 const g=legalGame(17,'tempest'),e=g.spawn('unmooredB',0,201);
 for(let i=0;i<3;i++){e.age=i*72+1;const {p,x,y,slot}=weakPoint(g,e);
  assert.equal(slot,i);assert.equal(bossHit(g,e,{x,y}),1.38);
  assert.equal(bossHit(g,e,{x:2*p.x-x,y:2*p.y-y}),1);
 }
});
test('malformed persisted extension timers cannot inject spawns or boost a boss',()=>{
 const g=legalGame(7,'tempest'),q=chosen(7,'tempest');
 let i=-1;
 while(i<0&&g.s.mode==='plan'){
  spend(g,q);assert(g.start());
  while(i<0&&g.s.mode==='sail'){g.step();i=g.s.enemies.findIndex(e=>e.skiffPlan)}
 }
 assert(i>=0);assert(Game.restore(g.s));
 for(const patch of [{gate:2},{gate:0},{i:3},{due:g.s.tick-1},{due:g.s.tick+40}]){
  const s=copy(g.s);Object.assign(s.enemies[i].skiffPlan,patch);assert.equal(Game.restore(s),null);
 }
 const s=copy(g.s);s.enemies[i].mantisUntil=g.s.tick+5;assert.equal(Game.restore(s),null);
});
