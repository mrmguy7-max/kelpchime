// Integration controls for the six supplied designs. This is a repeatable
// sample of the infinite seed space, never a claim that all seeds will clear.
import test from 'node:test';
import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {difficulties} from '../docs/catalog.js';
import {additions,orders} from './plans.mjs';
import {run} from '../tools/bench.mjs';
import {Game} from '../docs/game.js';
import {spend,sail} from './scenario.mjs';

const expected={
 18:['Slackwater Steps',12,1,276,[206,126]],
 19:['Breakwater Mouth',12,2,333,[175,185]],
 20:['Convoy Wake',12,2,548,[251,276]],
 21:['Far Moorings',12,2,414,[239,259]],
 22:['Countercurrent Arch',20,2,813,[271,236]],
 23:['Lantern Nursery',20,2,914,[269,284]]
};
const seeds=[1,13,42,99,827];
for(const l of levels.slice(18)){
 test(l.name+' · 2 opening plans × 3 modes × 5 inherited six-wave encores',()=>{
  const {id}=l,[name,count,gates,kills,wallet]=expected[id];
  assert.equal(l.fixture,undefined);
  assert.equal(l.name,name);assert.equal(l.height,id===23?530:450);
  assert.equal(l.waves.length,count);assert.equal(l.routes.length,gates);
  const plans=additions[id].plans;
  assert.notEqual(plans[0][0],plans[1][0]);
  let played=0,extras=0;
  for(const mode of Object.keys(difficulties))for(const [opening,details]of plans.entries()){
    const r=run(id,mode,orders(id,mode,details),{restore:true,trace:true,bell:false});
    const end=r.game.s;
    assert.ok(r.win);assert.equal(end.uses,0);played++;
    assert.ok(r.master>0&&r.master<=count-3);
    const leak=id!==21||mode==='classic'?null:mode==='surge'?[3,'f',5,413,2]:[7,'scc',1,411,7];
    assert.equal(r.hp,leak?.[2]??6);
    assert.equal(r.stops,leak?.[3]??kills);
    assert.equal(r.cash,wallet[opening]-(leak?.[4]??0));
    if(leak)assert.equal(r.order[leak[0]-1].leaks,leak[1]);
    assert.equal(end.receipt.award,l.stipend);assert.equal(end.receipt.balance,r.cash);
    const prior=JSON.stringify(end);
    for(const seed of seeds){
      let g=new Game(id,undefined,mode,{free:true,seed});
      const {life,money,towers,uid}=structuredClone(end);
      Object.assign(g.s,{life,money,towers,uid});
      const q=orders(id,mode,opening===1&&additions[id].otherEncore||additions[id].encore).filter(([,i])=>!towers[i]);
      let bought=0;
      for(let w=0;w<6;w++){
        const acts=spend(g,q);bought+=acts.filter(([op])=>op==='build').length;
        assert.ok(acts.every(([,i])=>!end.towers[i]));
        assert.ok(g.s.money>=0);sail(g);
        assert.equal(g.s.mode,w<5?'plan':'won',l.name+' '+mode+' seed '+seed+' wave '+(w+1));
        assert.equal(g.s.receipt.wave,w+1);
        if(w<5){g=Game.restore(g.s);assert.ok(g)}
      }
      assert.ok(bought>0);assert.equal(g.s.life,life);assert.equal(g.s.uses,0);
      assert.equal(JSON.stringify(end),prior);extras++
    }
  }
  assert.deepEqual([played,extras],[6,30])
 })
}
test('Breakwater Mouth gives two waves of notice before its short gate, and abandoning that gate has a cost',()=>{
 const l=levels[19];
 assert.deepEqual(l.waves.slice(0,4).map(w=>w.lanes),[[0],[0],[0,1],[0,1]]);
 assert.deepEqual(l.waves.slice(2,4).map(w=>w.queue.filter(q=>q.lane===1).map(q=>q.kind)),[['b','b','b'],['f','f','f']]);
 assert.ok(l.routes[0].length>l.routes[1].length);
 const q=orders(19,'classic',['D4 k1 b3',0]);
 const oneSide=run(19,'classic',q,{trace:true,bell:false});
 assert.equal(oneSide.order[1].hp,6);
 assert.ok(oneSide.order.slice(2,4).some(o=>o.hp<6));
});
test('Far Moorings also supports a perfect alternate strategy on Surge and Tempest',()=>{
 for(const mode of ['surge','tempest']){
  const r=run(21,mode,orders(21,mode,additions[21][mode]),{restore:true,trace:true,bell:false});
  assert.deepEqual([r.hp,r.stops,r.cash,r.game.s.uses],[6,414,164,0])
 }
});
