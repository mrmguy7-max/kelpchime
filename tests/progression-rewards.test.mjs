import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {KEY,progressResetKey} from '../docs/storage.js';
import {chapters} from '../docs/navigation.js';
import {exercise} from '../docs/practice.js';
import {awardTrophyTrial,trophyTrial} from '../docs/trophy-challenge.private.js';
import {modes,bonusKey,trophyProjection,unlockedThisWin} from '../docs/trophy-projection.private.js';

function keeper(vals={}){
 const chart=mode=>({stars:Array(24).fill(vals[mode]??1),last:0,passage:{version:1,through:null}});
 return {schema:3,selected:'classic',charts:Object.fromEntries(modes.map(m=>[m,chart(m)]))};
}
function disk(state){
 const values=new Map([[KEY,JSON.stringify(state)],['unrelated','  safe  ']]);
 return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
}
const set=(d,k)=>d.setItem(KEY,JSON.stringify(k));
const finish=(g)=>{
 assert.ok(g.start());
 for(let i=0;g.s.mode==='sail'&&i<12_000;i++)g.step();
 assert.notEqual(g.s.mode,'sail');
 return g
};
test('24 one-star clears earn the mode matching that difficulty; older narrow/extended clears count once',()=>{
 const missing=chapters[0].ids.at(-1);
 for(const [mode,kind] of [['classic','practice'],['surge','rescue'],['tempest','lean']]){
  const k=keeper({classic:0,surge:0,tempest:0}),c=k.charts[mode];c.stars.fill(1);
  c.passage.through=missing;
  c.stars[missing]=0;
  if(mode!=='classic'){
   c.stars[0]=0;
   const older=Array(24).fill(0);
   older[0]=1;older[1]=3;older[missing]=4; // no extra island and malformed star earns nothing
   c.extended={stars:older};
  }
  const d=disk(k),before=trophyProjection(d);
  assert.equal(before.counts[mode],23);
  assert.equal(before.unlocks[kind],false);
  assert.equal(before.chart[0].badges[mode],false);
  if(kind==='practice')for(const name of ['opening','armor','swarm'])assert.equal(exercise(name,undefined,d),undefined);
  if(kind==='rescue')assert.equal(exercise('rescue',undefined,d),undefined);
  if(kind==='lean')assert.equal(trophyTrial('reward:lean:shore',undefined,d),undefined);
  c.stars[missing]=1;set(d,k);
  const after=trophyProjection(d);
  assert.equal(after.counts[mode],24);
  assert.equal(after.unlocks[kind],true);
  assert.match(unlockedThisWin(before,after),new RegExp(({practice:'Practice',rescue:'Rescue Watch',lean:'Lean Budget Watch'})[kind]+' unlocked'));
  assert.equal(unlockedThisWin(after,after),'');
 }
 assert.equal(trophyProjection(null).unlocks.practice,false);
});
test('higher single-tier completion opens lower content, not lower campaign medals or receipt',()=>{
 for(const [mode,expected] of [['classic',[true,false,false]],['surge',[true,true,false]],['tempest',[true,true,true]]]){
  const k=keeper({classic:0,surge:0,tempest:0});k.charts[mode].stars.fill(1);
  const d=disk(k), before=[...d.values],status=trophyProjection(d);
  assert.deepEqual(Object.values(status.unlocks),expected);
  assert.equal(status.crown,false);
  assert.deepEqual(modes.map(m=>status.counts[m]),modes.map(m=>m===mode?24:0));
  for(const [i,kind] of ['practice','rescue','lean'].entries())
   assert.equal(status.requirements[kind].by,expected[i]?mode:undefined,mode+' '+kind);
  assert.ok(exercise('opening',undefined,d));
  assert.equal(!!exercise('rescue',undefined,d),expected[1]);
  for(const region of chapters){
   const medal=status.chart.find(c=>c.key===region.key);
   for(const m of modes)assert.equal(medal.badges[m],m===mode);
   assert.equal(!!trophyTrial('reward:lean:'+region.key,undefined,d),expected[2]);
   assert.equal(!!trophyTrial('reward:surge:'+region.key,undefined,d),expected[1]);
   assert.equal(!!trophyTrial('reward:tempest:'+region.key,undefined,d),expected[2]);
   assert.equal(!!medal.completed.surge,false);
  }
  assert.deepEqual([...d.values],before,'projection and entering any side mode do not write');
 }
});
test('new access never combines half-complete difficulty tiers globally or across one region',()=>{
 const k=keeper({classic:0,surge:0,tempest:0});
 for(const c of chapters){
  for(const id of c.ids.slice(0,3))k.charts.surge.stars[id]=2;
  for(const id of c.ids.slice(3))k.charts.tempest.stars[id]=3;
 }
 // Legacy same-mode expanded earns a real additional clear, but still does not
 // combine a Surge regional half with different Tempest islands.
 const shore=chapters[0],revised=Array(24).fill(0);revised[shore.ids[4]]=1;
 k.charts.surge.extended={stars:revised};
 const d=disk(k),r=trophyProjection(d);
 assert.deepEqual(Object.values(r.unlocks),[false,false,false]);
 assert.equal(r.counts.surge,13);assert.equal(r.counts.tempest,12);assert.equal(r.crown,false);
 for(const c of r.chart){
  assert.equal(c.access.surge,null);assert.equal(c.access.tempest,null);
  assert.equal(trophyTrial('reward:surge:'+c.key,undefined,d),undefined);
 }
});
test('Abyss perfection is distinct from all-Tempest Lean eligibility',()=>{
 const k=keeper(),missing=chapters[0].ids.at(-1),d=disk(k);
 k.charts.tempest.stars[missing]=0;
 for(const id of chapters.at(-1).ids)k.charts.tempest.stars[id]=3;
 set(d,k);
 assert.equal(trophyProjection(d).crown,true);
 assert.equal(trophyProjection(d).unlocks.lean,false);
 for(const id of chapters.at(-1).ids)k.charts.tempest.stars[id]=1;
 k.charts.tempest.stars[missing]=1;set(d,k);
 assert.equal(trophyProjection(d).crown,false);
 assert.equal(trophyProjection(d).unlocks.lean,true);
});
test('new paths for all 12 reward entries; same reviewed wave and budget, no second wave',()=>{
 const d=disk(keeper());
 const formations=[[[[0,'bomb']],[[0,'bomb']],[[0,'dart'],[1,'dart']]],
  [[[6,'arc']],[[4,'shoal']],[[3,'dart'],[5,'arc',1]]],
  [[[2,'kiln']],[[5,'dart'],[9,'dart']],[[6,'arc',2]]],
  [[[5,'arc'],[0,'ember']],[[0,'ember'],[5,'ember']],[[5,'dart',2],[0,'bomb']]]];
 for(const [ci,c] of chapters.entries())for(const [wi,kind] of ['surge','tempest','lean'].entries()){
  const g=trophyTrial('reward:'+kind+':'+c.key,undefined,d),mode=kind==='tempest'?'tempest':'surge',id=c.ids[0];
  const current=new Game(id,undefined,mode),stock=new Game(id,undefined,mode,{layout:null});
  assert.equal(g.level,current.level,c.key);assert.equal(g.s.layout,current.s.layout,c.key);
  assert.deepEqual(g.wave,stock.level.waves[g.s.wave],c.key);
  const budget=current.level.bank+2*current.level.stipend;
  assert.equal(g.s.money,kind==='lean'?Math.floor(budget*.75):budget);
  assert.equal(g.peals===0,kind==='tempest');
  const prior=g.s.life;
  // Keep the stock strategy witnesses, but certify the new authored
  // geometry with real legal payments and exactly the same trial rules.
  const native=g.s.layout==='portrait-coast-v1',nativeAbyss=native&&c.key==='abyss';
  const formation=nativeAbyss&&kind==='tempest'?[[0,'arc',2]]:
    nativeAbyss&&kind==='lean'?[[4,'dart',2],[0,'ember']]:
    native&&c.key==='surface'&&kind==='surge'?[[4,'shoal']]:formations[ci][wi];
  for(const [slot,tower,rank=0] of formation){
   assert.ok(g.build(slot,tower),JSON.stringify([c.key,kind,slot,tower]));
   for(let n=0;n<rank;n++)assert.ok(g.upgrade(slot,0));
  }
  finish(g);
  assert.equal(g.s.life,prior,c.key+' '+kind+' has a standard no-Bell full-heart formation');
  assert.ok(!g.start());
  assert.equal(awardTrophyTrial(g,d),'earned');
  assert.equal(awardTrophyTrial(g,d),'kept');
  assert.equal(d.getItem(bonusKey(kind,c.key)),'1');
  assert.equal(trophyProjection(d).chart[ci].completed[kind],true)
 }
 assert.equal(d.getItem(KEY),JSON.stringify(keeper()));
 assert.equal(d.getItem('unrelated'),'  safe  ');
});
test('entry, aborted/lost attempt, refused writes and a pre-reset watch never earn a badge',()=>{
 const k=keeper(),d=disk(k),reward='reward:surge:shore',key=bonusKey('surge','shore');
 const started=trophyTrial(reward,undefined,d);
 assert.equal(awardTrophyTrial(started,d),undefined);
 finish(started);
 assert.equal(started.s.mode,'lost');
 assert.equal(awardTrophyTrial(started,d),undefined);
 assert.equal(d.getItem(key),null);
 const legitimate=trophyTrial(reward,undefined,d);assert.ok(legitimate.build(0,'bomb'));finish(legitimate);
 const discard={...d,setItem:()=>{}};
 assert.equal(awardTrophyTrial(legitimate,discard),'unsaved');
 assert.equal(d.getItem(key),null);
 d.setItem(progressResetKey,JSON.stringify({version:1,id:'reset-episode',pending:false}));
 assert.equal(awardTrophyTrial(legitimate,d),'changed');
 assert.equal(d.getItem(key),null);
});
