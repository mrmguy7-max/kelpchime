import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {masterMap,masterWatch} from '../docs/master-watch.js';
import {KEY} from '../docs/storage.js';
import {Disk,finalApproach,freeKey,key,open,seedWatch} from './save-controls-fixture.mjs';
import {sail,spend} from './scenario.mjs';

test('a valid full-length custom victory cannot reach ranked custody or replace paid Freeplay',()=>{
 const d=new Disk(seedWatch('free')),book=open(d),before=d.snapshot();
 const rounds=masterMap(0,'classic').waves.length;
 const game=masterWatch({version:1,id:0,mode:'classic',waves:rounds,effects:[[1,'fast']]},undefined,d);
 assert(game?.side?.master);assert(book.canPlay(0));
 assert.equal(game.level.layout,book.activeLayout(0));
 assert.equal(game.s.scoreRevision,book.revision);
 const q=[['build',1,'dart'],['build',3,'dart'],['upgrade',1,0],['upgrade',3,0],
  ['upgrade',1,1],['upgrade',3,1],['upgrade',1,1],['upgrade',3,1]];
 assert.equal(book.checkpoint(game),false);assert.equal(book.checkpoint(game,true),false);
 for(let w=1;w<=rounds;w++){
  spend(game,q);
  if(w===1){
   assert(game.start());game.step();
   assert.equal(game.s.mode,'sail');assert.equal(book.checkpoint(game),false);
   while(game.s.mode==='sail'){game.step();assert(game.s.tick<8500)}
  }else sail(game);
  assert.equal(game.s.life,6)
 }
 assert.equal(game.s.mode,'won');assert.equal(game.s.receipt.wave,rounds);
 assert(Game.restore(game.s,undefined,'classic'),'otherwise valid current-game receipt at this boundary');
 assert.equal(book.finish(game),false);assert.equal(book.credited(game),false);
 assert.deepEqual(d.snapshot(),before);
 const reopened=open(d),paid=JSON.parse(d.getItem(freeKey));
 assert.equal(paid.campaignRunId,reopened.wins.get(0).runId);
 assert.equal(reopened.freeWatch(0).s.runId,paid.state.runId);
 assert.equal(d.getItem(KEY),before[KEY]);assert.equal(d.getItem(key),null);
});

test('genuine ranked final progress and its own Freeplay still save through the same fence',()=>{
 const d=new Disk(seedWatch('free')),book=open(d),g=finalApproach();
 g.s.runId='new-legitimate-ranked-watch';
 assert(book.checkpoint(g,true));assert.equal(JSON.parse(d.getItem(key)).state.runId,g.s.runId);
 sail(g);assert.equal(g.s.mode,'won');assert(book.finish(g));assert(book.credited(g));
 const valid=book.freeWatch(0);assert(valid);
 const row=JSON.parse(d.getItem(freeKey));assert.equal(row.campaignRunId,g.s.runId);assert.equal(row.state.runId,valid.s.runId)
});
