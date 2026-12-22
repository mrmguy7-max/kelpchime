import test from 'node:test';
import assert from 'node:assert/strict';
import {LogBook,PREVIOUS,LEGACY,KEY,runKey} from '../docs/storage.js';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {stockTrial} from './stock-save-fixture.mjs';
import {LogBook as OldBook}from './released/docs/storage.js';
const clone=o=>JSON.parse(JSON.stringify(o));
export class Disk {
  data=new Map(); fail=false; discard=false; denyClear=false;
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){if(k===KEY&&this.fail)throw Error('disk full');if(k!==KEY||!this.discard)this.data.set(k,v)}
  removeItem(k){if(this.denyClear)throw Error('closed after keeper');this.data.delete(k)}
  get(k){return JSON.parse(this.getItem(k))}
}
const good=(disk,mode='classic')=>{
  const book=new LogBook(disk);book.select(mode);
  const game=stockTrial(0,mode,['d2 b5 k1 u4 d3',2]).game;
  assert.equal(game.s.mode,'won');
  const watch=new Game(0,undefined,mode);assert(book.checkpoint(watch));
  game.s.runId=watch.s.runId;
  return {game,book};
};
test('failed and silently discarded keeper writes preserve the settled watch for one exact retry',()=>{
 for(const kind of ['fail','discard']){
  const disk=new Disk(),{game,book}=good(disk);
  const old=disk.getItem(KEY);disk[kind]=true;
  assert.equal(book.finish(game),false);assert.equal(disk.getItem(KEY),old);
  assert.equal(book.stars[0],0);assert.equal(book.unlocked,0);
  assert.equal(book.freeWatch(0),null);
  const snapshot=disk.get(runKey(0)).state;
  assert.deepEqual(snapshot.receipt,game.s.receipt);
  assert.equal(snapshot.mode,'won');
  disk[kind]=false;
  const again=new LogBook(disk),resume=Game.restore(again.runs.get(0));
  assert.equal(resume.s.money,game.s.money);
  assert.equal(again.finish(resume),true);assert.equal(again.credited(resume),true);
  assert.equal(again.stars[0],3);assert.equal(again.unlocked,1);
  assert.equal(disk.getItem(runKey(0)),null);
  const once=disk.getItem(KEY);
  resume.step();assert.equal(again.finish(resume),true);
  assert.equal(disk.getItem(KEY),once);assert.equal(Object.keys(disk.get(KEY).charts.classic.wins).length,1);
 }
});
test('crash after receipt before cleanup, then stale preferences, cannot revive a settled watch',()=>{
 const disk=new Disk(),{game,book}=good(disk),stale=new LogBook(disk);
 disk.denyClear=true;
 assert(book.finish(game));assert.equal(disk.get(runKey(0)).state.mode,'won');disk.denyClear=false;
 const latest=clone(disk.get(KEY).charts.classic.wins[0]);
 stale.prefs.pauseEdit=false;stale.prefs.sfxVolume=21;stale.save();
 const after=new LogBook(disk);
 assert.equal(after.runs.has(0),false);assert.equal(after.stars[0],3);
 assert.deepEqual(after.wins.get(0),latest);assert.equal(after.chart.receipt.runId,game.s.runId);
 assert.equal(after.prefs.pauseEdit,false);assert.equal(after.prefs.sfxVolume,21);
});
test('saved optional watch inherits the money, layout and towers once and has six deterministic waves',()=>{
 const disk=new Disk(),{game,book}=good(disk);
 assert(book.finish(game));const before=disk.getItem(KEY);
 const extra=book.freeWatch(0);
 assert(extra&&extra.s.free);assert.equal(extra.level.waves.length,6);
 assert.equal(extra.s.life,game.s.life);assert.equal(extra.s.money,game.s.money);
 assert.deepEqual(extra.s.towers,game.s.towers);
 assert.notEqual(extra.s.runId,game.s.runId);assert.notEqual(extra.s.towers,game.s.towers);
 for(let i=0;i<extra.s.towers.length;i++)if(extra.s.towers[i])extra.sell(i);
 extra.start();for(let i=0;i<36;i++)extra.step();
 assert(book.checkpoint(extra));assert.equal(disk.getItem(KEY),before);assert.equal(disk.getItem(runKey(0)),null);
 const reload=new LogBook(disk),resumed=reload.freeWatch(0);
 assert.deepEqual(resumed.wave,extra.wave);assert.equal(resumed.paused,true);
 resumed.paused=false;while(resumed.s.mode==='sail')resumed.step();
 assert.equal(resumed.s.mode,'lost');assert(resumed.retry());assert.equal(resumed.freeRefit,true);
 assert.deepEqual(disk.get(KEY).charts.classic.wins[0].receipt,game.s.receipt);
 assert.equal(disk.getItem(KEY),before);
 reload.select('surge');assert.equal(reload.freeWatch(0),null);
 assert.equal(reload.checkpoint(resumed),false);
});
test('v1 and v2 content, rollback, future versions, difficulty and unrelated data survive',()=>{
 const disk=new Disk(),v2=new OldBook(disk);v2.prefs.reduced=true;v2.prefs.speed=3;v2.stars[0]=3;v2.save();
 disk.setItem('kelpchime.v2.classic.watch.7','legacy watch');disk.setItem(LEGACY,'predecessor');disk.setItem('someone-else','kept');
 const original=Object.fromEntries(disk.data),book=new LogBook(disk);
 assert.equal(book.total,0);assert.equal(book.prefs.reduced,true);assert.equal(book.prefs.speed,3);
 assert.equal(book.prefs.pauseEdit,true);assert.equal(book.prefs.autoNext,false);
 book.prefs.autoNext=true;book.prefs.pauseEdit=false;book.save();book.checkpoint(new Game(0));
 for(const [k,v]of Object.entries(original))assert.equal(disk.getItem(k),v);
 const data=disk.getItem(KEY);new OldBook(disk).save();assert.equal(disk.getItem(KEY),data);
 const v3=new LogBook(disk);assert.equal(v3.runs.has(0),true);assert.equal(v3.prefs.autoNext,true);assert.equal(v3.prefs.pauseEdit,false);
 disk.setItem(runKey(0),JSON.stringify({schema:7,special:'keep'}));
 assert.equal(v3.checkpoint(new Game(0),true),false);assert.equal(disk.get(runKey(0)).special,'keep');
 disk.setItem(KEY,JSON.stringify({schema:4,x:36}));assert.equal(v3.save(),false);assert.equal(disk.get(KEY).x,36);
 assert.equal(disk.getItem('someone-else'),'kept');
});
test('corrupt data cannot shift a mode, restore invalid health, or create loose combat actions',()=>{
 const disk=new Disk(),{game,book}=good(disk,'surge');
 assert.equal(Game.restore(game.s,undefined,'classic'),null);book.select('classic');assert.equal(book.finish(game),false);
 const g=new Game(8);g.build(1,'bomb');g.start();g.step();
 let s=clone(g.s);s.enemies[0].max++;assert.equal(Game.restore(s),null);
 s=clone(g.s);s.flights=[{due:0}];assert.equal(Game.restore(s),null);
 s=clone(g.s);s.towers[1].grade=7;assert.equal(Game.restore(s),null);
 s=clone(g.s);s.enemies[0].pushed=150;assert.equal(Game.restore(s),null);
});
