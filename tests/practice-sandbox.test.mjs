import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear,types,linked,directed} from '../docs/catalog.js';
import {keelBuy,keelOutlets,pressureQuote} from '../docs/keel.js';
import {preview} from '../docs/board.js';
import {journey} from '../docs/navigation.js';
import {levels,levelFor} from '../docs/levels.js';
import {reach} from '../docs/tactics.js';
import {normalScore} from '../docs/scores.js';
import {sandboxPractice,sandboxWaveChoices,clampSandbox,practiceBook,makePracticeGame,presets,rescueWatch,practiceMenu,sideReport} from '../docs/practice.js';
import {masterWatch} from '../docs/master-watch.js';
import {activityStore,earnedActivities} from './earned-activities.mjs';
import {KEY} from '../docs/storage.js';
import {sail} from './scenario.mjs';
const modes=['classic','surge','tempest'],kinds=[...types],store=activityStore();
const trial=(id,difficulty='classic',wave=1,free=false,emit)=>sandboxPractice({id,difficulty,wave,free},emit,store);
const rankShape=(g)=>[...g.open].sort();
const radius=(g,t,grade=0)=>reach(g.level,gear[t].levels[grade]);
const supports=t=>linked.includes(t);
const cast=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
function legal(g,type,grade=0){
 const active=g.wave.lanes, l=g.level;
 return l.pads.flatMap((p,i)=>{
  if(type==='keel'){
   const opts=keelOutlets(g,i,{grade});return opts.length?[{i,lane:opts[0].lane,d:opts[0].start+8}]:[]
  }
  if(directed.includes(type))return g.options(i,{type,grade}).flatMap(a=>{
   if(type==='loom')return a.crossings.filter(c=>active.includes(c.lane)).map(c=>({i,option:a.key,lane:c.lane,d:c.d-5}));
   if(!active.includes(a.lane))return [];
   return [{i,option:a.key,lane:a.lane,d:a.d-6}]
  });
  const r=radius(g,supports(type)?'lens':type,grade),near=active.flatMap(lane=>{
   const k=l.routes[lane].samples.findIndex((q,d)=>d>22&&d<l.routes[lane].length-15&&cast(p,q)<r);
   return k<0?[]:[{i,lane,d:k}]
  });
  if(!supports(type))return near;
  const link=radius(g,type,grade);
  return near.flatMap(c=>l.pads.flatMap((q,j)=>i!==j&&cast(p,q)<=link?[{...c,partner:j}]:[]))
 })
}

test('every map, tier and ranked or Freeplay wave has the exact live queue, all sixteen towers, legal first-rank geometry and zero costs',()=>{
 let ordinary=0,encores=0,geometry=0,avail=0;
 for(const id of journey)for(const difficulty of modes)for(const free of [false,true]){
  const actual=levelFor(id,difficulty,normalScore(difficulty),free,1),masks=new Set();
  const g=trial(id,difficulty,1,free);
  assert.deepEqual(g.level,actual);
  assert.equal(g.s.money,0);assert.equal(g.side.wave,1);
  assert.equal(actual.waves.length,free?6:12+levels[id].chapter*6+modes.indexOf(difficulty)*10);
  for(let w=1;w<=actual.waves.length;w++){
   const run=trial(id,difficulty,w,free);
   assert.deepEqual(run.wave,actual.waves[w-1]);assert.equal(run.side.config.wave,w);
   assert.deepEqual(rankShape(run),[...kinds].sort());assert.equal(kinds.length,16);
   for(const t of kinds){assert.equal(run.buildCost(t),0);avail++}
   if(free)encores++;else ordinary++;
   const mask=run.wave.lanes.join();
   if(masks.has(mask))continue;masks.add(mask);
   for(const t of kinds){
    const cases=legal(run,t);
    assert(cases.length,[id,difficulty,w,free,t,mask].join(' '));
    geometry++
   }
  }
 }
 assert.deepEqual([ordinary,encores,avail],[2232,432,42624]);
 console.log('Practice catalog checks',JSON.stringify({ordinary,encores,avail,geometry}))
});

test('all 24×16 can be built and fully upgraded from Wave 1, both branches, with no shells or refund minting',()=>{
 let builds=0;
 for(const id of journey)for(const t of kinds)for(const b of [0,1]){
  const g=trial(id),case0=legal(g,t)[0];
  assert(case0,t+' '+id);
  const {i,option,partner}=case0;
  if(supports(t)){
   assert(g.build(partner,'lens'))
  }
  const preferred=t==='ram'?undefined:option??partner;
  assert(preview(g,{index:i,type:t}).legal);
  assert(g.build(i,t,preferred),t+' '+id+' '+i);
  if(supports(t))assert.equal(g.s.towers[i].link,partner);
  assert.equal(g.s.money,0);
  for(const branch of [0,b,b]){
   assert.equal(g.upgradeCost(g.s.towers[i]),0);
   assert(g.upgrade(i,branch),t+' '+id+' rank '+branch);
   assert.equal(g.s.money,0);
  }
  assert.equal(g.s.towers[i].grade,4+b);
  assert(!g.upgrade(i,b));assert.equal(g.refund(i),0);
  if(t==='keel')assert(!g.level.pads.some((_,j)=>keelBuy(g,j)),'one Keel per watch');
  assert(g.sell(i));assert.equal(g.s.money,0);builds++
 }
 assert.equal(builds,768)
});

function probe(id,type){
 const geometry=trial(id),candidates=legal(geometry,type);
 for(const v of candidates){
  let fired=false;
  const g=trial(id,'classic',1,false,e=>{
    if(e.index===v.i&&(type==='keel'?e.kind==='crest':e.kind==='shot'&&e.type===type))fired=true
  });
  if(supports(type)&&!g.build(v.partner,'lens'))continue;
  if(!g.build(v.i,type,type==='ram'?undefined:v.option??v.partner))continue;
  assert(g.start());
  const route=g.level.routes[v.lane],band=Math.max(30,Math.min(route.length-33,v.d+6));
  // Two armor controls from the actual route, independent of authored W1 pacing.
  // Their paired presence verifies Chorus; native wave enemies still run normally.
  if(supports(type)){
    const cp=g.level.pads[v.partner],near=route.samples.findIndex((q,d)=>d>29&&d<route.length-30&&cast(cp,q)<radius(g,'lens')-10);
    if(near<0)continue;
    g.spawn('c',v.lane,near);
    g.spawn('c',v.lane,near+10)
  }else{
    const front=type==='loom'||type==='urchin'?Math.max(2,v.d-5):band;
    g.spawn('c',v.lane,front);
    g.spawn('c',v.lane,front+7)
  }
  for(let tick=0;tick<680&&g.s.mode==='sail'&&!fired;tick++)g.step();
  if(fired)return true
 }
 return false
}
test('all 384 island-family pairs produce a real combat shot, relay, echo or crest from a legal placement',()=>{
 const misses=[];
 for(const id of journey)for(const type of kinds)if(!probe(id,type))misses.push(levels[id].name+' / '+gear[type].name);
 assert.deepEqual(misses,[])
});

test('Practice settlement is unranked; wave selection, resets, non-Sandbox shops, and optional drills stay independent',()=>{
 const empty={getItem:()=>null};
 for(const config of [null,{id:0,difficulty:'classic',wave:1,free:false}])
  assert.equal(sandboxPractice(config,undefined,empty),undefined);
 const keeper=earnedActivities(),payload=JSON.stringify(keeper),keys=[];
 const perfect=()=>({stars:Array(24).fill(3),last:0,passage:{version:1,through:null}});
 const masterStore={getItem:k=>k===KEY?JSON.stringify({...keeper,charts:Object.fromEntries(modes.map(m=>[m,perfect()]))}):null};
 const master=masterWatch({version:1,id:0,mode:'classic',waves:2,effects:[]},undefined,masterStore);
 assert(master);
 const spying={getItem:k=>k===KEY?payload:null,setItem:(...a)=>keys.push(a)};
 const g=sandboxPractice({id:0,difficulty:'tempest',wave:1,free:false},undefined,spying);
 const first=legal(g,'keel')[0].i;
 assert(g.build(first,'keel'));for(const b of [0,1,1])assert(g.upgrade(first,b));
 assert(!Game.restore(g.s),'earlier Keel is never a ranked Save format');
 assert.equal(practiceBook({},false,g).checkpoint(g),false);
 assert.equal(practiceBook({},false,g).finish(g),false);
 sail(g);assert(!g.start(),'single selected wave attempt may not advance');
 assert(!keys.length);
 assert.match(sideReport(g),/No campaign rewards or changes to campaign saves/);
 for(const challenge of [new Game(0),new Game(0,undefined,'classic',{free:true}),
  makePracticeGame(presets[1]),rescueWatch(),master]){
  assert(!challenge.side?.sandbox);
  assert.equal(challenge.buildCost('dart'),45);
  assert.equal(challenge.upgradeCost({type:'dart',grade:0}),50);
  if(challenge.side)assert(!challenge.open.includes('keel'));
 }
 assert(!new Game(0).open.includes('keel'));assert(new Game(0,undefined,'classic',{free:true}).open.includes('keel'));
 assert.match(practiceMenu(),/Practice one wave at a time without earning stars/);
 assert.equal((sandboxWaveChoices(clampSandbox({id:17,difficulty:'tempest',wave:50,free:false})).match(/<option /g)||[]).length,56);
 assert.equal(clampSandbox({id:0,difficulty:'classic',wave:90,free:false}).wave,12);
 assert.equal(clampSandbox({id:17,difficulty:'tempest',wave:90,free:true}).wave,6)
});

test('A7 pressure warning, legal targeting and frozen counts remain real even though Sandbox choices cost nothing',()=>{
 const g=trial(8,'classic',14);
 assert(g.build(1,'keel'));[0,0,0].forEach(b=>assert(g.upgrade(1,b)));
 assert.deepEqual(keelOutlets(g,1,g.s.towers[1]).map(q=>q.lanes),[[1],[0]]);
 assert(g.build(3,'kiln'));assert(g.upgrade(3));
 const q=pressureQuote(g,3,1);
 assert(q.zero&&q.safe);assert.equal(q.before,'B / A');assert.equal(q.price,0);
 assert(g.upgrade(3,1));assert.deepEqual(keelOutlets(g,1,g.s.towers[1]),[]);
 assert(g.sell(3));assert.equal(keelOutlets(g,1,g.s.towers[1]).length,2);
 assert(g.turn(1));const aim=structuredClone(g.s.towers[1].keelAim);assert(aim);
 assert(g.start());assert(!g.sell(1),'Keel maintains the real combat lock');assert(!g.turn(1));assert.deepEqual(g.s.towers[1].keelAim,aim);
 assert(g.s.towers[1])
});
