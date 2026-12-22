import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {levels,levelFor} from '../docs/levels.js';
import {journey} from '../docs/navigation.js';
import {normalScore} from '../docs/scores.js';
import {preview} from '../docs/board.js';
import {placementNotice} from '../docs/controls.js';
import {keelBuy,KEEL_WAVE} from '../docs/keel.js';
import {masterMap,masterWatch} from '../docs/master-watch.js';
import {makePracticeGame,presets,rescueWatch} from '../docs/practice.js';
import {trophyTrial} from '../docs/trophy-challenge.private.js';
import {KEY} from '../docs/storage.js';

const modes=['classic','surge','tempest'];
// Intent is independent of the implementation and the old island lists.
const first={1:['dart','bomb','kelp','urchin'],2:['shoal'],4:['lens','loom'],
 5:['arc'],6:['ram'],8:['ember','hook'],10:['well'],11:['buoy','chorus'],13:['kiln']};
const roster=id=>Object.entries(first).filter(([n])=>Number(n)<=levels[id].ordinal).flatMap(([,entries])=>entries);
const ranked=(id,mode='classic',free=false)=>new Game(id,undefined,mode,{revision:normalScore(mode),free,seed:1337});
const clone=structuredClone;

test('each ordinary tower appears at its agreed first map then remains on all 24 maps for every rank and matching Freeplay',()=>{
 assert.equal(journey.length,24);
 const counts=[4,5,5,7,8,9,9,11,11,12,14,14,...Array(12).fill(15)];
 assert.equal(KEEL_WAVE,11,'Wave 12 uses a zero-based index of 11');
 for(const mode of modes)for(const [index,id] of journey.entries()){
  const g=ranked(id,mode),free=ranked(id,mode,true),expected=roster(id);
  assert.equal(g.level.ordinal,index+1);assert.equal(expected.length,counts[index]);
  assert.deepEqual(g.open,expected);assert.deepEqual(free.open,[...expected,'keel']);
  const before=ranked(id,mode);before.s.wave=10;
  assert(!before.open.includes('keel'));assert.deepEqual(before.open,expected);
  before.s.wave=11;assert.deepEqual(before.open,[...expected,'keel']);
  for(const type of Object.keys(gear).filter(k=>!expected.includes(k)&&k!=='keel')){
   const money=g.s.money;assert(!g.build(0,type),'unrevealed '+type+' on '+g.level.name);
   assert.equal(g.s.money,money)
  }
 }
 assert.equal(new Set(roster(journey.at(-1))).size,15)
});

test('local rosters and score/geometry are unchanged for archived and unranked watches',()=>{
 const oldChart=()=>({stars:Array(24).fill(3),last:0,passage:{version:1,through:null}});
 const store={getItem:k=>k===KEY?JSON.stringify({schema:3,charts:Object.fromEntries(modes.map(m=>[m,oldChart()]))}):null};
 const local=Object.fromEntries(journey.map(i=>[i,levels[i].open]));
 const probes=[12,0,22,2,17,13]; // alternate ranked-before/after-local cache order
 for(const [i,id] of probes.entries()){
  const g=i%2?ranked(id):null;
  for(const mode of modes){
   const base=levels[id],current=levelFor(id,mode,normalScore(mode));
   const edited=masterMap(id,mode);
   assert.deepEqual(edited.open,local[id]);
   assert.deepEqual(current.open,roster(id));
   for(const f of ['pads','routes','waves','scene','layout','hearts','bank','stipend','lights','region'])
    assert.deepEqual(edited[f],current[f],base.name+' '+f);
   const watch=masterWatch({version:1,id,mode,waves:1,effects:[[0,'slow']]},undefined,store);
   assert(watch);assert.deepEqual(watch.open,local[id]);assert.equal(watch.reloadScale(0),1.25);
   assert.deepEqual(new Game(id,undefined,mode,{revision:1}).open,local[id]);
   if(mode!=='classic')assert.deepEqual(new Game(id,undefined,mode,{revision:2}).open,local[id]);
  }
  if(g)assert.deepEqual(g.open,roster(id));
 }
 for(const g of [rescueWatch(),...presets.map(makePracticeGameAsBefore),...['surge','tempest','lean'].map(k=>trophyTrial('reward:'+k+':shore',undefined,store))]){
  assert(g.side);assert.deepEqual(g.open,local[g.s.id]);assert(!g.open.includes('keel'))
 }
 function makePracticeGameAsBefore(p){return makePracticeGame(p)}
});

test('newly persistent types buy legitimately on every eligible board and cold-resume both planning and sailing',()=>{
 let groups=0,restored=0,ramBoards=0;
 for(const mode of modes)for(const id of journey){
  const authored=levels[id].open,available=roster(id);
  for(const type of available.filter(k=>!authored.includes(k))){
   const g=ranked(id,mode),pads=g.level.pads
    .map((_,i)=>[i,preview(g,{index:i,type})]).filter(([,p])=>p?.legal);
   assert(pads.length,g.level.name+' has no stand for '+type);
   const i=(pads.find(([,p])=>!placementNotice(g,p))??pads[0])[0];
   const opening=g.s.money;assert(g.build(i,type),g.level.name+' could not purchase '+type+' with earned opening shells');
   assert.equal(g.s.money,opening-gear[type].cost);assert.equal(g.s.towers[i].type,type);
   assert.deepEqual(Game.restore(g.s)?.s,g.s);restored++;
   assert(g.start());for(let t=0;t<96&&g.s.mode==='sail';t++)g.step();
   assert.equal(g.s.mode,'sail');
   const before=clone(g.s),reload=Game.restore(before);
   assert.deepEqual(reload?.s,before);assert.deepEqual(reload.open,g.open);restored++;
   reload.paused=false;
   for(let t=0;t<11&&g.s.mode==='sail';t++){g.step();reload.step()}
   assert.deepEqual(reload.s,g.s);
   groups++;
   if(type==='ram')ramBoards++
  }
 }
 assert.equal(groups,228);assert.equal(restored,456);assert(ramBoards>0);
 console.log('Paid persistent roster checks',JSON.stringify({groups,restored,ramBoards}));
});

test('one-per-watch Keel and actual outlet gating still apply after the roster expands',()=>{
 // Sufficient balance represents a controlled gate probe, not a claim of a
 // paid first-wave Keel. The paid campaign/Freeplay audit is separate.
 for(const mode of modes)for(const id of journey){
  const g=ranked(id,mode);g.s.money=1800;g.s.wave=10;
  assert(g.level.pads.every((_,i)=>!g.build(i,'keel')));
  g.s.wave=11;
  const good=g.level.pads.findIndex((_,i)=>keelBuy(g,i));
  if(good<0){assert(g.level.pads.every((_,i)=>!g.build(i,'keel')));continue}
  assert(g.build(good,'keel'));assert(g.level.pads.every((_,i)=>!g.build(i,'keel')));
  assert.equal(g.s.towers.filter(t=>t?.type==='keel').length,1);
 }
});
