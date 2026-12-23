import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,aimCycle,priorityOf,stats} from '../docs/game.js';
import {beasts,gear,partners} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {distance} from '../docs/routes.js';
import {reach,prepare} from '../docs/tactics.js';
import {controls} from '../docs/controls.js';
import {placedFixture} from './placed-target-fixture.mjs';

const revision=normalScore('classic');
// Find two real lanes near one post, with straight-line distance and the
// remaining trail in opposite order. Nothing is mocked in the selector.
function crossLane(){
 for(const level of levels)if(!level.fixture&&level.routes.length>1)
  for(const [i,site] of level.pads.entries()){
   const r=reach(level,gear.dart.levels[0]);
   const lists=level.routes.map(({samples,length},lane)=>samples.flatMap((p,d)=>
    d%5===0&&d<length-1&&distance(site,p)<r-3?[{d,lane,left:length-d,pixel:distance(site,p)}]:[]));
   for(const a of lists[0])for(const b of lists[1]){
    if(a.left>=b.left-30||a.pixel<=b.pixel+4)continue;
    return {id:level.id,i,first:a,last:b}
   }
  }
 throw Error('No split-route targeting fixture')
}
const spot=crossLane();
const pick=(mode,arrange)=>{
 const events=[],g=new Game(spot.id,e=>events.push(e),'classic',{revision});
 const i=spot.i,tower=()=>g.s.towers[i];
 assert(g.build(i,'dart'));assert(g.aim(i,mode));
 const here=(kind,q)=>g.spawn(kind,q.lane,q.d);
 const {expected,units}=arrange(g,here);
 g.fire(tower(),i,units);
 const shot=events.find(e=>e.kind==='shot');
 assert.equal(shot?.aim,expected?.id,mode);
};
test('all ordinary launchers have the five usable priorities; passives, links, traps and Keel do not',()=>{
 assert.deepEqual(aimCycle,['First','Strong','Hunt','Last','Weak']);
 for(const type of Object.keys(gear)){
  const {g,i}=placedFixture(type),ordinary=partners.includes(type);
  for(const p of aimCycle){
   assert.equal(g.aim(i,p),ordinary,type+' · '+p);
   const tower=g.s.towers[i],html=controls(g,{index:i},{}).panel;
   if(ordinary){
    assert.equal(priorityOf(tower),p);
    assert.match(html,new RegExp('data-target-value>'+p+'<'));
    assert.equal(tower.aim,p==='Last'||p==='Weak'?'First':p);
   }else assert.equal(priorityOf(tower),'First');
  }
 }
});
test('First and Last rank real remaining route length across different gates, not straight-line proximity',()=>{
 for(const name of ['First','Last'])pick(name,(g,here)=>{
  const first=here('b',spot.first),last=here('b',spot.last);
  assert(g.left(first)<g.left(last));
  const from=g.level.pads[spot.i];assert(distance(from,g.point(first))>distance(from,g.point(last)));
  return {expected:name==='First'?first:last,units:[last,first]}
 })
});
test('Hunt admits only in-reach Menders and otherwise uses First',()=>{
 pick('Hunt',(g,here)=>{
  const first=here('b',spot.first),last=here('m',spot.last);
  return {expected:last,units:[first,last]}
 });
 pick('Hunt',(g,here)=>{
  const first=here('b',spot.first),last=here('b',spot.last),dead=here('m',spot.first);
  dead.hp=0;
  const radius=reach(g.level,stats(g.s.towers[spot.i]));
  const route=g.level.routes[0],index=route.samples.findIndex(p=>distance(p,g.level.pads[spot.i])>radius+10);
  assert(index>=0);
  const far=g.spawn('m',0,index);
  return {expected:first,units:[last,dead,far,first]}
 });
 pick('Hunt',(g,here)=>{
  const one=here('m',spot.first),two=here('m',spot.last);
  return {expected:one,units:[two,one]}
 });
});
test('Strong uses maximum health, Weak uses live positive health, and ties use First then earliest spawn',()=>{
 const biggest=Object.keys(beasts).filter(k=>!beasts[k].boss).sort((a,b)=>beasts[b].hp-beasts[a].hp)[0];
 for(const name of ['Strong','Weak','First'])pick(name,(g,here)=>{
  const first=here('b',spot.first),last=here(biggest,spot.last);
  assert(last.max>first.max);last.hp=1;
  return {expected:name==='First'?first:last,units:[last,first]}
 });
 for(const name of aimCycle){
  pick(name,(g,here)=>{
   const first=here('b',spot.first),last=here('b',spot.last);
   return {expected:name==='Last'?last:first,units:[last,first]}
  });
  pick(name,(g,here)=>{
   const early=here('m',spot.first),late=here('m',spot.first);
   return {expected:early,units:[late,early]}
  });
 }
 pick('Weak',(g,here)=>{
  const dead=here('b',spot.first);dead.hp=0;return {expected:null,units:[dead]}
 });
});
test('the new priorities honor real relay eligibility and do not create a shot elsewhere',()=>{
 const hits=[],g=new Game(8,e=>{if(e.kind==='shot'&&e.type==='dart')hits.push(e)},'classic',{revision});
 const i=2,buoy=1;assert(g.build(i,'dart')&&g.build(buoy,'buoy'));assert(g.aim(i,'Weak'));
 const direct=g.level.pads[i],relay=g.level.pads[buoy],range=reach(g.level,stats(g.s.towers[i]));
 let point;
 for(const [lane,{samples}] of g.level.routes.entries()){
  const d=samples.findIndex(p=>distance(direct,p)>range+1&&distance(relay,p)<range-1);
  if(d>=0){point=[lane,d];break}
 }
 assert(point);const enemy=g.spawn('m',...point);
 g.fire(g.s.towers[i],i,[enemy]);assert.equal(hits.length,0);
 prepare(g);g.fire(g.s.towers[i],i,[enemy]);
 assert.equal(hits.length,1);assert.equal(hits[0].aim,enemy.id);assert.equal(hits[0].relay,buoy)
});
