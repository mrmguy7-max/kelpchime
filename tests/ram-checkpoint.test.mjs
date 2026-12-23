import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {journey} from '../docs/navigation.js';
import {KEY,LogBook} from '../docs/storage.js';
import {clone} from './scenario.mjs';
import {arm,blank,credited,edge,late,losses,makeCase,modes,otherGates,recipes,slotFor,until} from './ram-checkpoint-fixture.mjs';

const cases=[...recipes.flatMap(r=>modes.map(m=>[m,...r])),...otherGates.map(r=>['classic',...r])];
for(const [mode,id,site,angle,buildAt,wave=1,gate=0] of cases)test(`an active Ram checkpoint at the Bell preserves the real wave — ${id}/${mode}/W${wave}/Gate ${'ABC'[gate]}`,()=>{
 const g=arm(wave===1?makeCase(id,mode):blank(id,mode,wave),site,angle,buildAt),launch=clone(g.s.checkpoint);
 const events=[];g.emit=e=>events.push(e);
 until(g,buildAt+11);
 const swimmer=edge(g),lane=g.level.routes[swimmer?.lane];
 assert(swimmer&&swimmer.d<lane.length&&swimmer.high>lane.length);
 assert.equal(swimmer.lane,gate);
 const hit=events.find(e=>e.kind==='surge'&&e.changes.some(m=>m.id===swimmer.id&&m.lane===swimmer.lane));
 assert(hit,'normal Ram impact physically moved the swimmer back');
 assert.equal(g.s.mode,'sail');assert.deepEqual(g.s.checkpoint,launch);
 const {disk,book}=credited(id,mode),key=slotFor(g.s),prior=disk.getItem(KEY);
 assert(book.checkpoint(g,true));assert(book.watchSaved(g));
 const bytes=disk.getItem(key),snapshot=JSON.parse(bytes).state;
 assert.deepEqual(snapshot,g.s);
 const resumeEvents=[],resumed=Game.restore(snapshot,e=>resumeEvents.push(e));
 assert(resumed?.paused,'the saved live wave must be usable');
 assert.deepEqual(resumed.s,snapshot);
 const reopened=new LogBook(disk,false,true);
 assert.deepEqual(reopened.runs.get(id),snapshot);
 assert.equal(disk.getItem(key),bytes,'reading a live checkpoint does not rewrite it');

 // Compare the real subsequent ticks, combat events, and final payout on
 // both sides of the restore, not just a static serialization round trip.
 events.length=0;resumed.paused=false;
 let exitCount=0,limit=0;
 while(g.s.mode==='sail'){
  const old=g.s.enemies.find(e=>e.id===swimmer.id),before=events.length;
  g.step();resumed.step();
  assert(++limit<9000&&g.s.tick===resumed.s.tick);
  if(old&&!g.s.enemies.some(e=>e.id===swimmer.id)){
   const end=lane.samples.at(-1);
   exitCount+=events.slice(before).filter(e=>e.kind==='leak'&&e.what===swimmer.kind&&e.x===end.x&&e.y===end.y).length;
  }
 }
 assert.deepEqual(resumed.s,g.s);assert.deepEqual(resumeEvents,events);
 assert.equal(exitCount,1,'the pushed swimmer reaches its own Bell exactly once');
 assert.equal(disk.getItem(KEY),prior,'no second ranked settlement');
});

test('a paid Lace Reef loss keeps the exact Retry wave 37 launch after the last heart goes',()=>{
 const g=late(),{id,mode}=losses,{book,disk,win}=credited(id,mode),key=slotFor(g.s);
 assert(book.checkpoint(g,true));assert(book.watchSaved(g));
 const launch=clone(g.s.checkpoint),prior=disk.getItem(KEY);
 until(g,593);
 const swimmer=edge(g);
 assert(swimmer&&swimmer.kind==='j');assert.equal(g.s.life,0);assert.equal(g.s.mode,'lost');
 assert(book.checkpoint(g));assert(book.watchSaved(g));
 const bytes=disk.getItem(key),lost=JSON.parse(bytes).state;
 const reread=new LogBook(disk,false,true),retry=Game.restore(reread.runs.get(id));
 assert(retry?.s.mode==='lost','a real loss report is restorable');
 assert.deepEqual(retry.s,lost);assert.equal(disk.getItem(key),bytes);
 assert(retry.retry());assert.equal(retry.retry(),false,'Retry cannot apply the refund a second time');
 assert.equal(retry.s.mode,'plan');assert.equal(retry.s.wave,36);assert.equal(retry.s.tick,0);
 for(const field of Object.keys(launch))assert.deepEqual(retry.s[field],launch[field],field);
 assert.equal(retry.s.checkpoint,null);assert.equal(retry.s.bounty,0);assert.equal(retry.s.money,2703);
 assert(reread.checkpoint(retry));assert.equal(JSON.parse(disk.getItem(key)).state.runId,lost.runId);
 assert.equal(disk.getItem(KEY),prior);assert.deepEqual(JSON.parse(prior).charts[mode].coastScore.coastWins[id],win);
});

test('default automatic Ram preserves the real Echo Strait Wave 10 loss and prior 63 stars',()=>{
 const id=15,mode='classic',site=7,g=blank(id,mode,10),key=slotFor(g.s);
 assert.equal(g.s.money,970);assert(g.build(site,'ram'));assert(g.upgrade(site));
 const ram=g.s.towers[site];
 assert.equal(ram.grade,1);assert.equal(ram.tracking,20286);assert.equal(ram.tracking,ram.link);
 assert.equal(ram.azimuth,undefined,'use default Auto; do not lock a direction');
 assert.equal(g.s.money,845);assert(Game.restore(g.s));
 const previous=journey[journey.indexOf(id)-1],{book,disk}=credited(previous,mode);
 assert.equal(book.total,63);assert.equal(book.stars[id],0);assert(!book.wins.has(id));
 assert(book.canPlay(id));book.last=id;book.prefs.speed=3;assert(book.save());
 const prior=disk.getItem(KEY),hits=[];
 g.emit=e=>{if(e.kind==='surge')hits.push(e)};
 assert(book.checkpoint(g,true));assert(g.start());
 const launch=clone(g.s.checkpoint);
 until(g,487); // the real watch is played with no more battle input
 const swimmer=edge(g);
 assert.equal(g.s.mode,'lost');assert.equal(g.s.life,0);assert.equal(g.s.leaks.at(-1),'j');
 assert(swimmer&&swimmer.kind==='b');assert.equal(swimmer.lane,2);
 assert.equal(g.level.routes[2].length,484);
 assert(Math.abs(swimmer.high-485.4)<1e-8&&Math.abs(swimmer.d-477.8)<1e-8);
 assert(hits.some(e=>e.victim!=null&&e.changes.some(x=>x.id===swimmer.id&&x.lane===2)),'Auto actually struck the continuing Gate C swimmer');
 assert(book.checkpoint(g));assert(book.watchSaved(g));
 const bytes=disk.getItem(key),s=JSON.parse(bytes).state;
 const reopened=new LogBook(disk,false,true),retry=Game.restore(reopened.runs.get(id));
 assert(retry?.s.mode==='lost','the Auto loss must reopen on the same watch');
 assert.deepEqual(retry.s,s);assert.equal(disk.getItem(key),bytes);
 assert(retry.retry());assert.equal(retry.retry(),false);
 for(const k of Object.keys(launch))assert.deepEqual(retry.s[k],launch[k],k);
 assert.equal(retry.s.wave,9);assert.equal(retry.s.money,845);assert.equal(retry.s.towers[site].tracking,20286);
 assert(reopened.checkpoint(retry));assert.equal(reopened.total,63);assert(!reopened.wins.has(id));
 assert.equal(disk.getItem(KEY),prior,'retry cannot affect a ranked receipt or re-award currency');
});

test('restoring the short exit overrun does not weaken the displacement, position or trace bounds',()=>{
 const [id,site,angle,tick]=recipes[0],g=arm(makeCase(id,'classic'),site,angle,tick);
 until(g,tick+11);
 const e=edge(g),end=g.level.routes[e.lane].length;
 assert(Game.restore(g.s));
 for(const [label,alter] of [
  ['impossible travelled distance',h=>{h.pushed=0}],
  ['more than one forward step after the Bell',h=>{h.high=end+40;h.pushed=92}],
  ['negative past motion',h=>{h.lastHigh=-1}],
  ['last furthest distance ahead of furthest distance',h=>{h.lastHigh=h.high+1}],
  ['live position beyond the Bell',h=>{h.d=end+1}],
  ['trace ends beyond the furthest distance',h=>{h.traces=[{by:1,end:h.high+1,rate:1,left:2,debt:0}]}],
  ['excess lifetime displacement',h=>{h.pushed=97}],
  ['non-finite distance',h=>{h.high=Infinity}]
 ]){
  const edited=clone(g.s);alter(edited.enemies.find(x=>x.id===e.id));
  assert.equal(Game.restore(edited),null,label);
 }
});
