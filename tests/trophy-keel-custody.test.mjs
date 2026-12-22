import assert from 'node:assert/strict';
import {test} from 'node:test';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {trophyProjection} from '../docs/trophy-projection.private.js';
import {appearance,oldTrophy,oldBattleKey,seedTrophy,fitKeel} from './trophy-keel-fixture.mjs';

const prior=process.env.KELP_TROPHY_BASELINE?await oldTrophy(process.env.KELP_TROPHY_BASELINE):null;

for(const kind of ['classic','original','advancement'])for(const total of (kind==='advancement'?[17]:[17,18])){
 test(kind+' Keel victory: '+total+' ranked stars, old custody and equipped Crown remain readable',()=>{
  const e=seedTrophy(kind,total,prior?.LogBook,prior?.Game),{disk,g,id,mode,post,preserve,receipt,side,extra}=e;
  const final=kind==='advancement'?18:total;
  const before=JSON.parse(disk.getItem(KEY)).charts[mode];
  assert.equal(trophyProjection(disk).tempest,total);
  if(total===18)assert(prior?prior.chooseBell(disk,'abyss-crown'):(disk.setItem(appearance,'abyss-crown'),true));
  else if(prior)assert.equal(prior.chooseBell(disk,'abyss-crown'),false);
  const book=new LogBook(disk),events=[];
  fitKeel(g,kind,post);
  assert(book.checkpoint(g));
  g.emit=e=>{if(e.kind==='crest')events.push(e.outlet)};
  assert(g.start());
  while(!events.length&&g.s.mode==='sail')g.step();
  assert(g.s.mode==='sail','crest must fire in actual hard wave');
  assert(book.checkpoint(g));
  const raw=disk.getItem(side),saved=JSON.parse(JSON.parse(raw).text).state;
  assert.equal(saved.towers[post].type,'keel');assert.equal(saved.mode,'sail');

  for(const [key,bytes]of preserve)assert.equal(disk.getItem(key),bytes);
  if(prior){
   const old=new prior.LogBook(disk);
   assert.equal(old.newer,false);
   assert.equal(prior.trophyProjection(disk).tempest,total);
   assert.equal(prior.bellChoice(disk),total===18?'abyss-crown':'original');
   assert(old.runs.get(id));assert(!old.runs.get(id).towers.some(t=>t?.type==='keel'));
   assert.deepEqual(old.freeRuns.get(id),e.optional.s);assert.deepEqual(old.chart.receipt,receipt);
   old.prefs.contrast=true;assert(old.save());assert.equal(disk.getItem(side),raw);
   assert(old.select('surge'));assert.deepEqual(old.runs.get(0),JSON.parse(preserve.get(oldBattleKey)).state)
  }
  const next=new LogBook(disk);
  assert(next.select(mode,true,1));assert.deepEqual(next.runs.get(id),saved);
  const current=Game.restore(next.runs.get(id));current.paused=false;
  current.emit=e=>{if(e.kind==='crest')events.push(e.outlet)};
  while(current.s.mode==='sail')current.step();
  assert.equal(current.s.mode,'won');assert.equal(current.s.life,current.maxLife);
  assert(next.finish(current));
  const after=JSON.parse(disk.getItem(KEY));
  assert.equal(after.schema,3);
  assert.deepEqual(after.charts[mode].wins[id],before.wins[id]);
  assert.deepEqual(after.charts[mode].receipt,receipt);
  assert.equal(after.charts[mode].keelWins[id].win.runId,current.s.runId);
  assert.equal(after.charts[mode].keelReceipt.receipt.wave,current.level.waves.length);
  assert.equal(trophyProjection(disk).tempest,final);
  const newerEncore=next.freeWatch(id);
  assert(newerEncore?.start());for(let i=0;i<95;i++)newerEncore.step();
  assert(next.checkpoint(newerEncore));
  const fresh=disk.getItem(extra);assert(fresh);
  for(const [key,bytes]of preserve)assert.equal(disk.getItem(key),bytes);

  if(prior){
    const old=new prior.LogBook(disk);
    assert.equal(old.newer,false);
    assert.equal(prior.trophyProjection(disk).tempest,final);
    assert.equal(prior.bellChoice(disk),total===18?'abyss-crown':'original');
    assert.deepEqual(old.chart.receipt,receipt);assert.deepEqual(old.freeRuns.get(id),e.optional.s);
    assert(old.runs.get(id));assert(!old.runs.get(id).towers.some(t=>t?.type==='keel'));
    assert(old.select('surge'));assert.deepEqual(old.runs.get(0),JSON.parse(preserve.get(oldBattleKey)).state);
    old.prefs.music=false;assert(old.save());assert.equal(disk.getItem(extra),fresh);
  }
  const regrown=new LogBook(disk);assert(regrown.select(mode,true,1));
  assert.deepEqual(regrown.freeRuns.get(id),newerEncore.s);
  assert.equal(regrown.runs.has(id),false,'paid Keel win must hide only its dormant fallback replay');
  assert.equal(regrown.chart.receipt.runId,current.s.runId);
  assert.equal(disk.getItem(extra),fresh);
  assert.equal(disk.getItem(appearance),total===18?'abyss-crown':null);
  if(prior){
    const old=new prior.LogBook(disk);assert(old.select(mode,true,1));
    const later=prior.Game.restore(old.runs.get(id));later.s.runId='older-reader-new-replay';
    assert(old.checkpoint(later,true));
    const latest=new LogBook(disk);assert(latest.select(mode,true,1));
    assert.deepEqual(latest.runs.get(id),later.s,'do not suppress a deliberate new legacy replay');
    assert.equal(disk.getItem(extra),fresh);
  }
 })
}

if(prior)test('a deliberate old-edition replay parks the unknown fork without overwriting it',()=>{
 const e=seedTrophy('original',18,prior.LogBook,prior.Game),{disk,id,mode,post,g,side,normal}=e;
 const fresh=new LogBook(disk);fitKeel(g,'original',post);assert(fresh.checkpoint(g));
 const guarded=disk.getItem(side);assert(guarded);
 const legacy=new prior.LogBook(disk),legacyPlan=prior.Game.restore(JSON.parse(disk.getItem(normal)).state);
 legacyPlan.s.runId='earlier-reader-chose-replay';
 assert(legacy.checkpoint(legacyPlan,true));
 const rawLegacy=disk.getItem(normal),reopened=new LogBook(disk);
 assert.deepEqual(reopened.runs.get(id),legacyPlan.s);assert.equal(disk.getItem(side),guarded);
 const replacement=Game.restore(reopened.runs.get(id));fitKeel(replacement,'original',post);
 assert(reopened.checkpoint(replacement));
 assert.equal(disk.getItem(side+'.saved.'+g.s.runId),guarded);
 assert.equal(disk.getItem(normal),rawLegacy);
 assert.deepEqual(new LogBook(disk).runs.get(id),replacement.s);
 assert.equal(trophyProjection(disk).tempest,18)
});

function complete(g){
 assert(g.start());while(g.s.mode==='sail')g.step();
 assert.equal(g.s.mode,'won');return g
}
function freshFork(kind='classic'){
 const e=seedTrophy(kind,18,prior?.LogBook,prior?.Game),book=new LogBook(e.disk);
 return {...e,book};
}
function intact(e){
 for(const [key,expected]of e.preserve)assert.equal(e.disk.getItem(key),expected,key)
}
test('keeper can settle a Classic Keel win even if every physical Keel checkpoint was rejected',()=>{
 const e=freshFork(),{disk,g,id,mode,side,extra,normal,book}=e;
 const store=disk.setItem,remove=disk.removeItem,attempts=[];
 disk.setItem=(key,value)=>{if(key===side){attempts.push(value);throw Error('full watch slot')}store(key,value)};
 const removed=[];disk.removeItem=key=>{removed.push(key);remove(key)};
 fitKeel(g,'classic',e.post);
 assert(!book.checkpoint(g));assert(book.finish(complete(g)));assert(attempts.length>=2);
 assert.equal(disk.getItem(side),null);assert.ok(!removed.includes(normal));intact(e);
 const forward=new LogBook(disk);
 assert.equal(forward.runs.has(id),false);
 assert.equal(forward.wins.get(id)?.runId,g.s.runId);
 assert.ok(forward.freeWatch(id));assert.ok(disk.getItem(extra));intact(e);
 if(prior){
   const legacy=new prior.LogBook(disk);
   assert.deepEqual(legacy.runs.get(id),JSON.parse(e.preserve.get(normal)).state);
   assert.deepEqual(legacy.freeRuns.get(id),e.optional.s)
 }
});
for(const damage of ['watch state','unknown watch schema','cutoff wrapper','victory state']){
 test('malformed Keel '+damage+' falls back without hiding or rewriting supported saves',()=>{
  const e=freshFork(),{disk,g,id,mode,side,extra,book}=e;
  fitKeel(g,'classic',e.post);assert(book.checkpoint(g));
  if(damage==='victory state'){
   assert(book.finish(complete(g)));
   const f=book.freeWatch(id);assert(f.start());for(let i=0;i<95;i++)f.step();
   assert(book.checkpoint(f));assert(disk.getItem(extra));
   const header=JSON.parse(disk.getItem(KEY));
   header.charts[mode].keelWins[id].win.towers=[];
   disk.setItem(KEY,JSON.stringify(header));
  }else{
   const wrap=JSON.parse(disk.getItem(side)),state=JSON.parse(wrap.text);
   if(damage==='cutoff wrapper')disk.setItem(side,disk.getItem(side).slice(0,-2));
   else{
    if(damage==='watch state')state.state.towers=[];
    if(damage==='unknown watch schema')state.schema=99;
    wrap.text=JSON.stringify(state);disk.setItem(side,JSON.stringify(wrap));
   }
  }
  const corrupted=[...disk.m];
  const safe=new LogBook(disk);
  assert.deepEqual(safe.runs.get(id),JSON.parse(e.preserve.get(e.normal)).state);
  assert.deepEqual(safe.wins.get(id),e.prior.s);
  assert.deepEqual(safe.chart.receipt,e.receipt);
  assert.deepEqual(safe.freeRuns.get(id),e.optional.s);
  assert.equal(trophyProjection(disk).tempest,18);
  assert.deepEqual([...disk.m],corrupted,'opening is read-only even when a fork is bad');
 })
}

for(const blockWatch of [false,true]){
 test('failed keeper with '+(blockWatch?'rejected':'retained')+' staging does not retire compatible or paid state',()=>{
  const e=freshFork(),{disk,g,id,side,book}=e;
  fitKeel(g,'classic',e.post);assert(book.checkpoint(g));
  assert(g.start());for(let i=0;i<70;i++)g.step();assert(book.checkpoint(g));
  const original=disk.getItem(KEY),paused=disk.getItem(side),forward=disk.setItem;
  disk.setItem=(key,value)=>{
   if(key===KEY||blockWatch&&key===side)throw Error('quota');
   return forward(key,value)
  };
  while(g.s.mode==='sail')g.step();
  assert(!book.finish(g));assert.equal(disk.getItem(KEY),original);intact(e);
  assert.equal(JSON.parse(JSON.parse(disk.getItem(side)).text).state.mode,blockWatch?'sail':'won');
  if(blockWatch)assert.equal(disk.getItem(side),paused);
  disk.setItem=forward;
  assert(book.finish(g));assert.equal(disk.getItem(side),null);intact(e);
  assert.equal(new LogBook(disk).wins.get(id).runId,g.s.runId)
 });
}
