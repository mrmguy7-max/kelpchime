// Persistence contracts. The original v2 cases remain frozen under released/.
import assert from 'node:assert/strict';
import test from 'node:test';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {Game as CurrentGame} from '../docs/game.js';
import {KEY,runKey,LEGACY,PREVIOUS,LogBook} from '../docs/storage.js';
import {stockTrial as trial} from './stock-save-fixture.mjs';
import {clone,sail} from './scenario.mjs';

class Store {
  map=new Map(); fail=new Set(); offline=false; noDelete=false;
  getItem(k){if(this.offline)throw Error('not readable');return this.map.get(k)??null}
  setItem(k,v){if(this.fail.has(k))throw Error('not writable');this.map.set(k,String(v))}
  removeItem(k){if(this.noDelete)throw Error('no cleanup');this.map.delete(k)}
  json(k){return JSON.parse(this.getItem(k))}
  put(k,s){this.setItem(k,JSON.stringify(s))}
}
function victory(book,id=0){
  const g=trial(id,book.difficulty).game;assert.equal(g.s.mode,'won');
  const intro=new Game(id,undefined,book.difficulty);
  assert.ok(book.checkpoint(intro,true));g.s.runId=intro.s.runId;
  return g
}

test('old Auto-start keeps its three seconds. Only an explicit zero selects Instant',()=>{
 for(const saved of [undefined,null,'0',false,0,3,99]){
   const disk=new Store();disk.put(KEY,{schema:3,prefs:{autoNext:true,autoDelay:saved,pauseEdit:false}});
   const book=new LogBook(disk);
   assert.equal(book.prefs.autoDelay,saved===0?0:3);assert.equal(book.prefs.autoNext,true);
   assert.equal(book.prefs.pauseEdit,false)
 }
 const disk=new Store(),book=new LogBook(disk);
 assert.equal(book.prefs.autoDelay,3);assert.equal(book.prefs.autoNext,false);assert.equal(book.prefs.pauseEdit,true);
 book.prefs.autoDelay=0;book.prefs.autoNext=true;assert(book.save());
 assert.equal(new LogBook(disk).prefs.autoDelay,0)
});

test('stable island and mode keys, independent ledgers and exact saved identity',()=>{
  assert.deepEqual([KEY,PREVIOUS,LEGACY],['kelpchime.v3.keeper','kelpchime.v2.keeper','kelpchime.keeper']);
  assert.equal(runKey(2,'surge'),'kelpchime.v3.surge.watch.2');
  assert.equal(runKey(2,'surge',true),'kelpchime.v3.surge.free.2');
  const s=new Store(),b=new LogBook(s,true);
  assert.equal(b.prefs.reduced,true);assert.equal(b.finish(new Game()),false);
  assert.equal(b.checkpoint(new Game(1)),false);
  assert(b.finish(victory(b)));const watch=new Game(1);assert(b.checkpoint(watch));
  const old=s.getItem(runKey(1)),score=b.total;
  assert.equal(b.select('constructor'),false);assert.equal(b.select('surge'),true);
  assert.equal(b.total,0);assert.equal(b.checkpoint(watch),false);
  assert.ok(b.finish(victory(b)));assert.equal(b.freeWatch(1),null);
  assert.equal(b.total,3);assert.equal(s.getItem(runKey(1)),old);
  const loaded=new LogBook(s);loaded.select('classic');
  assert.equal(loaded.total,score);assert.deepEqual(loaded.runs.get(1),watch.s);
  assert.equal(loaded.wins.get(0).difficulty,'classic');
});

test('future, unreadable and malformed slots never corrupt an unrelated watch',()=>{
 const s=new Store();s.put(KEY,{schema:3,prefs:{speed:'x',musicVolume:102,pauseEdit:'yes'},selected:'toString'});
 s.put(runKey(0),{schema:3,state:{runId:'old',difficulty:'classic',mode:'lost'}});
 s.put(runKey(0,'classic',true),{schema:44,unknown:[1,2]});
 const b=new LogBook(s);assert.equal(b.prefs.speed,1);assert.equal(b.prefs.musicVolume,42);
 assert.equal(b.prefs.pauseEdit,true);assert.equal(b.difficulty,'classic');
 assert.equal(b.runs.size,0);const g=new Game();assert.ok(b.checkpoint(g));
 assert.deepEqual(s.json(runKey(0)).state,g.s);
 s.offline=true;assert.equal(b.checkpoint(g),false);assert.equal(b.save(),false);
 s.offline=false;assert.equal(b.protected(0),false);assert.equal(b.checkpoint(g),true);
 const old=s.getItem(runKey(0,'classic',true));assert(b.finish(victory(b)));
 assert.equal(b.freeWatch(0),null);assert.equal(s.getItem(runKey(0,'classic',true)),old);
 const noStorage=new LogBook(null);assert.equal(noStorage.writable,false);
 assert.equal(noStorage.checkpoint(g),false);assert.equal(noStorage.runs.get(0).runId,g.s.runId);
 assert.equal(noStorage.freeWatch(0),null)
});

test('same-run stale saves and obsolete victories cannot roll back a replay from another tab',()=>{
 const s=new Store(),a=new LogBook(s),g=new Game();assert(a.checkpoint(g));
 const b=new LogBook(s),old=Game.restore(b.runs.get(0));
 assert(g.build(1,'dart'));assert(a.checkpoint(g));const snapshot=s.getItem(runKey(0));
 assert.equal(b.checkpoint(old),false);assert.equal(b.conflict(0),true);
 assert.equal(s.getItem(runKey(0)),snapshot);
 const first=victory(a);assert(a.finish(first));
 const stale=new LogBook(s),oldFree=stale.freeWatch(0);assert.ok(oldFree);
 const second=victory(a);assert.notEqual(second.s.runId,first.s.runId);assert(a.finish(second));
 const newer=s.getItem(KEY);assert.equal(stale.finish(first),false);
 assert.equal(s.getItem(KEY),newer);assert.equal(s.getItem(runKey(0)),null);
 assert.equal(stale.freeWatch(0,undefined,true),null);
 const reload=new LogBook(s);assert.equal(reload.wins.get(0).runId,second.s.runId);
 assert.equal(reload.freeRuns.has(0),false);
 assert.equal(stale.checkpoint(oldFree),false,'new victory protects the existing slot before opt-in');
 const fresh=reload.freeWatch(0);assert.notEqual(fresh.s.runId,oldFree.s.runId);
 assert.notEqual(fresh.s.seed,oldFree.s.seed);
 assert.equal(stale.checkpoint(oldFree),false);assert.equal(s.json(runKey(0,'classic',true)).state.runId,fresh.s.runId);
});

test('a replay only supersedes its own Freeplay after the new victory is durable',()=>{
 const disk=new Store(),book=new LogBook(disk);
 assert(book.finish(victory(book)));const first=book.freeWatch(0);
 assert(first.start());first.step();assert(book.checkpoint(first));
 const key=runKey(0,'classic',true),original=disk.getItem(key);
 assert(book.finish(victory(book,1)));assert(book.freeWatch(1));
 const island=runKey(1,'classic',true),neighbour=disk.getItem(island);
 assert(book.select('surge'));assert(book.finish(victory(book)));assert(book.freeWatch(0));
 const surge=runKey(0,'surge',true),harder=disk.getItem(surge);
 assert(book.select('classic'));
 const second=victory(book);
 assert.deepEqual(new LogBook(disk).freeWatch(0).s,first.s,'unfinished replay');
 disk.fail.add(KEY);assert.equal(book.finish(second),false);
 assert.deepEqual(book.freeRuns.get(0),first.s);
 assert.equal(disk.getItem(key),original);
 disk.fail.clear();assert(book.finish(second));
 assert.equal(book.freeRuns.has(0),false);assert.equal(book.checkpoint(first),false);
 const fresh=new LogBook(disk);assert.equal(fresh.freeRuns.has(0),false);
 assert.equal(disk.getItem(key),original,'no eager deletion');
 disk.fail.add(key);assert.equal(fresh.freeWatch(0),null);
 assert.equal(fresh.freeRuns.has(0),false);assert.equal(disk.getItem(key),original);
 disk.fail.clear();const next=fresh.freeWatch(0);
 assert.notEqual(next.s.runId,first.s.runId);assert.equal(next.s.wave,0);
 assert.equal(disk.json(key).campaignRunId,second.s.runId);
 assert.equal(disk.getItem(island),neighbour);assert.equal(disk.getItem(surge),harder)
});

test('legacy Freeplay uses the existing seed, new envelopes require the actual winning run',()=>{
 const disk=new Store(),book=new LogBook(disk),key=runKey(0,'classic',true);
 assert(book.finish(victory(book)));const first=book.freeWatch(0);
 assert(first.start());first.step();assert(book.checkpoint(first));
 const legacy={schema:3,state:clone(first.s)};disk.put(key,legacy);
 const reopened=new LogBook(disk),resumed=reopened.freeWatch(0);
 assert.deepEqual(resumed.s,first.s);assert.deepEqual(disk.json(key),legacy,'read only');
 assert(reopened.checkpoint(resumed));assert.deepEqual(disk.json(key),legacy,'unchanged reopen does not rewrite the envelope');
 resumed.paused=false;resumed.step();assert.notDeepEqual(resumed.s,legacy.state);
 assert(reopened.checkpoint(resumed));
 assert.equal(disk.json(key).campaignRunId,reopened.wins.get(0).runId);
 const tagged=disk.json(key);tagged.campaignRunId='a different win with the same seed';disk.put(key,tagged);
 assert.equal(new LogBook(disk).freeRuns.has(0),false);
 disk.put(key,legacy);
 const replay=new LogBook(disk),next=victory(replay);assert(replay.finish(next));
 assert.equal(new LogBook(disk).freeRuns.has(0),false,'legacy seed belongs to prior win');
 assert.deepEqual(disk.json(key),legacy);
});
test('failed staging and keeper preserve the last verified watch, then retry only once',()=>{
 const disk=new Store(),book=new LogBook(disk),g=victory(book);
 const previous=disk.getItem(runKey(0));disk.fail.add(KEY);disk.fail.add(runKey(0));
 assert.equal(book.finish(g),false);assert.equal(disk.getItem(runKey(0)),previous);
 assert.equal(book.stars[0],0);assert.equal(book.freeWatch(0),null);
 assert.equal(book.runs.get(0).receipt.balance,g.s.money);
 assert.equal(new LogBook(disk).runs.get(0).mode,'plan');
 disk.fail.clear();assert.ok(book.finish(g));const after=disk.getItem(KEY);
 assert.equal(disk.getItem(runKey(0)),null);assert.ok(book.finish(g));assert.equal(disk.getItem(KEY),after)
});

test('failed free completion is retryable, successful terminal markers survive failed cleanup',()=>{
 const disk=new Store(),b=new LogBook(disk),g=victory(b);assert.ok(b.finish(g));
 const original=disk.getItem(KEY);
 const bonus=b.freeWatch(0),key=runKey(0,'classic',true);
 while(bonus.s.mode==='plan')sail(bonus,true);
 assert.equal(bonus.s.mode,'won');const latest=disk.getItem(key);
 disk.fail.add(key);assert.equal(b.finish(bonus),false);assert.equal(disk.getItem(key),latest);
 assert.equal(b.freeRuns.get(0).mode,'won');assert.equal(disk.getItem(KEY),original);
 disk.fail.clear();disk.noDelete=true;assert.ok(b.finish(bonus));
 assert.equal(disk.json(key).state.mode,'won');assert.equal(disk.getItem(KEY),original);
 const reload=new LogBook(disk);assert.equal(reload.freeRuns.has(0),false);
 const extra=reload.freeWatch(0);assert.equal(extra.s.wave,0);assert.equal(extra.s.seed,bonus.s.seed);
 assert.equal(extra.s.money,g.s.money);assert.equal(disk.getItem(KEY),original)
});

test('untrusted checkpoint cannot inject a duplicate tower, phantom enemy or illegal rewind',()=>{
 const g=new Game(8);assert(g.build(1,'dart'));assert(g.build(3,'bomb'));g.start();g.step();
 for(const damage of [
  s=>{s.checkpoint.towers[3].uid=s.checkpoint.towers[1].uid},
  s=>{s.checkpoint.uid=0},s=>{s.enemies[0].id=s.serial+1},s=>{s.enemies[0].phase=3},
  s=>{s.enemies[0].traces=[{by:1,site:98,end:0,rate:60,left:2,debt:0}]},
  s=>{s.checkpoint.kills=1},s=>{s.checkpoint.life=1},s=>{s.enemies[0].stun=99999}
 ]){
    const copy=clone(g.s);damage(copy);assert.equal(Game.restore(copy),null)
 }
 assert.ok(Game.restore(g.s))
});

test('a Jellypod popped on the exit step produces a reloadable brood',()=>{
 const g=new Game(8);g.start();g.step();
 const end=g.level.routes[0].length;
 const parent=g.spawn('j',0,end-.01);g.s.enemies.pop();g.move(parent);assert.ok(parent.d>end);
 parent.hp=0;g.resolve(parent);
 assert.equal(g.s.enemies.at(-3).d,end);assert.ok(Game.restore(g.s))
});

test('an unsupported layout envelope is protected without affecting the other route',()=>{
 const disk=new Store(),book=new LogBook(disk),old=new Game(0),fresh=new CurrentGame(0);
 const geometry=fresh.s.layout,oldKey=runKey(0),newKey=runKey(0,'classic',false,1,geometry);
 assert(geometry);assert.notEqual(oldKey,newKey);
 assert(book.checkpoint(old));assert(book.checkpoint(fresh));
 for(const [protectedKey,otherKey,protectedGame,otherGame,protectedLayout] of [
  [newKey,oldKey,fresh,old,geometry],[oldKey,newKey,old,fresh,null]
 ]){
  const future={...disk.json(protectedKey),schema:44};
  const valid=disk.getItem(protectedKey);disk.put(protectedKey,future);
  const reopened=new LogBook(disk);
  assert(reopened.protected(0,false,protectedLayout));
  assert.equal(reopened.checkpoint(protectedGame,true),false);
  assert.deepEqual(disk.json(protectedKey),future);
  const healthy=reopened.state(0,'runs',otherGame.s.layout??null);
  assert.deepEqual(healthy,otherGame.s);
  const changed=CurrentGame.restore(healthy);assert(changed.build(1,'dart'));
  assert(reopened.checkpoint(changed));assert.deepEqual(disk.json(otherKey).state,changed.s);
  Object.assign(otherGame.s,changed.s);
  disk.setItem(protectedKey,valid);
 }
});
