import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {HZ} from '../docs/catalog.js';
import {exercise,practiceBook,rescueWatch} from '../docs/practice.js';
import {forecastView} from '../docs/panels.js';
import {activityStore} from './earned-activities.mjs';

function run(g,peal=0){
  assert(g.start());
  let used=false;
  for(let i=0;i<6000&&g.s.mode==='sail';i++){
    if(peal&&i>=peal*HZ&&!used)used=g.ring();
    g.step()
  }
  assert.notEqual(g.s.mode,'sail');
  if(peal)assert(used)
}
test('the inherited watch is a valid Surge opening with a manual planning break',()=>{
  const events=[],g=rescueWatch(e=>events.push(e));
  assert.deepEqual(events,[]);
  const {s}=g;
  assert.equal(s.id,19);assert.equal(s.difficulty,'surge');
  const current=new Game(19,undefined,'surge');
  assert.equal(g.level,current.level);assert.equal(s.layout,current.s.layout);
  assert.deepEqual(g.level.waves,new Game(19,undefined,'surge',{layout:null}).level.waves);
  assert.equal(s.life,3);assert.equal(s.money,130);assert.equal(s.kills,7);
  assert.deepEqual(s.receipt,{wave:4,bounty:17,award:37,interest:0,balance:130});
  assert.equal(g.refund(0),115);assert.equal(g.refund(2),164);
  assert(Game.restore(s,()=>{},'surge'));
  assert.match(forecastView(g),/Gate A × 8 · Gate B × 7/);
  const initial=structuredClone(s);
  for(let i=0;i<300*HZ;i++)g.step();
  assert.deepEqual(s,initial);assert(g.active);
  assert.equal(exercise('unknown'),undefined);
  const prefs={speed:3,autoNext:true,muted:false};
  const drill=practiceBook(prefs),rescue=practiceBook(prefs,true);
  assert(!rescue.prefs.autoNext);assert(!drill.prefs.autoNext);
  rescue.prefs.speed=2;assert.equal(drill.prefs.speed,3);assert.equal(prefs.speed,3);
  assert.equal(prefs.autoNext,true);
});
test('unchanged west-only watch loses to the exposed gate, even with a single early or late peal',()=>{
  for(const delay of [0,3,6,9]){
    const g=exercise('rescue',undefined,activityStore());run(g,delay);
    assert.equal(g.s.mode,'lost');assert.equal(g.s.life,0);assert.equal(g.s.receipt,null);
    assert.equal(g.gates[1].leaks,3);assert.equal(g.gates[0].leaks,0);
    const native=g.s.layout==='portrait-coast-v1';
    if(!delay){assert.equal(g.s.kills-g.before,native?11:10);assert.equal(g.s.money,native?155:152)}
    const retry=exercise('rescue',undefined,activityStore());
    assert.equal(retry.s.life,3);assert.equal(retry.refund(2),164);
    assert.equal(retry.freeRefit,false);
  }
});
for(const rebuild of [false,true])test('Rescue Watch · '+(rebuild?'relocate the Mortar investment':'keep both west towers'),()=>{
  const g=exercise('rescue',undefined,activityStore()),s=g.s;
  if(rebuild){
    assert(g.sell(2));assert.equal(s.money,294);
    // The exact new lane rewards relocating this Harpoon to the real
    // deep-west stand; the old roster/cost/refund stay unchanged.
    const west=g.s.layout==='portrait-coast-v1'?11:2;
    for(const [index,type] of [[9,'arc'],[west,'dart'],[4,'shoal'],[6,'arc']])assert(g.build(index,type))
  }else{
    assert(g.build(8,'arc'));assert(g.upgrade(8,0))
  }
  assert.equal(s.money,rebuild?44:5);
  run(g);
  assert.equal(s.mode,'plan');
  assert.deepEqual(g.gates,[{stops:11,leaks:0},{stops:12,leaks:0}]);
  assert.deepEqual(s.receipt,{wave:5,bounty:44,award:37,interest:0,balance:rebuild?125:86});
  if(rebuild)assert(g.upgrade(4,0));
  assert.equal(s.money,rebuild?70:86);
  run(g);
  assert.deepEqual(g.gates,[{stops:28,leaks:0},{stops:8,leaks:0}]);
  assert.equal(s.kills-g.before,59);assert.equal(s.life,3);
  assert.deepEqual(s.receipt,{wave:6,bounty:49,award:37,interest:0,balance:rebuild?156:172});
  assert.equal(g.start(),false);
});
