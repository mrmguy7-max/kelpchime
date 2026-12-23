import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {keelChoices} from '../docs/keel.js';
import {currentCheckpoint,clone} from './scenario.mjs';
const id=4,mode='tempest',revision=normalScore(mode);
// Preserve the previous approved pursuit exactly; current common stats + new pursuit are separately qualified.
const paid=()=>{const g=currentCheckpoint(id,38,mode).game;delete g.s.pressureV2;return Game.restore(g.s)};
const finish=g=>{g.paused=false;assert(g.start());for(const line of [g.s.towers,g.s.checkpoint.towers])for(const t of line)if(t?.type==='keel')delete t.keelCadenceV1;while(g.s.mode==='sail')g.step()};
test('fresh final pursuit is versioned and exact; old in-flight watch preserves its original 26 swimmers',()=>{
 const g=paid(),oldState=clone(g.s);assert.equal(g.s.pressureV1,1);delete oldState.pressureV1;
 const old=Game.restore(oldState);assert(old);assert.equal(old.wave.queue.length,26);assert.equal(g.wave.queue.length,30);
 assert.deepEqual(g.level.waves.slice(0,-1),old.level.waves.slice(0,-1));assert.equal(g.wave.scale,old.wave.scale);
 const amended=old.wave.queue.map((q,i)=>q.kind==='r'&&i>=24?{...q,kind:'f'}:q);amended.push(...Array.from({length:4},(_,j)=>({kind:'f',lane:1,tick:705+j*42})));assert.deepEqual(g.wave.queue,amended);
 for(const room of [old,g]){assert(room.start());for(let n=0;n<120;n++)room.step();assert.equal(room.s.mode,'sail');const restored=Game.restore(clone(room.s));assert(restored);assert.deepEqual(restored.wave,room.wave);assert.deepEqual(restored.s,room.s);restored.paused=false;while(room.s.mode==='sail'){room.step();restored.step()}assert.deepEqual(restored.s,room.s);assert.equal(room.s.mode,'won')}
});
test('final pursuit needs help across every standalone max Keel choice and both branches, but five real paid strategies clear',()=>{
 let solo=0;
 for(const i of new Game(id).level.pads.keys())for(const branch of [0,1]){
  const g=new Game(id,undefined,mode,{revision,pressureV2:false});g.s.wave=g.level.waves.length-1;g.s.money=825;if(!g.build(i,'keel'))continue;
  for(const b of [0,branch,branch])assert(g.upgrade(i,b));
  for(const aim of [undefined,...keelChoices(g,i,g.s.towers[i])]){
   const a=new Game(id,undefined,mode,{revision});a.s=clone(g.s);if(aim)a.s.towers[i].keelAim=aim;finish(a);assert.notEqual(a.s.mode,'won');solo++
  }
 }
 assert.equal(solo,50);
 const base=paid(),plans=[[],
 [['build',7,'dart'],['upgrade',7,0],['upgrade',7,1],['upgrade',7,1],['build',8,'dart'],['upgrade',8,0],['upgrade',8,0],['upgrade',8,0]],
 [['sell',5],['build',5,'keel'],['upgrade',5,0],['upgrade',5,1],['upgrade',5,1],['build',7,'lens'],['upgrade',7,0],['upgrade',7,1],['upgrade',7,1]],
 [['sell',6],['build',6,'keel'],['upgrade',6,0],['upgrade',6,0],['upgrade',6,0],['sell',2],['build',2,'loom'],['upgrade',2,0],['upgrade',2,1],['upgrade',2,1],['build',7,'ram'],['upgrade',7,0],['upgrade',7,0],['upgrade',7,0],['build',8,'bomb']],
 [['sell',1],['build',1,'urchin'],['upgrade',1,0],['upgrade',1,1],['upgrade',1,1],['sell',2],['build',2,'dart'],['upgrade',2,0],['upgrade',2,0],['upgrade',2,0],['build',7,'dart'],['upgrade',7,0],['upgrade',7,1],['upgrade',7,1],['build',8,'urchin']]];
 for(const commands of plans){const g=Game.restore(clone(base.s));assert(g);for(const [f,i,k]of commands)assert(g[f](i,k),[f,i,k].join(' '));const life=g.s.life;finish(g);assert.equal(g.s.mode,'won');assert.equal(g.s.life,life);assert.equal(g.s.uses,base.s.uses)}
});
