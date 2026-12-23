import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync}from'node:fs';
import{createHash}from'node:crypto';
import {Game}from'../docs/game.js';
import {gear}from'../docs/catalog.js';
import {keelDelay,keelPower,keelOutlets}from'../docs/keel.js';
import {normalScore}from'../docs/scores.js';
import {currentCheckpoint,clone,sail}from'./scenario.mjs';
import {controls}from'../docs/controls.js';
const prior=JSON.parse(readFileSync(new URL('./keel-cadence-prior.json',import.meta.url),'utf8'));
const hash=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
const modes=['classic','surge','tempest'];
test('exact prior-version paid active crests keep their original phase, damage, cash and settlement',()=>{
 for(const row of prior.rows){
  const g=Game.restore(row.snapshot);assert(g);g.paused=false;const t=g.s.towers[row.i];
  assert.equal(t.keelCadenceV1,undefined);assert.equal(keelDelay(g,t),row.delay);
  assert.equal(keelPower(g,t),gear.keel.levels[row.grade].power);assert(controls(g,{index:row.i},{}).panel.includes(gear.keel.levels[row.grade].power+' damage'));
  for(let j=0;j<40;j++)g.step();assert.equal(hash(g.s),row.after40);
  while(g.s.mode==='sail')g.step();assert.equal(hash(g.s),row.settled);assert.equal(g.s.mode,row.result);assert.equal(g.s.life,row.life);
  if(g.s.mode==='lost'){assert(g.retry());assert.equal(g.s.towers[row.i].keelCadenceV1,undefined);assert(g.start());assert.equal(g.s.towers[row.i].keelCadenceV1,1)}
 }
});
test('current-score ranks have consistent intrinsic cadence and damage across difficulties; legacy scores stay exact',()=>{
 for(const mode of modes){
  const g=new Game(0,undefined,mode,{revision:normalScore(mode)}),old=new Game(0,undefined,mode);
  for(let grade=0;grade<6;grade++){
   const t={type:'keel',grade};assert.equal(keelDelay(g,t),grade>=4?54:Math.round(gear.keel.levels[grade].delay*.85));assert.equal(keelPower(g,t),grade>=4?600:Math.round(gear.keel.levels[grade].power*.85));
   if(grade>=4)assert(keelDelay(g,t)<Math.min(...[0,1,2,3].map(grade=>keelDelay(g,{type:'keel',grade}))));
   assert.equal(keelPower(old,t),gear.keel.levels[grade].power)
  }
 }
});
test('new paid wave stamps cadence and restores genuine moving crest with exact pulse state; mismatched marker rejected',()=>{
 for(const mode of modes)for(const branch of [0,1]){
  const g=currentCheckpoint(22,new Game(22,undefined,mode,{revision:normalScore(mode)}).level.waves.length,mode).game;
  for(const[i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
  const i=g.s.towers.findIndex((_,i)=>keelOutlets(g,i,{grade:4}).length===2&&keelOutlets(g,i,{grade:0}).length>0);assert(i>=0);
  assert(g.build(i,'keel'));for(const b of [0,branch,branch])assert(g.upgrade(i,b));
  const before=g.s.money,planDelay=keelDelay(g,g.s.towers[i]);assert(g.turn(i));const aim=clone(g.s.towers[i].keelAim);
  assert(g.start());assert.equal(g.s.towers[i].keelCadenceV1,1);assert.equal(g.s.checkpoint.towers[i].keelCadenceV1,1);
  assert.equal(keelDelay(g,g.s.towers[i]),planDelay);assert(!g.turn(i));
  while(!g.s.towers[i].crest?.some(q=>q.cursor!==null&&q.seen.length)){g.step();assert(g.s.mode==='sail'&&g.s.tick<4000)}
  const snap=clone(g.s),restored=Game.restore(snap);assert(restored);restored.paused=false;assert.deepEqual(restored.s,snap);
  const bad=clone(snap);delete bad.checkpoint.towers[i].keelCadenceV1;assert.equal(Game.restore(bad),null);
  for(let n=0;n<30&&g.s.mode==='sail';n++){g.step();restored.step();assert.deepEqual(restored.s,g.s)}
  while(g.s.mode==='sail'){g.step();restored.step()}assert.deepEqual(restored.s,g.s);
  assert.deepEqual(g.s.towers[i].keelAim,aim);
  if(g.s.mode==='lost'){assert(g.retry());assert.equal(g.s.money,before);assert.equal(g.s.towers[i].keelCadenceV1,undefined);assert(g.start());assert.equal(g.s.towers[i].keelCadenceV1,1)}
  else {assert.equal(g.s.towers[i].keelCadenceV1,undefined);assert(Game.restore(g.s))}
 }
});
import{LogBook,KEY,runKey}from'../docs/storage.js';
import{Memory}from'./score3-custody-fixture.mjs';
import{levels}from'../docs/levels.js';
import{pathToFileURL}from'node:url';
import{resolve}from'node:path';
test('active common-rate envelope is protected from rollback; forward reader resumes exact bytes, completed progress stays legacy-compatible',async()=>{
 const row=prior.rows.find(x=>x.mode==='classic'&&x.grade===5),old=clone(row.snapshot);old.runId='prior-paid-active';
 const store=new Memory();store.setItem(KEY,JSON.stringify({schema:3,selected:old.difficulty,scoreRevision:3,charts:{classic:{coastScore:{stars:levels.map(l=>l.ordinal<levels[old.id].ordinal?3:0),last:old.id}}}}));
 const key=runKey(old.id,old.difficulty,false,3,old.layout);store.setItem(key,JSON.stringify({schema:5,state:old}));
 const b=new LogBook(store,false,true);assert(b.select('classic',true,3));assert.deepEqual(b.runs.get(old.id),old);
 const active=Game.restore(old);active.paused=false;assert(b.checkpoint(active));assert.equal(JSON.parse(store.getItem(key)).schema,5);
 const g=currentCheckpoint(22,new Game(22,undefined,'classic',{revision:3}).level.waves.length,'classic').game;
 for(const[i,t]of g.s.towers.entries())if(t)assert(g.sell(i));const i=g.s.towers.findIndex((_,i)=>keelOutlets(g,i,{grade:0}).length);assert(g.build(i,'keel'));for(const b of [0,0,0])assert(g.upgrade(i,b));
 assert(b.checkpoint(g,true));assert.equal(JSON.parse(store.getItem(key)).schema,5);
 assert(g.start());for(let n=0;n<90;n++)g.step();assert(b.checkpoint(g));const bytes=store.getItem(key);assert.equal(JSON.parse(bytes).schema,7);
 const current=new LogBook(store,false,true);assert(current.select('classic',true,3));assert.deepEqual(current.runs.get(old.id),g.s);
 if(process.env.KELP_CADENCE_PRIOR_DOCS){
  const root=pathToFileURL(resolve(process.env.KELP_CADENCE_PRIOR_DOCS)+'/').href;
  const [{LogBook:Previous},{Game:OldGame}]=await Promise.all([import(root+'storage.js'),import(root+'game.js')]);
  const older=new Previous(store,false,true);assert(older.select('classic',true,3));assert.equal(older.runs.has(old.id),false);assert(older.bad.has(key));assert(!older.checkpoint(new OldGame(old.id,undefined,'classic',{revision:3}),true));assert.equal(store.getItem(key),bytes);
  assert.deepEqual(new LogBook(store,false,true).runs.get(old.id),g.s)
 }
 while(g.s.mode==='sail')g.step();
 if(g.s.mode==='won'){assert(current.finish(g));const archived=new LogBook(store,false,true);assert(archived.select('classic',true,3));const won=archived.wins.get(old.id);assert(won);assert.equal(won.towers[i].keelCadenceV1,undefined)}
 else {assert(g.retry());assert(current.checkpoint(g));assert.notEqual(JSON.parse(store.getItem(key)).schema,7)}
});
import{registeredLoomAtlas}from'../docs/loom-atlas.js';
import{loomSide}from'../docs/loom-custody.js';
test('mixed paid custom Loom and common-cadence Keel use active side schema7 and remain exact through cold reopen',async()=>{
 const mode='tempest',id=2,g=currentCheckpoint(id,new Game(id,undefined,mode,{revision:3}).level.waves.length,mode).game;
 g.s.runId='mixed-keel-loom-common';g.loomExperiment=registeredLoomAtlas(g.level);assert(g.loomExperiment);
 for(const[i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 const census=JSON.parse(readFileSync(new URL('./loom-witnesses.json',import.meta.url),'utf8')),lp=1;
 const points=census.evidence.find(x=>x.id===id).actions[1].pads[lp].grades[0].anchors.map(q=>q.point);
 assert(g.build(lp,'loom'));const ki=g.s.towers.findIndex((_,i)=>i!==lp&&keelOutlets(g,i,{grade:0}).length);assert(ki>=0);assert(g.build(ki,'keel'));for(const b of [0,0,0])assert(g.upgrade(ki,b));
 const store=new Memory();store.setItem(KEY,JSON.stringify({schema:3,selected:mode,scoreRevision:3,charts:{[mode]:{coastScore:{stars:levels.map(l=>l.ordinal<levels[id].ordinal?3:0),last:id}}}}));const key=runKey(id,mode,false,3,g.s.layout);
 const book=new LogBook(store,false,true,true);assert(book.select(mode,true,3));assert(book.checkpoint(g,true));const raw=store.getItem(key);assert(raw);
 assert(g.setLoomAnchors(lp,points));assert(book.checkpoint(g));assert.equal(store.getItem(key),raw);
 assert(g.start());for(let n=0;n<90;n++)g.step();assert(book.checkpoint(g));const bytes=store.getItem(loomSide(key));assert.equal(JSON.parse(JSON.parse(bytes).slot).schema,7);assert.equal(store.getItem(key),raw);
 const reopened=new LogBook(store,false,true,true);assert(reopened.select(mode,true,3));assert.deepEqual(reopened.runs.get(id),g.s);
 const restored=Game.restore(clone(reopened.runs.get(id)),undefined,mode,g.loomExperiment);assert(restored);restored.paused=false;
 for(let n=0;n<40;n++){g.step();restored.step();assert.deepEqual(g.s,restored.s)}
 if(process.env.KELP_CADENCE_PRIOR_DOCS){const {LogBook:Previous}=await import(pathToFileURL(resolve(process.env.KELP_CADENCE_PRIOR_DOCS,'storage.js')).href);const before=new Previous(store,false,true,true);assert(before.select(mode,true,3));assert.notDeepEqual(before.runs.get(id),JSON.parse(JSON.parse(bytes).slot).state);assert.equal(store.getItem(loomSide(key)),bytes)}
});
