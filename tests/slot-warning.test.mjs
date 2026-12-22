import test from 'node:test';
import assert from 'node:assert/strict';
import {LogBook,KEY,runKey} from '../docs/storage.js';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {stockTrial as trial} from './stock-save-fixture.mjs';
import {pauseView,optionsView} from '../docs/panels.js';
class Slots {
  rows=new Map();blocked=new Set();
  getItem(k){return this.rows.get(k)??null}
  setItem(k,v){if(!this.blocked.has(k))this.rows.set(k,v)}
  removeItem(k){if(!this.blocked.has(k))this.rows.delete(k)}
}
test('only the exact verified slot recovers its warning, across Settings and difficulty switches',()=>{
 const disk=new Slots(),b=new LogBook(disk);
 const watch=new Game(0);assert(b.checkpoint(watch));
 const victory=trial(0,'classic').game;victory.s.runId=watch.s.runId;assert(b.finish(victory));
 const replay=new Game(0);assert(b.checkpoint(replay));
 const extra=b.freeWatch(0);assert(extra);
 const mainKey=runKey(0),extraKey=runKey(0,'classic',true);
 const old=disk.getItem(mainKey);
 disk.blocked.add(mainKey);
 assert(replay.build(1,'dart'));assert.equal(b.checkpoint(replay),false);
 b.prefs.muted=true;assert(b.save());assert(b.checkpoint(extra));
 assert.match(pauseView(replay,b),/session only/);
 assert.match(optionsView(b,replay),/session only/);
 assert.match(pauseView(extra,b),/saved on your device/);
 assert.equal(disk.getItem(mainKey),old);
 disk.blocked.add(extraKey);
 assert(extra.build(2,'dart'));assert.equal(b.checkpoint(extra),false);
 assert(b.select('surge'));const surge=new Game(0,undefined,'surge');assert(b.checkpoint(surge));
 assert(b.watchSaved(surge));assert(b.select('classic'));
 assert.equal(b.runs.get(0).towers[1].type,'dart');
 assert.equal(b.freeRuns.get(0).towers[2].type,'dart');
 disk.blocked.delete(mainKey);assert(b.checkpoint(replay));assert(b.watchSaved(replay));
 assert.equal(b.watchSaved(extra),false);assert.match(pauseView(extra,b),/session only/);
 disk.blocked.delete(extraKey);assert(b.checkpoint(extra));
 assert(b.watchSaved(extra));assert.equal(b.unsavedWatches,false);
 disk.blocked.add(KEY);b.prefs.musicVolume=12;assert.equal(b.save(),false);
 assert(b.checkpoint(extra));assert(b.watchSaved(extra));assert(b.settingsPending);
 assert.match(optionsView(b,extra),/Settings are in this session only/);
 disk.blocked.delete(KEY);assert(b.save());assert.equal(b.settingsPending,false);
 const reopened=new LogBook(disk);
 assert.equal(reopened.runs.get(0).money,95);assert.equal(reopened.freeRuns.get(0).money,75);
 assert.equal(reopened.stars[0],3);assert.equal(reopened.prefs.musicVolume,12)
});
test('a stale or different state is never described as the saved watch',()=>{
 const disk=new Slots(),b=new LogBook(disk),game=new Game(0);
 assert(!b.watchSaved(game));assert(b.checkpoint(game));assert(b.watchSaved(game));
 assert(game.build(1,'dart'));assert(!b.watchSaved(game));
 assert(b.checkpoint(game));assert(b.watchSaved(game));
 const other=new LogBook(disk),second=Game.restore(other.runs.get(0));assert(second.sell(1));assert(other.checkpoint(second));
 assert(!b.watchSaved(game));assert.match(pauseView(game,b),/Another tab/)
});
