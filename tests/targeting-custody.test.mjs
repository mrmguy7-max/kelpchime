import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Game,priorityOf} from '../docs/game.js';
import {KEY} from '../docs/storage.js';
import {masterWatch} from '../docs/master-watch.js';
import {Disk,finalApproach,freeKey,key,layout,revision,open,seedWatch} from './save-controls-fixture.mjs';
import {sail} from './scenario.mjs';

const parse=(d,k)=>JSON.parse(d.getItem(k));
const current=(d,k=key)=>parse(d,k)?.state;
const state=(book)=>Game.restore(book.runs.get(0),undefined,'classic');
const oldDir=process.env.KELP_TARGETING_OLD_DOCS;
const trustedOld=[
 '5e85a75695709bbfe813554573c9994b985060d0c9d9796b485a391064a8604e', // pinned pre-targeting 1ab
 'd6a878f1219f00bad6f4c4eb8741b94e5c00925ad3d8af214fe30c676f07f5e6'  // released 3390
];
async function previous(){
 const actual=createHash('sha256').update(readFileSync(resolve(oldDir,'sw.js'))).digest('hex');
 assert(trustedOld.includes(actual),'Must use unchanged pre-targeting documents');
 const mod=f=>import(pathToFileURL(resolve(oldDir,f+'.js')));
 return {...await mod('game'),...await mod('storage')}
}

test('selected aim survives current save, suspended-flight checkpoint, and an actual loss/Rewind',()=>{
 const d=new Disk(),book=open(d),g=new Game(0,undefined,'classic',{layout,revision});
 assert(g.build(1,'dart')&&g.aim(1,'Last')&&book.checkpoint(g));
 const first=d.getItem(key),slot=parse(d,key);
 assert.equal(slot.state.towers[1].aim,'First');assert.equal(slot.state.towers[1].aimExtra,'Last');
 assert.equal(slot.aimV1,slot.state.runId);
 const b=open(d),h=state(b);
 assert.equal(priorityOf(h.s.towers[1]),'Last');
 assert(b.checkpoint(h));assert.equal(d.getItem(key),first,'unmodified reopen never rewrites');
 assert(h.start());h.step();assert(h.aim(1,'Weak')&&b.checkpoint(h));
 const saved=parse(d,key);
 assert.equal(saved.state.towers[1].aimExtra,'Weak');
 assert.equal(saved.state.checkpoint.towers[1].aimExtra,'Last');
 const c=open(d),resumed=state(c);assert(resumed.paused);
 assert.equal(priorityOf(resumed.s.towers[1]),'Weak');
 resumed.paused=false;assert(resumed.sell(1)); // The resulting breach is real.
 while(resumed.s.mode==='sail'){resumed.step();assert(resumed.s.tick<6500)}
 assert.equal(resumed.s.mode,'lost');assert(c.checkpoint(resumed));
 const d2=open(d),lost=state(d2);assert(lost.retry());
 assert.equal(priorityOf(lost.s.towers[1]),'Last');
 assert(d2.checkpoint(lost));
 assert.equal(priorityOf(state(open(d)).s.towers[1]),'Last');
 assert(lost.aim(1,'Strong')&&d2.checkpoint(lost));
 assert.equal(parse(d,key).aimV1,undefined);
 assert.equal(priorityOf(state(open(d)).s.towers[1]),'Strong');
});

test('an unstamped current-compatible envelope cannot resurrect an opaque aim field',()=>{
 const d=new Disk(seedWatch()),a=open(d),g=state(a);
 assert(g.aim(1,'Weak')&&a.checkpoint(g));
 const overwritten=parse(d,key);delete overwritten.aimV1;
 d.setItem(key,JSON.stringify(overwritten));
 const unchanged=d.getItem(key),b=open(d),loaded=state(b);
 assert.equal(loaded.s.towers[1].aimExtra,undefined);assert.equal(priorityOf(loaded.s.towers[1]),'First');
 assert(b.watchSaved(loaded));assert(b.checkpoint(loaded));assert.equal(d.getItem(key),unchanged);
 overwritten.aimV1='not the same run';d.setItem(key,JSON.stringify(overwritten));
 assert.equal(priorityOf(state(open(d)).s.towers[1]),'First');
 overwritten.aimV1=overwritten.state.runId;overwritten.state.towers[1].aimExtra='bad choice';d.setItem(key,JSON.stringify(overwritten));
 assert.equal(priorityOf(state(open(d)).s.towers[1]),'First');
 overwritten.state.towers[1].aim='Last';d.setItem(key,JSON.stringify(overwritten));
 assert.equal(state(open(d)),null,'raw Last is still forbidden in the older aim field');
});

function paidGame(){
 const d=new Disk(seedWatch('ranked')),book=open(d),g=state(book);
 assert(g.aim(1,'Weak')&&g.build(0,'dart')&&book.checkpoint(g));
 sail(g);assert.equal(g.s.mode,'won');assert(book.finish(g));
 return {d,g};
}
test('current paid Freeplay inherits the actual owned ranked aiming setup, side challenges do not touch it',()=>{
 const {d,g}=paidGame(),win=open(d).wins.get(0);
 assert.equal(priorityOf(win.towers[1]),'Weak');assert.equal(win.aimV1,undefined);
 const raw=parse(d,KEY).charts.classic.coastScore.coastWins[0];
 assert.equal(raw.aimV1,g.s.runId);
 const fresh=open(d).freeWatch(0);
 assert.equal(priorityOf(fresh.s.towers[1]),'Weak');assert.equal(parse(d,freeKey).aimV1,fresh.s.runId);
 assert.equal(parse(d,freeKey).campaignRunId,g.s.runId);
 const sideDisk=new Disk(seedWatch('paid')),book=open(sideDisk),before=sideDisk.snapshot();
 const trial=masterWatch({version:1,id:0,mode:'classic',waves:1},undefined,sideDisk);
 assert(trial?.side?.master);assert(trial.build(1,'dart')&&trial.aim(1,'Last'));
 assert.equal(book.checkpoint(trial),false);
 sail(trial);assert.deepEqual(sideDisk.snapshot(),before);
});

test('exact pre-targeting build reads without a write, and its full legacy cycle invalidates extended aim', {skip:!oldDir},async()=>{
 const Old=await previous(),d=new Disk(seedWatch()),a=open(d),g=state(a);
 assert(g.aim(1,'Last')&&a.checkpoint(g));
 const bytes=d.getItem(key);
 const old=new Old.LogBook(d,false,true);
 const restored=Old.Game.restore(old.runs.get(0),undefined,'classic');
 assert.equal(restored.s.towers[1].aim,'First');assert(old.checkpoint(restored));
 assert.equal(d.getItem(key),bytes);assert.equal(priorityOf(state(open(d)).s.towers[1]),'Last');
 for(const name of ['Strong','Hunt','First']){
  assert(restored.aim(1,name));assert(old.checkpoint(restored));
 }
 assert.equal(parse(d,key).aimV1,undefined);
 assert.equal(current(d).towers[1].aimExtra,'Last','old Game copied unknown text, not the envelope opt-in');
 const latest=open(d),loaded=state(latest),foreignBytes=d.getItem(key);
 assert.equal(priorityOf(loaded.s.towers[1]),'First');
 assert(latest.checkpoint(loaded));assert.equal(d.getItem(key),foreignBytes);
});

test('exact pre-targeting paid Freeplay works in fallback, remains its own lineage after re-upgrade', {skip:!oldDir},async()=>{
 const Old=await previous(),{d,g}=paidGame();
 const originalReceipt=d.getItem(KEY);
 const legacyBook=new Old.LogBook(d,false,true),legacy=legacyBook.freeWatch(0);
 assert.equal(legacy.s.towers[1].aim,'First');assert(legacy.start());legacy.step();assert(legacyBook.checkpoint(legacy));
 assert.equal(parse(d,freeKey).campaignRunId,g.s.runId);assert.equal(parse(d,freeKey).aimV1,undefined);
 const currentBook=open(d),resume=currentBook.freeWatch(0);
 assert.equal(priorityOf(currentBook.wins.get(0).towers[1]),'Weak','the prior ranked receipt remains immutable');
 assert.equal(priorityOf(resume.s.towers[1]),'First','the older active Freeplay owns its observed fallback');
 assert.equal(resume.s.tick,1);
 assert.equal(d.getItem(KEY),originalReceipt);
 const replay=finalApproach();replay.s.runId='explicit-new-ordinary-watch';
 assert(currentBook.checkpoint(replay,true));sail(replay);assert(currentBook.finish(replay));
 assert.equal(parse(d,KEY).charts.classic.coastScore.coastWins[0].aimV1,undefined);
 assert.equal(priorityOf(open(d).freeWatch(0).s.towers[1]),'First');
});
