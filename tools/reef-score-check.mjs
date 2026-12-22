import assert from 'node:assert/strict';
import {Game,invested,rank} from '../docs/game.js';
import {gear,beasts} from '../docs/catalog.js';
import {chapters} from '../docs/navigation.js';
import {registeredPlans,refit} from '../tests/registered-plans.mjs';
import {orders,additions} from '../tests/plans.mjs';
import {keelOutlets} from '../docs/keel.js';

const modes=['classic','surge','tempest'],seeds=[1,97021,1337];
const ids=chapters.slice(2).flatMap(c=>c.ids);
const subset=process.argv.slice(2), testModes=new Set(subset.filter(x=>modes.includes(x))),testIDs=new Set(subset.filter(x=>ids.includes(+x)).map(Number));
const revisions={
 '22/surge':['D10 k9 P6 a3 E8 b1 k7',2], '15/surge':['H7 R8 P6 k4 b5 s3 H2 A1',2],
 '11/tempest':['k1 P2 k7 b5 E3 s6 Q4',2], '12/tempest':['q4 q2 E6 D5 P1 B3',2],
 '13/tempest':['e2 A7 P5 k3 E4 s1 H6',2], '14/tempest':['b8 P5 k7 b2 E4 Q6 P3 k1',3],
 '15/tempest':['K7 P8 R6 k4 b5 E3 H2 A1',2], '16/tempest':['k5 A2 Q4 P6 k9 b7 E1 s3 H8',2], '17/tempest':['R7 k5 P8 P2 B4 h3 e6 k1',2],
};
const revision=3;
const legal=(g,original,{last=Infinity,restore=false,weak=false}={})=>{
 const q=original.slice(),witness=[];
 let peak=0,flights=0, ticks, rcount=0,bossRestores=0;
 for(;g.s.mode==='plan'&&g.s.wave<last;){
  const steps=[],money0=g.s.money,w=g.s.wave+1;
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;steps.push(q.shift())}
  const cash=g.s.money,life=g.s.life;assert(g.start());
  while(g.s.mode==='sail'){
   g.step();
   peak=Math.max(peak,g.s.enemies.length);flights=Math.max(flights,g.s.flights.length);
   const activeBoss=g.s.enemies.some(e=>e.unmooredMotion||e.mantisUntil);
   if(restore&&g.s.mode==='sail'&&(g.s.tick===187||!bossRestores&&activeBoss)){
    if(activeBoss)bossRestores++;
    const later=Game.restore(g.s,g.emit);assert(later);assert.deepEqual(later.s,g.s);
    later.paused=false;g=later;rcount++;
   }
   assert(g.s.tick<7500);
   if(g.s.mode==='sail')ticks=g.s.tick;
  }
  if(g.s.receipt){
   const rr=g.s.receipt;assert.equal(rr.wave,w);
   assert.equal(rr.balance,cash+rr.bounty+rr.award+rr.interest);
   assert.equal(rr.award,g.level.stipend);
  }
  witness.push({w,money0,cash,balance:g.s.money,life:g.s.life,leaks:g.s.leaks,ticks,steps,changed:g.s.life<life});
  if(g.s.life<g.maxLife&&!weak)break;
 }
 return {g,q,witness,peak,flights,rcount,bossRestores,hp:g.s.life,won:g.s.mode==='won',need:g.maxLife};
};
function refits(g,i,all){
 const original=g.s.money;
 const actions=[];
 for(const j of g.level.pads.keys())if(g.s.towers[j]&&(all||j===i))actions.push(['sell',j]);
 const refit=g.freeRefit;
 const payout=actions.reduce((tot,[,j])=>tot+g.refund(j),0);
 const enough=original+payout>=825;if(!enough)return null;
 actions.push(['build',i,'keel'],...([0,0,0].map(b=>['upgrade',i,b])));
 return {original,payout,refit,actions};
}
function branches(g,id,mode,best,choice){
 const list=[];
 for(const i of g.level.pads.keys()){
  const mk=()=>{const v=new Game(id,undefined,mode,{revision});v.s=structuredClone(g.s);return v};
  // A true, budgeted rebuild uses paid refunds at earned final checkpoint.
  for(const all of [true,false]){
   const v=mk(),summary=refits(v,i,all);if(!summary)continue;
   const run=legal(v,summary.actions,{weak:true});
   if(!run.q.length&&run.won&&run.hp===run.need)list.push({i:i+1,solo:all,payout:summary.payout,starting:summary.original,change:run.witness[0].steps,balance:run.witness[0].cash});
  }
 }
 return list;
}
const reports=[];
for(const id of ids){if(testIDs.size&&!testIDs.has(id))continue;
 for(const mode of modes){if(testModes.size&&!testModes.has(mode))continue;
 const eve=[];
 const event=e=>{if(['mantisPulse','weakPoint','undertowTell','undertowLunge'].includes(e.kind))eve.push(e)};
 const choices=[...[revisions[id+'/'+mode]].filter(Boolean),...registeredPlans(id,mode,mode==='classic'?1:2),...(additions[id]?.plans??[])];
 let selected;
 for(const choice of choices){
  eve.length=0;const initial=new Game(id,event,mode,{revision});
  const attempt=legal(initial,orders(id,mode,choice),{last:initial.level.waves.length-1,restore:true});
  const final=new Game(id,event,mode,{revision});final.s=structuredClone(attempt.g.s);
  const campaign=legal(final,attempt.q,{restore:true});
  if(campaign.won&&campaign.hp===campaign.need){selected={...attempt,final:campaign,choice,events:[...eve]};break}
  if(!selected||attempt.witness.length>selected.witness.length)selected={...attempt,final:campaign,choice,events:[...eve]};
 }
 const {g,q,final,choice,witness,events}=selected;
 const report={id,mode,choice,hp:final.hp,need:final.need,campaignLength:g.level.waves.length,wavesDone:witness.length+final.witness.length,
  peak:Math.max(selected.peak,final.peak),flights:Math.max(selected.flights,final.flights),restores:selected.rcount+final.rcount,finalMoney:g.s.money,
  bossRestores:final.bossRestores,finalQueue:g.wave.queue.length,finalHp:g.wave.queue.filter(q=>beasts[q.kind].boss).map(q=>g.health(q.kind)),
  event:{pulses:events.filter(e=>e.kind==='mantisPulse'&&e.recipients.length).length,slots:new Set(events.filter(e=>e.kind==='weakPoint').map(e=>e.slot)).size,lunge:events.filter(e=>e.kind==='undertowLunge').length,tell:events.filter(e=>e.kind==='undertowTell').length}};
 if(!final.won||final.hp!==final.need){report.bad=[...witness,...final.witness].filter(v=>v.changed).at(0);console.log(JSON.stringify(report));reports.push(report);continue}
 const keel=branches(g,id,mode,selected,choice);
 report.solo=keel.filter(c=>c.solo).map(r=>r.i);
 report.assisted=keel.filter(c=>!c.solo).map(r=>r.i);
 report.soloExample=keel.find(c=>c.solo);
 const extra=additions[id]?orders(id,mode,additions[id].encore):[];
 const additional=extra.filter(([f,i])=>f==='build'&&!final.g.s.towers[i]).flatMap(([,i])=>extra.filter(([,j])=>j===i));
 const extras=[...final.q,...additional];
 report.free=[];
 for(const seed of seeds){
   const ep=new Game(id,undefined,mode,{revision,free:true,seed});
   for(const k of ['life','money','uid','towers'])ep.s[k]=structuredClone(final.g.s[k]);
   const f=legal(ep,extras,{restore:true,weak:true});
   report.free.push({seed,hp:f.hp,won:f.won,peak:f.peak,last:f.g.s.wave+1,leak:f.witness.find(w=>w.changed)?.w})
 }
 const weak=legal(new Game(id,undefined,mode,{revision}),orders(id,mode,choice).slice(0,4),{weak:true});
 report.weak={hp:weak.hp,won:weak.won,first:weak.witness.find(w=>w.changed)?.w};
 report.towers=final.g.s.towers.map(t=>t?t.type+':'+t.grade:'').join(',');
 console.log(JSON.stringify(report));reports.push(report);
 }}

assert.equal(reports.length,ids.filter(id=>!testIDs.size||testIDs.has(id)).length*(testModes.size||modes.length));
for(const r of reports){
 const label=r.id+'/'+r.mode;
 assert.equal(r.hp,r.need,label+' leaked in the paid campaign');
 assert.equal(r.wavesDone,r.campaignLength,label+' wrong campaign length');
 assert.equal(r.free.length,3,label+' missing seed');
 assert(r.free.every(e=>e.hp===r.need&&e.last===6&&e.won),label+' leaked in earned Freeplay');
 assert.equal(r.weak.won,false,label+' traps no meaningful weak play');
 assert(r.peak<=80&&r.free.every(e=>e.peak<=80),label+' unexpectedly dense');
 if(r.mode==='classic')assert(r.solo.length,label+' no paid solo Keel');
 if(r.mode==='tempest')assert(r.assisted.length&&!r.solo.length,label+' solo/support Keel distinction');
 if(r.mode!=='classic'&&r.id===11)assert(r.event.pulses>=3&&r.bossRestores,label+' no useful Mantis pulse or live restore');
 if(r.mode!=='classic'&&r.id===17)assert(r.event.slots===3&&r.event.lunge>=(r.mode==='tempest'?2:1)&&r.event.tell===r.event.lunge&&r.bossRestores,label+' wrong Unmoored movement/state');
}
if(!subset.length)assert.equal(reports.filter(r=>r.mode==='surge'&&r.solo.length).length,6);
