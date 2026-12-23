import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {levelFor} from '../docs/levels.js';
import {coastLength} from '../docs/coast-scores.js';
import {beasts} from '../docs/catalog.js';
import {LogBook} from '../docs/storage.js';
import {currentRecipe} from './scenario.mjs';
import {orders} from './plans.mjs';
import {Memory} from './score3-custody-fixture.mjs';

const ids=[0,1,18];
const game=(id,pressureV1,mode='tempest',free=false)=>new Game(id,undefined,mode,{revision:3,free,pressureV2:false,...(pressureV1===undefined?{}:{pressureV1})});
const pay=(g,q)=>{while(q.length&&g[q[0][0]](q[0][1],q[0][2]))q.shift()};
const finish=(g,q)=>{g.paused=false;while(g.s.mode==='plan'||g.s.mode==='sail'){if(g.s.mode==='plan'){pay(g,q);assert(g.start())}while(g.s.mode==='sail'){g.step();assert(g.s.tick<10000)}}};
test('pressure pilot has exactly four affected late Tempest schedules and no changed earlier or bonus waves',()=>{
 for(let id=0;id<24;id++)for(const mode of ['classic','surge','tempest'])for(const free of [false,true]){
  const old=game(id,false,mode,free),fresh=game(id,undefined,mode,free);
  const pilot=!free&&mode==='tempest'&&(ids.includes(id)||id===4);
  if(!pilot){assert.deepEqual(old.level.waves,fresh.level.waves);assert.equal(fresh.s.pressureV1,undefined);continue}
  assert.equal(fresh.s.pressureV1,1);assert.equal(old.s.pressureV1,undefined);
  if(id===4){assert.deepEqual(old.level.waves.slice(0,-1),fresh.level.waves.slice(0,-1));assert.equal(fresh.level.waves.length,38);assert.equal(fresh.level.waves.at(-1).queue.length,old.level.waves.at(-1).queue.length+4);assert.equal(fresh.level.waves.at(-1).scale,old.level.waves.at(-1).scale);continue}
  assert.deepEqual(old.level.waves.slice(0,id===0?12:31),fresh.level.waves.slice(0,id===0?12:31));
  assert.equal(fresh.level.waves.length,coastLength(0,'tempest'));
  for(let i=12;i<32;i++)id===0?assert(fresh.level.waves[i].scale>old.level.waves[i].scale):assert.equal(fresh.level.waves[i].scale,old.level.waves[i].scale);
  for(let i=12;i<32;i++)assert.equal(fresh.level.waves[i].queue.length-old.level.waves[i].queue.length,
     i===31?(id===0?5:3):id===0&&i===29?old.level.waves[i].queue.length:0);
  assert.equal(fresh.level.waves[31].queue.filter(q=>beasts[q.kind].boss).length,0);
  assert.equal(fresh.level.waves[31].name,'Pearled vanguard');
  assert.notEqual(old.level.waves[31].name,fresh.level.waves[31].name);
 }
});
test('old paid Tempest watch retains prior wave rules through result, earns Freeplay, new start receives pilot',()=>{
 for(const id of ids){
  let old=game(id,false),q=orders(id,'tempest',currentRecipe(id,'tempest').slice(0,2),old.level.layout);
  old.s.runId='legacy-pressure-'+id;
  while(old.s.wave<12){pay(old,q);assert(old.start());while(old.s.mode==='sail')old.step();assert.equal(old.s.mode,'plan')}
  pay(old,q);assert(old.start());for(let t=0;t<120;t++)old.step();assert.equal(old.s.mode,'sail');
  const restored=Game.restore(structuredClone(old.s));assert(restored);assert.deepEqual(restored.s,old.s);assert.deepEqual(restored.wave,old.wave);
  finish(old,q.slice());finish(restored,q.slice());
  assert.equal(old.s.mode,'won');assert.deepEqual(restored.s,old.s);assert.equal(old.s.pressureV1,undefined);
  assert(Game.restore(old.s));const fresh=game(id);assert.equal(fresh.s.pressureV1,1);
  assert(!Game.restore({...fresh.s,pressureV1:2}));assert(!Game.restore({...game(id,false,'classic').s,pressureV1:1}));
  // Real earned first-island credit and bonus watch survive the old score.
  if(id===0){
    const store=new Memory(),book=new LogBook(store,false,true);
    assert(book.select('tempest',true,3));assert(book.finish(restored));
    const after=new LogBook(store,false,true);assert(after.select('tempest',true,3));
    assert.equal(after.stars[id],3);assert(after.canPlay(1));assert.deepEqual(after.wins.get(id),restored.s);
    const f=after.freeWatch(id);assert(f);assert.equal(f.s.pressureV1,undefined);assert.equal(f.level.waves.length,6);
    assert(f.start());for(let i=0;i<90;i++)f.step();assert(after.checkpoint(f));const resumed=after.freeWatch(id);assert.deepEqual(resumed.s,f.s);
  }
 }
});
test('new three Tempest ranked schedules retain genuine paid full-heart diverse clears and restore in flight',()=>{
 for(const id of ids){
  const g=game(id),q=orders(id,'tempest',currentRecipe(id,'tempest').slice(0,2),g.level.layout);
  g.s.runId='new-pressure-'+id;let checks=0;
  while(g.s.mode==='plan'){pay(g,q);assert(g.start());while(g.s.mode==='sail'){g.step();assert(g.s.tick<10000);if(g.s.tick===90&&g.s.mode==='sail'){const r=Game.restore(g.s);assert(r);assert.equal(r.s.pressureV1,1);assert.deepEqual(r.s,g.s);checks++}}}
  assert.equal(g.s.mode,'won');assert.equal(g.s.life,6);assert.equal(checks,32);assert(Game.restore(g.s));
 }
});
test('legacy underway watch can resume and restart to new pilot without stale tab overwrite',()=>{
 const store=new Memory(),first=new LogBook(store,false,true);assert(first.select('tempest',true,3));
 const old=game(0,false),q=orders(0,'tempest',currentRecipe(0,'tempest').slice(0,2),old.level.layout);
 while(old.s.wave<12){pay(old,q);assert(old.start());while(old.s.mode==='sail')old.step();assert.equal(old.s.mode,'plan')}
 pay(old,q);assert(old.start());for(let t=0;t<120;t++)old.step();assert(first.checkpoint(old));
 const second=new LogBook(store,false,true);assert(second.select('tempest',true,3));
 const resumed=Game.restore(second.runs.get(0));assert.deepEqual(resumed.s,old.s);assert.equal(resumed.s.pressureV1,undefined);
 const replacement=game(0);assert(second.checkpoint(replacement,true));assert.equal(replacement.s.pressureV1,1);assert.notEqual(replacement.s.runId,old.s.runId);
 old.step();assert.equal(first.checkpoint(old),false);
 const readback=new LogBook(store,false,true);assert(readback.select('tempest',true,3));
 assert.deepEqual(readback.runs.get(0),replacement.s);assert.equal(readback.stars[0],0);
});
