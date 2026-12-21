// Produce old private saves under the unflagged rules in an isolated process.
// Every placement, purchase, upgrade, sale and opening uses the game API.
import {opening} from '../tools/lace.mjs';
import {Game} from '../docs/game.js';
import assert from 'node:assert/strict';
const start=opening(),paid=Game.restore(start);
// The old campaign selected its nearest preset at placement. Replay that
// explicit choice in this legacy fixture and retain the old receipt below.
assert(paid.build(0,'ram'));assert(paid.turn(0,paid.s.towers[0].link));assert(paid.start());
while(paid.s.mode==='sail')paid.step();
assert.deepEqual([paid.s.life,paid.s.money,paid.s.wave],[5,176,3]);
for(const i of [0,1,3,6])assert(paid.sell(i));
const empty=paid.s;
assert.equal(empty.money,396);
const states=[],rows=[];
for(const k of ['ram','urchin','loom'])for(let i=0;i<10;i++){
  const g=Game.restore(empty);
  if(!g.build(i,k))continue;
  for(const branch of [[],[0],[0,0],[0,1],[0,0,0],[0,1,1]]){
    const test=Game.restore(g.s);
    for(const step of branch)assert(test.upgrade(i,step));
    for(const q of test.options(i)){
      if(test.s.towers[i].link!==q.key)assert(test.turn(i,q.key));
      const sim=Game.restore(test.s);assert(sim);
      if(k==='ram')assert(sim.turn(i,{degrees:279.6}));
      assert(sim.start());assert(Game.restore(sim.s));
      rows.push([i,sim.s])
    }
  }
}
const inFlight=Game.restore(start);
assert(inFlight.build(0,'ram'));assert(inFlight.turn(0,{degrees:87}));assert(inFlight.start());
while(!inFlight.s.flights.some(f=>f.type==='ram')&&inFlight.s.mode==='sail')inFlight.step();
assert.equal(inFlight.s.mode,'sail');assert(Game.restore(inFlight.s));
console.log(JSON.stringify({start,rows,legacyStroke:inFlight.s}));
