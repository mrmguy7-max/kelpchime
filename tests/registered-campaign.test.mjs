// Latest actual campaigns and three independent paid-enough Freeplay seeds.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Game} from '../docs/game.js';
import {portraitMaps} from '../docs/portrait-coast.js';
import {levels,levelFor} from '../docs/levels.js';
import {beasts} from '../docs/catalog.js';
import {hasLayout,newLayout} from '../docs/map-layout.js';
import {orders,additions} from './plans.mjs';
import {registeredPlans,refit} from './registered-plans.mjs';
const scoreSets=[['classic',1],['surge',1],['surge',2],['tempest',1],['tempest',2]];
const seeds=[1,97021,1337];
function legal(g,queue,bell){
 const q=queue.map(x=>x.slice());let restores=0,peals=0;
 for(;g.s.mode==='plan';){
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}
  const cash=g.s.money,w=g.s.wave+1;
  assert(g.start());
  while(g.s.mode==='sail'){
   if(bell&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?90:55)))if(g.ring())peals++;
   g.step();
   if(g.s.mode==='sail'&&g.s.tick===187){
    const later=Game.restore(g.s,g.emit);assert(later);assert.deepEqual(later.s,g.s);
    later.paused=false;g=later;restores++;
   }
   assert(g.s.tick<7500,'wave deadlock');
  }
  if(g.s.receipt){
   const receipt=g.s.receipt;
   assert.equal(receipt.wave,w);
   assert.equal(receipt.balance,cash+receipt.bounty+receipt.award+receipt.interest);
   assert.equal(receipt.award,g.level.stipend);
  }
 }
 return {g,q,restores,peals,won:g.s.mode==='won',hp:g.s.life,need:g.maxLife};
}
for(const l of levels)test(l.name+' newest ranked courses and paid Freeplay',t=>{
 const id=l.id,stats=[];
 assert.equal(l.layout===newLayout(id),hasLayout(id)||l.id!==23);
 for(const[mode,revision]of scoreSets){
  const base=levelFor(id,mode,revision,false,1,null),latest=levelFor(id,mode,revision);
  assert.deepEqual(latest.waves,base.waves,mode+' immutable generated schedule');
  assert.equal(latest.track,base.track);
  assert.equal(latest.pads.length,portraitMaps[id]?.pads.length/2||base.pads.length);
  for(const seed of seeds)assert.deepEqual(levelFor(id,mode,revision,true,seed).waves,levelFor(id,mode,revision,true,seed,null).waves);
  const modePlans=registeredPlans(id,mode,revision);
  let best;
  outer:for(const bell of [false,true])for(const choice of modePlans){
   const g=new Game(id,undefined,mode,{revision});
   const run=legal(g,orders(id,mode,choice),bell);
   if(run.won&&(!best||run.hp>best.hp))best={...run,choice};
   if(best?.hp===g.maxLife)break outer
  }
  assert(best?.won,mode+'/'+revision+' no viable paid latest plan');
  assert.equal(best.hp,best.need,mode+'/'+revision+' whole latest map');
  // Every Original score still has a perfect no-peal formation on the new
  // course. Last Peal's stricter mid-battle refit is exercised below.
  if(revision===1&&id!==17&&!(id===7&&mode==='tempest'))assert.equal(best.peals,0,mode+' latest no-bell defense');
  const extra=additions[id]?orders(id,mode,additions[id].encore):[];
  const additional=extra.filter(([f,i])=>f==='build'&&!best.g.s.towers[i]).flatMap(([,i])=>extra.filter(([,j])=>j===i));
  const steps=[...refit(id,mode,revision),...best.q,...additional];
  const free=[];
  for(const seed of seeds){
   const create=()=>{
    const g=new Game(id,undefined,mode,{revision,free:true,seed});
    for(const k of ['life','money','uid','towers'])g.s[k]=structuredClone(best.g.s[k]);
    return g;
   };
   let side=legal(create(),steps,false);
   if(!side.won)side=legal(create(),steps,true);
   assert(side.won,mode+'/'+revision+' paid seed '+seed+' after '+JSON.stringify(best.choice));
   assert.equal(side.g.s.wave,5);
   free.push([seed,side.hp,side.peals]);
  }
  stats.push({mode,revision,at:best.choice,outcome:best.hp,bell:best.peals,free,restores:best.restores});
 }
 t.diagnostic(JSON.stringify(stats));
});

test('Latest Last Peal still has no-Bell full-heart routes, including active Unmoored restores',()=>{
 const id=17;
 for(const [mode,revision] of scoreSets){
  let motions=0;
  let g=new Game(id,e=>{if(e.kind==='undertowTell')motions++},mode,{revision});
  const buys=orders(id,mode,['B7 k5 B8 P2 A4 h3 e1 k6',2]);
  let restores=0,bossRestore=false;
  function replace(index,type){
   assert(g.sell(index));assert(g.build(index,type));
   for(const branch of [0,1,1])assert(g.upgrade(index,branch));
  }
  while(g.s.mode==='plan'){
   const w=g.s.wave+1;
   if(w===23){
    assert.equal(g.s.towers[3].type,'arc');
    replace(3,'bomb');
    assert.equal(g.s.towers[3].grade,5);
   }
   if(mode==='tempest'&&revision===1&&w===25)replace(0,'ember');
   while(buys.length){const [f,i,k]=buys[0];if(!g[f](i,k))break;buys.shift()}
   assert(g.start());
   while(g.s.mode==='sail'){
    g.step();
    if(g.s.mode==='sail'&&(g.s.tick%187===0||
      !bossRestore&&g.s.enemies.some(e=>e.unmooredMotion))){
     bossRestore ||= g.s.enemies.some(e=>!!e.unmooredMotion);
     const n=Game.restore(g.s,g.emit);assert(n);assert.deepEqual(n.s,g.s);
     n.paused=false;g=n;restores++;
    }
    assert(g.s.tick<7500);
   }
   assert.equal(g.s.life,6,'loss at '+mode+'/'+revision+' wave '+w);
  }
  assert.equal(g.s.mode,'won');assert.equal(g.s.uses,0);
  assert(restores>=25);
  if(revision===2)assert(motions&&bossRestore);
 }
});
