// Reproducible pressure sample, not a claim about every 32-bit seed.
// Storage tests cover mapping a durable victory to its own repeatable seed.
// Here we vary just that seed while holding the legally earned board fixed.
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {trial,orders,campaigns,additions} from '../tests/plans.mjs';
import {clone,spend} from '../tests/scenario.mjs';
const seeds=[1,6789,555,31,97021,7392,0,1337];
const results=[],recovery=[];
let restores=0,waves=0,peak=0,actions=0;
function carry(id,m,script){
 const r=trial(id,m,script);assert.equal(r.win,true);
 return {base:r.game.s,queue:orders(id,m,script).slice(r.order.flatMap(w=>w.acts).length)}
}
function extra({base,queue},seed){
 const id=base.id,mode=base.difficulty,q=queue.slice();
 let g=new Game(id,undefined,mode,{seed,free:true}),s=g.s;
 for(const k of ['money','uid','towers','life'])s[k]=clone(base[k]);
 assert.equal(g.level.waves.length,6);assert.equal(g.level.routes,levels[id].routes);
 let bodies=0;
 while(s.mode==='plan'){
  spend(g,q);const money=s.money,w=s.wave;assert.ok(g.start());
  let resumed=false;
  while(s.mode==='sail'){
   if(s.bell&&s.enemies.some(e=>g.left(e)<50))g.ring();
   g.step();bodies=Math.max(bodies,s.enemies.length);assert.ok(s.tick<7500);
   if(!resumed&&s.mode==='sail'&&s.tick>=101){
    const newer=Game.restore(s,undefined,mode);assert.ok(newer&&newer.paused);
    assert.deepEqual(newer.s,s);g=newer;s=g.s;g.paused=false;
    assert.equal(g.s.seed,seed);assert.ok(g.s.free);
    resumed=true;restores++
   }
   peak=Math.max(peak,s.enemies.length);actions=Math.max(actions,s.flights.length)
  }
  waves++;
  if(s.mode==='lost'){
   const copy=Game.restore(s);assert(copy?.retry());assert.equal(copy.s.money,money);
   break
  }
  const r=s.receipt;assert.ok(r&&r.wave===w+1);assert.equal(money+r.bounty+r.interest+r.award,s.money);
  assert.equal(r.award,g.level.stipend);assert.equal(s.money,r.balance)
 }
 assert.ok(Game.restore(s));assert.equal(s.mode==='won',s.life>0);
 const result={id,mode,seed,won:s.mode==='won',n:s.wave+1,life:s.life,bodies,balance:s.money};
 if(result.won){assert.equal(result.n,6);assert.equal(g.start(),false);g.step();assert.equal(s.money,result.balance)}
 return result
}
for(const {id,name}of levels){
 for(const mode of Object.keys(campaigns)){
  const start=carry(id,mode),original=JSON.stringify(start.base);
  if(id>=18)start.queue=orders(id,mode,additions[id].encore).filter(([,i])=>!start.base.towers[i]);
  const group=seeds.map(seed=>extra(start,seed));
  results.push(...group);assert.equal(JSON.stringify(start.base),original);
  const misses=group.filter(x=>!x.won);
  console.log(levels[id].ordinal,name,mode,group.length-misses.length+'/'+group.length,'base plans');
  for(const bad of misses){
   // A second full campaign, never a reroll or free refit of an old victory.
   let alt;
   if(id===17&&mode==='surge')alt=carry(id,mode,campaigns.tempest[id]);
   else if(id>=18){
    alt=carry(id,mode,additions[id].plans[1]);
    alt.queue=orders(id,mode,additions[id].otherEncore||additions[id].encore).filter(([,i])=>!alt.base.towers[i]);
   }else throw Error('Unexpected miss '+JSON.stringify(bad));
   const r=extra(alt,bad.seed);
   assert.ok(r.won);recovery.push(r);
   console.log('second formation from campaign start',r.seed,'won with',r.life,'hearts')
  }
 }
}
const summary={samples:results.length,baseWins:results.filter(r=>r.won).length,
 alternateWins:recovery.length,peak,actions,restores,waves};
assert.equal(summary.samples,576);assert.equal(summary.baseWins+summary.alternateWins,576);
assert.ok(peak<=100&&actions<=64);
console.log(summary);
mkdirSync('test-results',{recursive:true});
writeFileSync('test-results/encores.json',JSON.stringify({summary,results,recovery},null,2));
