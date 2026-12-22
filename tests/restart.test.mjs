// Restart is a proposal. An ordinary checkpoint is already in play.
// Verify both identities and warning state while writes are unreliable.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LogBook,KEY,PREVIOUS,runKey} from '../docs/storage.js';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {stockTrial as trial} from './stock-save-fixture.mjs';
class Disk {
  rows=new Map([[PREVIOUS,'{"prefs":{"music":false}}'],['neighbor','preserve']]);
  blocked=null;silent=false;
  getItem(k){return this.rows.get(k)??null}
  setItem(k,v){
    if(k===this.blocked){
      if(this.silent)return;
      throw new DOMException('space','QuotaExceededError')
    }
    this.rows.set(k,v)
  }
  removeItem(k){this.rows.delete(k)}
}
function start(extra){
 const disk=new Disk(),b=new LogBook(disk);
 const original=new Game(0);assert(b.checkpoint(original));
 if(!extra)return {disk,b,original};
 const won=trial(0,'classic').game;won.s.runId=original.s.runId;
 assert(b.finish(won));return {disk,b,original:b.freeWatch(0)}
}
for(const extra of [false,true]){
 for(const silent of [false,true]){
   test((extra?'Freeplay':'Campaign')+' preserves active and durable watch on '+(silent?'discarded':'rejected')+' replacement',()=>{
     const {disk,b,original}=start(extra),slot=runKey(0,'classic',extra),saved=extra?b.freeRuns:b.runs;
     assert(original.build(extra?2:1,'dart'));assert(b.checkpoint(original));
     const prior=disk.getItem(slot),ledger=disk.getItem(KEY),observed=b.observed.get(slot),proposal=new Game(0);
     disk.blocked=slot;disk.silent=silent;
     if(extra)assert.equal(b.freeWatch(0,undefined,true),null);
     else assert.equal(b.checkpoint(proposal,true),false);
     assert.equal(saved.get(0),original.s);assert.equal(disk.getItem(slot),prior);
     assert.equal(b.observed.get(slot),observed);assert.ok(!b.unsavedWatches);
     assert.equal(disk.getItem(KEY),ledger);assert.ok(b.watchSaved(original));
     if(extra)assert.deepEqual(b.freeWatch(0).s,original.s);
     disk.blocked=null;
     const next=extra?b.freeWatch(0,undefined,true):proposal;
     if(!extra)assert(b.checkpoint(next,true));
     assert.notEqual(next.s.runId,original.s.runId);assert.ok(b.watchSaved(next));
     assert.equal(saved.get(0),next.s);
     // Even a late outgoing pagehide must not resurrect the retired watch.
     assert.equal(b.checkpoint(original),false);
     const reopened=new LogBook(disk);
     assert.deepEqual((extra?reopened.freeRuns:reopened.runs).get(0),next.s);
     assert.equal(disk.getItem(KEY),ledger);assert.equal(disk.getItem(PREVIOUS),'{"prefs":{"music":false}}');
     assert.equal(disk.getItem('neighbor'),'preserve')
   })
 }
 test((extra?'Freeplay':'Campaign')+' retains an earlier pending purchase through a rejected restart',()=>{
   const {disk,b,original}=start(extra),slot=runKey(0,'classic',extra),stored=disk.getItem(slot);
   disk.blocked=slot;assert(original.build(extra?2:1,'dart'));assert(!b.checkpoint(original));
   assert(b.watchPending(0,extra));
   if(extra)assert.equal(b.freeWatch(0,undefined,true),null);else assert(!b.checkpoint(new Game(0),true));
   assert.equal(disk.getItem(slot),stored);assert(!b.watchSaved(original));
   assert.equal((extra?b.freeRuns:b.runs).get(0),original.s);assert(b.watchPending(0,extra));
   assert(b.save());assert(b.select('surge'));assert(b.select('classic'));
   assert.deepEqual((extra?b.freeRuns:b.runs).get(0),original.s);
   disk.blocked=null;assert(b.checkpoint(original));assert(b.watchSaved(original));
   assert.deepEqual(JSON.parse(disk.getItem(slot)).state,original.s)
 })
}
test('evidence of a replacement between the last two slot reads wins over the local proposal',()=>{
 const {disk,b,original}=start(false),slot=runKey(0);
 const other=Game.restore(original.s);assert(other.build(1,'dart'));
 const later=JSON.stringify({schema:3,state:other.s});let reads=0;
 const get=disk.getItem.bind(disk);
 disk.getItem=k=>{if(k===slot&&++reads===2)disk.rows.set(slot,later);return get(k)};
 assert.equal(b.checkpoint(new Game(0),true),false);assert(b.conflict(0));
 assert.equal(disk.getItem(slot),later);assert.equal(b.runs.get(0),original.s)
});
test('a failed first Freeplay creation does not invent a resume slot',()=>{
 const {disk,b,original}=start(false),slot=runKey(0,'classic',true);
 const win=trial(0,'classic').game;win.s.runId=original.s.runId;assert(b.finish(win));
 const ledger=disk.getItem(KEY);disk.blocked=slot;
 assert.equal(b.freeWatch(0),null);assert.equal(b.freeRuns.size,0);assert(!b.unsavedWatches);
 assert.equal(disk.getItem(slot),null);assert.equal(disk.getItem(KEY),ledger);
 disk.blocked=null;const extra=b.freeWatch(0);assert(extra);
 assert.equal(JSON.parse(disk.getItem(slot)).state.runId,extra.s.runId)
});
test('a rejected replacement in a different difficulty cannot change earned ratings or a previous run',()=>{
 const {disk,b,original}=start(false),classic=disk.getItem(runKey(0));
 for(const difficulty of ['surge','tempest']){
   assert(b.select(difficulty));const live=new Game(0,undefined,difficulty);
   assert(b.checkpoint(live));const slot=runKey(0,difficulty),old=disk.getItem(slot);
   disk.blocked=slot;assert(!b.checkpoint(new Game(0,undefined,difficulty),true));
   assert.equal(disk.getItem(slot),old);assert.equal(b.runs.get(0),live.s);
   assert.equal(b.total,0);disk.blocked=null;
 }
 assert(b.select('classic'));assert.deepEqual(b.runs.get(0),original.s);assert.equal(disk.getItem(runKey(0)),classic)
});
