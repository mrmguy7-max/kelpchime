import assert from 'node:assert/strict';
import test from 'node:test';
import {trophyTrial} from '../docs/trophy-challenge.private.js';
import {chapters} from '../docs/navigation.js';
import {KEY} from '../docs/storage.js';
import {gear} from '../docs/catalog.js';

function progress({fully=true,abyss=3,allTempest=fully}={}){
 const surge=Array(24).fill(fully?1:0),tempest=surge.slice();
 for(const m of chapters.at(-1).ids)tempest[m]=3;
 tempest[17]=abyss;
 if(allTempest)for(let i=0;i<tempest.length;i++)if(!tempest[i])tempest[i]=1;
 if(!allTempest)tempest[0]=0;
 const book={schema:3,selected:'classic',charts:{surge:{stars:surge},tempest:{stars:tempest}}};
 return {getItem:key=>key===KEY?JSON.stringify(book):null};
}
const prices=type=>[0,...gear[type].price].map((n,r,a)=>gear[type].cost+a.slice(0,r+1).reduce((b,v)=>b+v,0));
function build(g,orders){
 for(const [slot,type,rank] of orders){
  if(!g.build(slot,type))return false;
  for(let i=1;i<rank;i++)if(!g.upgrade(slot,0))return false;
 }
 return true
}
function play(g){
 const initial=g.s.life;
 assert.ok(g.start());
 for(let i=0;i<5000&&g.s.mode==='sail';i++)g.step();
 assert.notEqual(g.s.mode,'sail');
 return {initial,left:g.s.life,mode:g.s.mode,stops:g.s.kills}
}
const matchWave=(a,b)=>assert.deepEqual(a.level.waves[a.s.wave],b.level.waves[b.s.wave]);
test('guards are independent, malformed or old duplicate events do not launch, real earned rank stays mandatory',()=>{
 for(const key of ['surge','tempest'])assert.equal(trophyTrial('reward:'+key+':shore',null,progress({fully:false})),undefined);
 assert.equal(trophyTrial('reward:lean:shore',undefined,progress({fully:false})),undefined);
 assert.ok(trophyTrial('reward:lean:shore',undefined,progress({abyss:2})));
 assert.equal(trophyTrial('reward:lean:shore',null,progress({allTempest:false})),undefined);
 for(const key of ['reward:custom:shore:mute','reward:lean:not-a-region','reward:surge:shore:','reward:lean:reef:overrule','reward:constructor:shore']){
  assert.equal(trophyTrial(key,undefined,progress()),undefined,key);
 }
});
for(const region of chapters)test(region.name+' Lean watch is payable, narrower, and genuinely beatable',()=>{
 const fresh=kind=>trophyTrial('reward:'+kind+':'+region.key,undefined,progress());
 const lean=fresh('lean'),standard=fresh('surge'),storm=fresh('tempest');
 assert.equal(lean.s.difficulty,'surge');assert.equal(standard.s.difficulty,'surge');
 assert.equal(storm.s.difficulty,'tempest');assert.equal(storm.peals,0);
 assert.equal(lean.peals,standard.peals);assert.ok(lean.peals>0);
 assert.equal(lean.s.money,Math.floor(standard.s.money*.75));
 assert.deepEqual(lean.level.open,standard.level.open);
 assert.equal(lean.s.wave,3);assert.equal(lean.side.wave,4);
 assert.equal(standard.s.wave,1);assert.equal(storm.s.wave,1);
 assert.equal(lean.level.waves[3],standard.level.waves[3]);
 assert.equal(lean.level,standard.level);
 assert.ok(!fresh('lean').ring()); // Originates in planning, not wave execution.
 const candidates=[];
 for(const type of lean.level.open){
  if(!['dart','bomb','lens','arc','ember','hook','shoal','kiln','well','ram'].includes(type))continue;
  lean.level.pads.forEach((_,slot)=>prices(type).forEach((cost,i)=>{
   if(cost<=standard.s.money)candidates.push([slot,type,i+1,cost])
  }));
 }
 assert.ok(candidates.length>0);
 const luxury=candidates.find(x=>x[3]>lean.s.money);
 assert.ok(luxury,'Must remove a previously affordable buy/upgrade');
 assert.equal(build(fresh('lean'),[luxury]),false);assert.ok(build(fresh('surge'),[luxury]));
 const low=candidates.filter(x=>x[3]<=lean.s.money);
 const picks=[...low.map(x=>[x])];
 for(let i=0;i<low.length;i++)for(let j=i+1;j<low.length;j++)
  if(low[i][0]!==low[j][0]&&low[i][3]+low[j][3]<=lean.s.money)picks.push([low[i],low[j]]);
 const cert=picks.map(orders=>({orders,cost:orders.reduce((n,x)=>n+x[3],0)})).sort((x,y)=>x.cost-y.cost)
 .find(x=>{
  const g=fresh('lean');
  if(!build(g,x.orders))return false;
  const r=play(g);
  if(r.left!==r.initial)return false;
  assert.equal(g.s.uses,0);
  assert.ok(!g.start(),'One wave means one wave, including after victory');
  x.stops=r.stops; return true
 });
 assert.ok(cert,'No no-Bell full-heart winning trial found under reduced budget');
 console.log(JSON.stringify({region:region.key,standard:standard.s.money,lean:lean.s.money,cert}));
});
