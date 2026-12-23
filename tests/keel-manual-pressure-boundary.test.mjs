import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {controls} from '../docs/controls.js';
import {keelMatches,keelChoiceIndex,keelOutlets,pressureQuote} from '../docs/keel.js';
import {currentCheckpoint,clone} from './scenario.mjs';
const copy=g=>{const next=Game.restore(clone(g.s));assert(next);next.paused=false;return next};
const paid=(id,mode='tempest')=>{const level=new Game(id,undefined,mode,{revision:3}).level;const g=currentCheckpoint(id,level.waves.length,mode).game;for(const[i,t]of g.s.towers.entries())if(t)assert(g.sell(i));return g};
const paths=(g,i)=>keelOutlets(g,i,g.s.towers[i]);
const seedCases=[
 [2,2,0,4,0,651],[2,2,0,5,0,651],[2,2,1,4,0,651],[2,2,1,5,0,651],[2,2,2,4,0,651],[2,2,3,5,0,651],
 [5,5,0,4,0,169],[5,5,0,5,0,169],[8,9,0,4,0,521],[8,9,0,4,1,521],[8,9,0,5,0,521],[8,9,0,5,1,521],
 [9,2,2,4,0,1644],[9,2,2,4,0,1714],[10,2,2,4,2,433],[15,3,0,4,1,100],[15,3,0,4,1,170],[15,3,0,5,1,100],[15,3,0,5,1,170],
 [15,4,0,4,1,192],[15,4,0,5,1,192],[15,4,1,4,1,192],[15,4,1,5,1,192],[15,4,2,4,1,192],[15,4,3,5,1,192],
 [19,11,1,4,1,171],[19,11,1,5,1,171],[19,11,3,5,1,171],[22,5,1,4,1,461],[22,5,1,5,1,461],[22,5,3,5,1,461]
];
test('rounded manual route boundary is identical in plan, live, and paid upgrade quote',()=>{
 const q={lane:0,start:443,end:669.5};assert(keelMatches(q,{lane:0,point:521}));assert(keelMatches(q,{lane:0,point:591}));assert(!keelMatches(q,{lane:0,point:520}));assert(!keelMatches(q,{lane:0,point:592}));assert(!keelMatches(q,{lane:1,point:521}));
 const g=paid(8);assert(g.build(8,'keel'));for(let j=0;j<6;j++)assert(g.turn(8));for(const b of [0,0,0])assert(g.upgrade(8,b));
 assert.deepEqual(g.s.towers[8].keelAim,{lane:0,point:521});assert.equal(keelChoiceIndex(g,8,g.s.towers[8]),0);assert.deepEqual(paths(g,8).map(q=>q.lane),[0,1]);
 const active=copy(g);assert(active.start());assert.doesNotMatch(controls(active,{index:8},{}).panel,/Unavailable; Auto this wave/);
 assert(g.build(4,'kiln'));assert(g.upgrade(4,0));const prior=clone(g.s),quote=pressureQuote(g,4,1);
 assert(quote?.lostChoice&&!quote.zero);assert.equal(quote.before,'A / B (selected stretch)');assert.equal(quote.after,'A / B (Auto stretch)');assert.equal(quote.price,95);assert.deepEqual(g.s,prior);
 const panel=controls(g,{index:4,pressure:quote},{}).panel;assert.match(panel,/Selected stretch unavailable; Keel uses Auto/);assert.match(panel,/Buy Reservoir/);
 assert.match(controls(g,{index:4,pressure:quote,pressureRefreshed:true},{}).panel,/Forecast changed\. Confirm again\./);assert.match(controls(g,{index:4,pressure:quote,pressureRefreshed:true},{}).panel,/Confirm Reservoir/);
 assert(g.upgrade(4,1));assert.equal(g.s.money,prior.money-95);assert.equal(keelChoiceIndex(g,8,g.s.towers[8]),-1);assert.deepEqual(paths(g,8).map(q=>q.lane),[0,1]);assert.deepEqual(g.s.towers[8].keelAim,prior.towers[8].keelAim);assert.match(controls(g,{index:8},{}).panel,/Unavailable; Auto this wave/);
});
test('all paid manually selected boundary refits have truthful warnings and no false selected losses',()=>{
 const seats=new Map(),counts={tested:0,lost:0,withOutlets:0,missing:0,false:0};
 for(const [id,site,grade,rank,lane,point]of seedCases){
  if(!seats.has(id))seats.set(id,paid(id));const base=copy(seats.get(id));if(!base.open.includes('kiln'))continue;
  const i=site-1,branch=rank%2;assert(base.build(i,'keel'));const t=base.s.towers[i];while(t.grade<grade)assert(base.upgrade(i,t.grade?branch:0));
  let turns=0;while(t.keelAim?.lane!==lane||t.keelAim?.point!==point){assert(base.turn(i));assert(++turns<24)}
  while(t.grade<rank)assert(base.upgrade(i,t.grade?branch:0));
  for(const p of base.s.towers.keys()){
   if(p===i)continue;const g=copy(base);if(!g.build(p,'kiln')||!g.upgrade(p,0))continue;
   for(let j=0;j<2;j++){
    const before=keelChoiceIndex(g,i,g.s.towers[i]),beforeState=clone(g.s),q=pressureQuote(g,p,1);assert.deepEqual(g.s,beforeState);
    if(!g.upgrade(p,1))break;counts.tested++;
    const lost=before>=0&&keelChoiceIndex(g,i,g.s.towers[i])<0;if(lost){counts.lost++;if(paths(g,i).length)counts.withOutlets++;if(!q?.lostChoice)counts.missing++}
    else if(q?.lostChoice)counts.false++;
   }
  }
 }
 console.log('manual boundary paid matrix',JSON.stringify(counts));assert.equal(counts.tested,298);assert.equal(counts.lost,98);assert(counts.withOutlets>0);assert.equal(counts.missing,0);assert.equal(counts.false,0);
});
