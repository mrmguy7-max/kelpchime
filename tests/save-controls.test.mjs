import assert from 'node:assert/strict';
import test from 'node:test';
import {KEY,LEGACY,PREVIOUS,progressResetKey} from '../docs/storage.js';
import {Game} from '../docs/game.js';
import {optionsView,progressIssue,report} from '../docs/panels.js';
import {sail} from './scenario.mjs';
import {Disk,freeKey,key,open,prefs,seedWatch} from './save-controls-fixture.mjs';

const revive=b=>Game.restore(b.runs.get(0),undefined,b.difficulty);
test('an unchanged run ID cannot let the losing tab award a real final wave',()=>{
  const disk=new Disk(seedWatch()),a=open(disk),b=open(disk),g=revive(a),h=revive(b);
  assert.equal(g.s.runId,h.s.runId);assert(g.build(0,'dart'));assert(a.checkpoint(g));
  const original=disk.snapshot();
  assert(h.build(2,'dart'));assert.equal(h.s.money,407);assert.equal(b.checkpoint(h),false);
  assert(b.conflict(0));assert.equal(b.watchPending(0),false);
  sail(h);
  assert.deepEqual(h.s.receipt,{wave:12,bounty:79,award:34,interest:0,balance:520});
  assert.equal(h.s.life,6);assert.equal(h.s.kills,340);
  assert.equal(b.finish(h),false);assert.deepEqual(disk.snapshot(),original);
  const stale=report(h,b);
  assert.match(stale,/Reload saved game/);
  assert.doesNotMatch(stale,/retrySave|Perfect defense|Freeplay/);
  assert.equal(b.finish(h),false);assert.deepEqual(disk.snapshot(),original);
  const loaded=revive(open(disk));assert(loaded.s.towers[0]);assert(!loaded.s.towers[2]);
  sail(g);assert(a.finish(g));assert.deepEqual(open(disk).wins.get(0).receipt,g.s.receipt)
});
test('unrelated preference writes do not create a watch conflict',()=>{
  const disk=new Disk(seedWatch()),a=open(disk),b=open(disk),g=revive(b);
  a.prefs.muted=!a.prefs.muted;assert(a.save());
  assert(g.build(2,'dart'));assert(b.checkpoint(g));assert.equal(b.conflict(0),false);
  assert.equal(open(disk).prefs.muted,false)
});
test('a quota failure leaves distinct dirty state and retries the exact payout once',()=>{
  const disk=new Disk(seedWatch('quota')),book=open(disk),g=revive(book);
  const before=disk.snapshot();
  disk.reject=k=>[key,KEY].includes(k);
  assert(g.build(2,'dart'));assert.equal(book.checkpoint(g),false);
  assert(book.watchPending(0));assert.equal(book.conflict(0),false);
  sail(g);assert.equal(book.finish(g),false);assert.deepEqual(disk.snapshot(),before);
  assert.match(report(g,book),/Retry save/);
  assert.doesNotMatch(report(g,book),/Reload saved game/);
  assert.equal(book.freeWatch(0),null);
  disk.reject=()=>false;assert(book.finish(g));
  const paid=disk.getItem(KEY);assert(book.finish(g));assert.equal(disk.getItem(KEY),paid);
  const reloaded=open(disk);assert.equal(reloaded.stars[0],3);assert(reloaded.freeWatch(0));
  assert.equal(JSON.parse(disk.getItem(freeKey)).campaignRunId,g.s.runId)
});
test('the first valid Freeplay save wins without changing campaign credit',()=>{
  const disk=new Disk(seedWatch('free')),a=open(disk),b=open(disk);
  const g=a.freeWatch(0),h=b.freeWatch(0),paid=disk.getItem(KEY);
  assert(g.start());for(let i=0;i<80;i++)g.step();assert(a.checkpoint(g));
  const keep=disk.getItem(freeKey);
  assert(h.start());assert.equal(b.checkpoint(h),false);assert(b.conflict(0,true));
  assert.equal(disk.getItem(KEY),paid);assert.equal(disk.getItem(freeKey),keep)
});
test('no reset marker means failure before consent and zero changed bytes',()=>{
  const d=new Disk(seedWatch('paid')),book=open(d),before=d.snapshot();
  d.reject=k=>k===progressResetKey;
  assert.equal(book.resetProgress(),false);assert.equal(book.progressStatus(),'current');
  assert.deepEqual(d.snapshot(),before);assert.equal(d.getItem(progressResetKey),null);
  assert.match(optionsView(book,null),/Progress and settings are saved/)
});
for(const boundary of [PREVIOUS,KEY,'sealed marker'])test('interrupted reset at '+boundary+' is pending, irreversible, and resumable',()=>{
  const d=new Disk(seedWatch('paid')),book=open(d),stale=open(d);
  d.reject=(k,v)=>k===boundary||boundary==='sealed marker'&&k===progressResetKey&&!JSON.parse(v).pending;
  assert.equal(book.resetProgress(),false);
  assert.equal(book.progressStatus(),'pending');assert.equal(stale.progressStatus(),'pending');
  assert.equal(d.getItem('kelpchime.drawer.keel'),null);
  assert.equal(d.getItem('qa.other-project'),'never change');
  const marker=d.getItem(progressResetKey);
  assert.equal(JSON.parse(marker).pending,true);
  assert.equal(book.save(),false);assert.equal(book.resetProgress(),false);assert.equal(d.getItem(progressResetKey),marker);
  const half=open(d);
  assert.equal(half.progressStatus(),'pending');
  assert.match(optionsView(half,null),/Reset confirmed/);
  assert.doesNotMatch(optionsView(half,null),/Progress and settings are saved|Another tab|Reset all progress/);
  d.reject=()=>false;
  const fresh=open(d);
  assert.equal(fresh.progressStatus(),'current');assert.equal(fresh.total,0);assert.deepEqual(fresh.prefs,prefs);
  assert.equal(stale.progressStatus(),'changed');assert.equal(stale.save(),false);
  assert.equal(half.progressCurrent(),false);
  for(const k of [KEY,LEGACY,PREVIOUS])assert.deepEqual(JSON.parse(d.getItem(k)).prefs,prefs)
});
test('an unreadable or malformed marker is not guessed to be current or another-tab conflict',()=>{
  const d=new Disk(seedWatch()),book=open(d);
  d.setItem(progressResetKey,'unreadable marker');
  assert.equal(book.progressStatus(),'unavailable');assert.equal(book.progressCurrent(),false);
  assert.match(progressIssue(book.progressStatus()),/could not be checked/);
  assert.equal(book.resetProgress(),false);assert.equal(d.getItem(progressResetKey),'unreadable marker')
});
