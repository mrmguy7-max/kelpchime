// New map IDs are appended to storage, and interleaved only in the itinerary.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {stop,following,preceding,chapters,journey,finaleId} from '../docs/navigation.js';
import {levels,freeWaves,levelFor} from '../docs/levels.js';
import {twinId,twinCove} from '../docs/twin-cove.js';
import {trackFor} from '../docs/map-layout.js';
import {paintedAssets,recordedAssets} from '../docs/media.js';
import {difficulties,beasts} from '../docs/catalog.js';
import {Game} from '../docs/game.js';
import {KEY,runKey,LogBook} from '../docs/storage.js';
import {orders,trial} from './plans.mjs';
import {registeredPlans} from './registered-plans.mjs';
import {run} from '../tools/bench.mjs';

const chart=[0,1,18,2,19,3,4,20,5,6,21,7,8,22,9,10,23,11,12,13,14,15,16,17];
const seeds=[1,13,42,99,827];
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
class Scratch{
 map=new Map();
 getItem(k){return this.map.get(k)??null}
 setItem(k,v){this.map.set(k,v)}
 removeItem(k){this.map.delete(k)}
 get data(){return JSON.parse(this.getItem(KEY))}
}
function complete(book,id){
 const results=registeredPlans(id,book.difficulty,1).map(chosen=>trial(id,book.difficulty,chosen));
 const winner=results.find(r=>r.win&&r.hp===r.game.maxLife);
 assert(winner,levels[id].name+' newest three-star campaign win');
 const g=winner.game;
 const plan=new Game(id,undefined,book.difficulty);
 assert.ok(book.checkpoint(plan,true));g.s.runId=plan.s.runId;
 assert.equal(g.s.mode,'won');
 assert.ok(book.finish(g));assert.ok(book.credited(g));
 return g
}
test('b77812b: 18 original boards, full campaign inputs and 90 seeded encores are unchanged',()=>{
 // Preserve the original known answer, including all queues and tells.
 // Only the published Razorfins instruction has an approved copy edit.
 let changed=0;
 const original=waves=>waves.map(w=>{
    if(w.cue!=='Razorfins dash. Interrupt the burst with Kelp or Ring Bell.')return w;
    changed++;return {...w,cue:'Razorfins dash. Interrupt the burst with Kelp or the bell.'}
 });
 const proofs=levels.slice(0,18).map(l=>levelFor(l.id,'classic',1,false,1,null)).map(l=>digest([l.id,l.name,l.bank,l.hp,l.stipend,l.gold,l.lights,l.open,l.height,l.region,
  l.routes.map(r=>r.samples),l.pads,original(l.waves),...seeds.map(seed=>original(freeWaves(l.id,seed,l)))]));
 assert.equal(changed,69);
 assert.equal(digest(proofs),'ea72ed98cf3ebafab6d58512b8b064e787ee7d56dfe4046648e16c1fb3f90e7b');
});
test('four chapter itineraries, 24 stable map records, one endgame and explicit per-map bindings',()=>{
 assert.deepEqual(journey,chart);
 assert.deepEqual(chapters.map(c=>[c.key,c.ids.length]),[['shore',6],['surface',6],['reef',6],['abyss',6]]);
 assert.deepEqual(journey.map(id=>levels[id].scene.world),[
   ...Array(6).fill('brass'),...Array(3).fill('fleet'),...Array(3).fill('sea'),
   ...Array(6).fill('reef'),...Array(3).fill('rift'),...Array(3).fill('trench')
 ]);
 assert.equal(finaleId,17);assert.equal(levels.length,24);assert.equal(stop(24),undefined);
 const distinct=pick=>assert.equal(new Set(levels.map(pick)).size,24);
 distinct(l=>l.track.key);distinct(l=>l.scene.key);distinct(l=>digest(l.routes.map(r=>r.samples)));distinct(l=>digest(l.waves.map(w=>w.queue)));
 for(const [pos,id]of chart.entries()){
  const l=levels[id];
  assert.equal(l.id,id);assert.equal(l.ordinal,pos+1);
  assert.equal(preceding(id),chart[pos-1]??null);assert.equal(following(id),chart[pos+1]??null);
  assert.equal(l.chapter,chapters.findIndex(c=>c.ids.includes(id)));
  assert.equal(l.region,l.chapter);assert.equal(l.scene.region,l.region);
  assert.equal(l.track.id,l.id);assert.ok(recordedAssets.includes(l.track.source));
  if(l.scene.painting)assert.ok(paintedAssets.includes(l.scene.painting));else assert.ok(l.id>=18);
  assert.equal(l.waves.length,l.score.split(/\s+/).length);assert.equal(l.waves.at(-1).name,l.finale);
  const free=freeWaves(id,seeds[0]);
  assert.equal(free.length,6);assert.deepEqual(free,freeWaves(id,seeds[0]));
  assert.ok(new Set(seeds.map(s=>digest(freeWaves(id,s)))).size>1);
  for(const w of [...l.waves,...free]){
    assert.ok(w.name&&w.queue.length&&w.cue);
    assert.deepEqual(w.lanes,[...new Set(w.queue.map(q=>q.lane))].sort());
    for(const [i,q]of w.queue.entries()){
      assert.ok(beasts[q.kind]&&l.routes[q.lane]&&Number.isInteger(q.tick)&&q.tick>=0&&(!i||w.queue[i-1].tick<=q.tick));
      if(q.kind==='w')assert.equal(id,17)
    }
  }
  for(const k of l.open)assert.ok(l.pads.some((p,i)=>new Game(id).build(i,k)));
 }
 assert.ok(levels[17].waves.at(-1).queue.some(q=>q.kind==='w'));
});
test('every additional course clears on three modes, survives repeated restores and loses without defense',()=>{
 for(const l of levels.slice(18))for(const mode of Object.keys(difficulties)){
  const id=l.id,attempts=registeredPlans(id,mode,1);let r;
  for(const plan of attempts){
   r=run(id,mode,orders(id,mode,plan),{restore:true,bell:false,trace:true});
   if(r.win&&r.hp===6)break;
  }
  assert.equal(r.win,true,l.name+' '+mode);
  assert.equal(r.game.s.uses,0);assert.equal(r.hp,6,l.name+' '+mode);
  assert.equal(r.order.at(-1).receipt.award,l.stipend);
  assert.ok(!run(id,mode,[]).win)
 }
});
test('fresh start, every transition after an actual earned win, exact receipt, restart and per-mode separation',()=>{
 const mem=new Scratch();
 let book=new LogBook(mem);
 assert.equal(book.total,0);assert.equal(book.current,0);assert.equal(book.canPlay(17),false);
 for(const [n,id]of chart.entries()){
   book=new LogBook(mem);
   assert.equal(book.current,id);assert.equal(book.completed,false);
   assert.deepEqual(chart.filter(i=>book.canPlay(i)),chart.slice(0,n+1));
   const g=complete(book,id);
   assert.equal(book.total,3*(n+1));
   const record=mem.data.charts.classic,track=trackFor(id,g.s.layout);
   if(levels[id].fixture){
     assert.equal(record.stars[id],0);assert.ok(!record.wins[id]);
     assert.equal(record.probes[levels[id].fixture].stars[id],3);
     assert.ok(runKey(id).endsWith('.'+levels[id].fixture));
   }else{
     assert.equal(record.stars[id],3);assert.equal((track?record[track+'Wins']:record.wins)[id].runId,g.s.runId);
     assert.equal(runKey(id),'kelpchime.v3.classic.watch.'+id);
     if(id===twinId)assert.equal(runKey(id,'classic',false,1,twinCove),'kelpchime.v3.classic.watch.3.cove2');
   }
   const persisted=mem.getItem(KEY);
   const paid=track?record[track+'Receipt']:record.receipt;
   assert.equal(paid.id,id);assert.equal(paid.balance,g.s.money);
   assert.equal(paid.award,levels[id].stipend);assert.ok(book.finish(g));
   assert.equal(mem.getItem(KEY),persisted);
   const fresh=new LogBook(mem),extra=fresh.freeWatch(id);
   assert.ok(extra);assert.equal(extra.level.waves.length,6);assert.equal(extra.s.id,id);assert.ok(extra.s.free);
   assert.equal(extra.s.money,g.s.money);assert.deepEqual(extra.s.towers,g.s.towers);
   assert.equal(mem.getItem(KEY),persisted);
   assert.ok(extra.start());for(let n=0;n<13;n++)extra.step();
   assert.ok(fresh.checkpoint(extra));
   const later=new LogBook(mem);
   assert.deepEqual(later.freeRuns.get(id),extra.s);
   assert.deepEqual(later.freeWatch(id).s,extra.s);
   assert.equal(later.runs.has(id),false);assert.equal(mem.getItem(KEY),persisted)
 }
 book=new LogBook(mem);assert.equal(book.completed,true);assert.equal(book.current,17);assert.equal(book.total,72);
 for(const mode of ['surge','tempest']){
   book.select(mode);assert.equal(book.total,0);assert.equal(book.current,0);
   assert.equal(book.freeRuns.size,0);assert.equal(book.canPlay(1),false)
 }
 book.select('classic');assert.equal(book.total,72);assert.equal(book.freeRuns.size,24);
});
test('every previous unlock boundary survives, but no inserted island inherits stars, receipts, or an unearned successor',()=>{
 for(let n=0;n<=18;n++){
   const mem=new Scratch();
   const stars=Array.from({length:18},(_,i)=>i<n?1+(i%3):0);
   const raw={schema:3,selected:'classic',prefs:{musicVolume:29,pauseEdit:false},charts:{classic:{stars,last:Math.min(17,n)},surge:{stars:[3,2],last:2}}};
   mem.setItem(KEY,JSON.stringify(raw));
   const b=new LogBook(mem);
   assert.deepEqual(b.stars,[...stars,0,0,0,0,0,0]);
   assert.ok(!b.completed);assert.equal(b.current,n<18?n:18);
   for(const id of chart){
     const expected=id<18?id<=n:!!stars[preceding(id)];
     assert.equal(b.canPlay(id),expected,n+' cleared, check '+id)
   }
   b.save();const x=new LogBook(mem);
   assert.deepEqual(x.stars,b.stars);assert.equal(x.current,b.current);
   assert.equal(x.prefs.musicVolume,29);assert.equal(x.prefs.pauseEdit,false);
   x.select('surge');assert.equal(x.current,2);assert.equal(x.canPlay(18),true);assert.equal(x.total,5);
   x.select('tempest');assert.equal(x.current,0);assert.equal(x.total,0);
   x.select('classic');assert.deepEqual(x.stars,b.stars)
 }
});
test('a retired layout test cannot award or overwrite a new authored course',()=>{
 const mem=new Scratch(),id=18;
 const fakeProbe={stars:{[id]:3},wins:{[id]:{id,runId:'retired',fixture:'expired'}}};
 const archived={stars:[3,3],last:1,probes:{expired:fakeProbe},passage:{version:1,through:null}};
 mem.setItem(KEY,JSON.stringify({schema:3,selected:'classic',charts:{classic:archived}}));
 let b=new LogBook(mem);
 assert.equal(b.stars[id],0);assert.equal(b.current,id);assert.equal(b.canPlay(2),false);
 assert.equal(b.freeWatch(id),null);assert.equal(b.wins.has(id),false);
 complete(b,id);b=new LogBook(mem);
 assert.equal(b.stars[id],3);assert.equal(b.current,2);assert.equal(b.wins.get(id).id,id);
 assert.deepEqual(mem.data.charts.classic.probes.expired,fakeProbe);
});
