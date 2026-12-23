import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear,partners} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {controls,placementNotice} from '../docs/controls.js';
import {preview} from '../docs/board.js';
import {normalScore} from '../docs/scores.js';
import {keelOutlets,keelBuy} from '../docs/keel.js';
import {KEY} from '../docs/storage.js';
import {masterWatch} from '../docs/master-watch.js';
import {makePracticeGame,presets,rescueWatch} from '../docs/practice.js';
import {trophyTrial} from '../docs/trophy-challenge.private.js';

const direct=[...partners,'kelp','kiln'];
const modes=['classic','surge','tempest'];
const witnesses=[[19,10,'kelp','II'],[3,1,'kelp','III'],[8,3,'kelp','II'],[8,3,'kiln','II'],[22,2,'kelp','II'],[22,2,'kiln','II'],[17,5,'kelp','II'],[17,5,'kiln','II']];
const releaseGame=(id,mode='classic',free=false,seed=1)=>new Game(id,undefined,mode,{revision:normalScore(mode),free,seed});
function geometricRoutes(level,i){
 const p=level.pads[i];
 return level.routes.map(r=>r.samples.reduce((best,q)=>Math.min(best,Math.hypot(q.x-p.x,q.y-p.y)),Infinity))
}
function assertDirect(g,masks){
 const misses=[];
 for(const [i] of g.level.pads.entries()){
  const distance=geometricRoutes(g.level,i);
  for(const type of direct.filter(t=>g.open.includes(t)))for(const [grade,a] of gear[type].levels.entries()){
   const r=a.range*(g.level.id===8?1.21:1);
   const lanes=distance.flatMap((d,lane)=>d<=r?[lane]:[]);
   for(const wave of masks){
    g.s.wave=wave;
    const notice=placementNotice(g,{i,t:{type,grade},type,legal:true});
    if(!lanes.length)assert.match(notice,/^No (?:direct )?route in reach\./);
    else if(!g.wave.lanes.some(q=>lanes.includes(q)))assert.match(notice,/^No scheduled lane in (?:direct )?reach\./);
    else assert.equal(notice,'');
   }
   if(!grade&&!lanes.length)misses.push([g.level.id,i,type]);
  }
 }
 return misses;
}
function assertDirected(g,masks){
 for(const [i] of g.level.pads.entries())for(const type of ['loom','urchin','ram'].filter(t=>g.open.includes(t)))for(let grade=0;grade<6;grade++){
  const t={type,grade};
  for(const aim of g.options(i,t))for(const wave of masks) {
   g.s.wave=wave;
   const lanes=type==='loom'?aim.crossings.map(c=>c.lane):type==='urchin'?[aim.lane]:[];
   const warned=!!placementNotice(g,{i,t,type,legal:true,aim});
   assert.equal(warned,type!=='ram'&&!lanes.some(lane=>g.wave.lanes.includes(lane)));
  }
 }
}
const distinctWaves=(g,limit=g.level.waves.length)=>{
 const masks=new Map();
 for(const [i,w] of g.level.waves.slice(0,limit).entries())if(!masks.has(w.lanes.join()))masks.set(w.lanes.join(),i);
 return [...masks.values()]
};
const lists=a=>a.map(v=>v.join('/')).sort();
test('all 24 ranked and Freeplay sites/grades use actual geometry and scheduled gate masks',()=>{
 const expected=lists(witnesses.map(w=>w.slice(0,3)));
 for(const mode of modes)for(const free of [false,true])for(const seed of free?[1,7,219]:[1]){
  const misses=[];
  for(const level of levels){
   if(level.fixture)continue;
   const g=releaseGame(level.id,mode,free,seed),masks=distinctWaves(g);
   misses.push(...assertDirect(g,masks));assertDirected(g,masks);
  }
  assert.deepEqual(lists(misses),expected,mode+' '+free+' '+seed)
 }
});
test('eight genuine zero-at-I choices still offer the normal purchase and earned upgrade',()=>{
 for(const [id,i,type,first] of witnesses){
  const g=releaseGame(id),sel={index:i,type},snapshot=JSON.stringify(g.s);
  const old=controls(g,sel,{});
  assert.equal(old.notice,'No route in reach. Rank '+first+' can reach.');
  assert.match(old.action,/data-do="build".*aria-describedby="placeCoverage"/);
  assert.doesNotMatch(old.action,/ disabled/);
  assert.equal(JSON.stringify(g.s),snapshot);
  const money=g.s.money;assert(g.build(i,type));assert.equal(g.s.money,money-gear[type].cost);
  assert(g.upgrade(i,0));
  if(first==='III'){
   assert.match(placementNotice(g,preview(g,{index:i})),/^No route in reach/);
   assert(g.upgrade(i,1))
  }
  assert.doesNotMatch(placementNotice(g,preview(g,{index:i})),/^No route in reach/);
 }
});
test('quiet selected gate, another legal option, links, forced Auto, invalid Loom and no-outlet gating stay distinct',()=>{
 const g=releaseGame(4),i=3,known=preview(g,{index:i,type:'urchin'});
 assert.equal(known.aim.lane,1);
 assert.equal(placementNotice(g,known),'Trap gate not in this wave forecast.');
 const option=known.options.find(q=>q.lane===0);assert(option);
 assert.equal(placementNotice(g,preview(g,{index:i,type:'urchin',link:option.key})),'');
 for(const type of ['buoy','chorus','ram'])assert.equal(placementNotice(g,{i,t:{type,grade:0},type,legal:true}),'');
 assert.equal(placementNotice(g,{i,t:{type:'loom',grade:0},type:'loom',legal:false}),'');
 g.s.wave=11;
 const blocked=g.level.pads.findIndex((_,j)=>!keelBuy(g,j));assert(blocked>=0);
 const view=controls(g,{index:blocked,type:'keel'},{});
 assert.equal(view.notice,undefined);assert.doesNotMatch(view.action,/data-do="build"/);
});
const chart=()=>({stars:Array(24).fill(3),last:0,passage:{version:1,through:null}});
const store={getItem:key=>key===KEY?JSON.stringify({schema:3,charts:Object.fromEntries(modes.map(m=>[m,chart()]))}):null};
test('actual side workouts, rescue, bonus and Mastery use their own scheduled gates and native sites',()=>{
 const training=[...presets.map(p=>makePracticeGame(p)),rescueWatch(),
  ...['surge','tempest','lean'].map(k=>trophyTrial('reward:'+k+':shore',undefined,store))];
 for(const [id] of witnesses)training.push(masterWatch({version:1,id,mode:'classic',waves:2,effects:[[0,'slow']]},undefined,store));
 assert(training.every(Boolean));
 for(const g of training){
  const wave=g.s.wave;
  assertDirect(g,[wave]);assertDirected(g,[wave]);assert(!g.open.includes('keel'))
 }
});
test('Keel coverage is pre-buy and provides a fixed targeting row and real Cycle control mirroring actual outlets',()=>{
 const g=releaseGame(levels.find(l=>l.name==='Stormwall').id),i=4;
 g.s.wave=g.level.waves.length-1;
 g.s.money=1000;
 const buy=controls(g,{index:i,type:'keel'},{});
 assert.match(buy.notice,/^1 outlet · A$/);
 assert.match(buy.action,/data-price="235".*aria-describedby="placeCoverage"/);
 assert(g.build(i,'keel'));
 for(const grade of [0,1,2,4]){
  if(grade)assert(g.upgrade(i,0));
  const groups=keelOutlets(g,i,g.s.towers[i]).map(q=>q.lanes.map(k=>'ABC'[k]).join('+'));
  const panel=controls(g,{index:i},{}).panel;
  const [trades,fixed]=panel.split('<div class="workshopFooter">');assert(fixed);
  assert.match(trades,/class="workshopBody placedWorkshop" role="region"/);
  assert.match(fixed,/class="keelDuty"[\s\S]+data-target-value>1 outlet/);
  assert.ok(fixed.includes('Gates '+groups.join(' / ')));assert.doesNotMatch(trades,/keelDuty/);
  assert.doesNotMatch(panel,/data-do="(?:aim|point)"/);assert.match(panel,/data-do="turn"/);
  if(grade===4)assert.deepEqual(groups,['C+A+B']);
 }
});


test('a genuinely paid Buoy relay can cover an otherwise quiet direct approach',()=>{
 const hits=[];
 const g=new Game(8,e=>{if(e.kind==='shot'&&e.type==='dart')hits.push(e.relay)},'classic',{revision:normalScore('classic')});
 const i=2,j=1;
 assert.equal(controls(g,{index:i,type:'dart'},{}).notice,'No scheduled lane in direct reach.');
 assert.equal(controls(g,{index:j,type:'buoy'},{}).notice,'');
 const bank=g.s.money;
 assert(g.build(i,'dart')&&g.build(j,'buoy'));
 assert.equal(g.s.money,bank-gear.dart.cost-gear.buoy.cost);
 assert.equal(g.s.towers[j].link,i);assert(g.start());
 for(let step=0;g.s.mode==='sail'&&step<3000;step++)g.step();
 assert.equal(hits.length,12);assert(hits.every(r=>r===j));
});
