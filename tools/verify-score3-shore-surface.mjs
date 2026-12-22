import assert from 'node:assert/strict';
import {Game,invested,rank} from '../docs/game.js';
import {beasts,gear} from '../docs/catalog.js';
import {keelBuy,keelOutlets} from '../docs/keel.js';
import {chapters} from '../docs/navigation.js';
import {orders,additions} from '../tests/plans.mjs';
import {registeredPlans,refit} from '../tests/registered-plans.mjs';
import {plan} from './bench.mjs';
import {readFileSync} from 'node:fs';
const pinned=JSON.parse(readFileSync(new URL('../tests/score3-shore-surface-plans.json',import.meta.url),'utf8'));
const modes=['classic','surge','tempest'];
const waves=[[12,22,32],[18,28,38]];
const buy=(g,q)=>{
 for(;q.length;q.shift()){
  const [f,i,k]=q[0];
  if(f==='build'&&g.s.towers[i]||f==='upgrade'&&g.s.towers[i]&&rank(g.s.towers[i])===4)continue;
  if(!g[f](i,k))break
 }
};
function stage(g,q,{bell=false,until=Infinity,restore=false}={}){
 let peak=0,checks=0,waver=[],ticks=0;
 while(g.s.mode==='plan'&&g.s.wave<until){
  buy(g,q);const cash=g.s.money,N=g.s.wave+1;
  assert(g.start());
  while(g.s.mode==='sail'){
   if(bell&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?120:57)))g.ring();
   g.step();ticks++;peak=Math.max(peak,g.s.enemies.length);
   if(restore&&g.s.mode==='sail'&&g.s.tick===187){const r=Game.restore(g.s,g.emit);assert(r,'restorable');assert.deepEqual(r.s,g.s);r.paused=false;g=r;checks++}
   assert(g.s.tick<7500,'stalled');
  }
  const r=g.s.receipt;
  if(r){assert.equal(r.wave,N);assert.equal(r.award,g.clearPay(N-1));assert.equal(g.s.money,cash+r.award+r.bounty+r.interest);if(g.level.contract)assert.equal(r.bounty,0)}
  waver.push([N,g.s.money,g.s.life,g.s.leaks.join(','),g.s.mode,r?.bounty??0]);
 }
 return {g,q,peak,checks,waver,ticks,hp:g.s.life,won:g.s.mode==='won'};
}
function finalSolos(g){
 const original=Game.restore(g.s);if(!original)throw Error('cannot restore solo checkpoint');
 const out={cash:g.s.money,sell:0,legal:0,full:[],clears:[],support:[]},keel=gear.keel.cost+gear.keel.price.reduce((x,y)=>x+y,0);
 for(const [p] of g.level.pads.entries()){
  const trial=(support=false)=>{
   const g=Game.restore(original.s);
   for(const [i,t]of g.s.towers.entries())if(t&&(!support||i===p))assert(g.sell(i));
   out.sell=Math.max(out.sell,support?0:g.s.money);
   if(support&&g.s.money<keel){
    const sales=g.s.towers.map((t,i)=>[t,i]).filter(([t])=>t).sort((a,b)=>invested(a[0])-invested(b[0]));
    while(g.s.money<keel&&sales.length>1)assert(g.sell(sales.shift()[1]));
   }
   if(g.s.money<keel||!keelBuy(g,p))return null;
   assert(g.build(p,'keel'));for(const k of [0,0,0])assert(g.upgrade(p,k));
   assert(g.start());while(g.s.mode==='sail')g.step();
   return {hp:g.s.life,win:g.s.mode==='won'};
  };
  const r=trial();if(r){out.legal++;if(r.win)out.clears.push([p+1,r.hp]);if(r.hp===g.maxLife&&r.win)out.full.push(p+1)}
  if(g.s.difficulty==='tempest'){
   const s=trial(true);if(s?.win&&s.hp===g.maxLife)out.support.push(p+1);
  }
 }
 return out;
}
const all=[];
for(const [chapter,c]of chapters.slice(0,2).entries())for(const id of c.ids)for(const[n,mode] of modes.entries()){
 if(process.env.MAP!==undefined&&!process.env.MAP.split(',').includes(String(id)))continue;
 if(process.env.TIER!==undefined&&!process.env.TIER.split(',').includes(mode))continue;
 const ctor=emit=>new Game(id,emit,mode,{revision:3});
 const full=ctor().maxLife;
 const limit=waves[chapter][n];assert.equal(ctor().level.waves.length,limit);
 const reg=[...registeredPlans(id,mode,mode==='classic'?1:2),...registeredPlans(id,mode,1)];
 const candidates=reg.map(c=>[orders(id,mode,c),c]);
 if(process.env.SEARCH){
  const roster=ctor().level.open;
  const pool=['b k p','b k a','a a k','E b k','P b k','H a k','A a D','b K s','B P k E','B k p e','k d b','b q P k','a k b P','a k p e','d k k b','k b s r','d D k U','b b k p','a b a e'];
  for(const seq of pool) for(const open of [1,2,3,0])for(const spin of [0,3,7])candidates.push([plan(id,seq,open,2.4,spin),[seq,open,spin]]);
 }
 let top=null;
 if(!process.env.SEARCH){const[seq,opening,bell]=pinned[id+'/'+mode],q=orders(id,mode,[seq,opening]);top={...stage(ctor(),q.slice(),{bell}),p:q,choice:[seq,opening],bell};}
 if(process.env.SEARCH){
 for(const need of [false,true]){
  for(const [q,choice]of candidates){
   if(!q.length)continue;
   const g=ctor(),r=stage(g,q.slice(),{bell:need});
   if(!top||r.waver.length>top.waver.length||r.waver.length===top.waver.length&&r.hp>top.hp)top={...r,p:q,choice,bell:need};
   if(r.won&&r.hp===full)break;
  }
  if(top?.won&&top.hp===full)break;
 }
 }
 const data={id,mode,won:top.won,hp:top.hp,end:top.waver.at(-1),firstLeak:top.waver.find(w=>w[2]<full),peak:top.peak,choice:top.choice,bell:top.bell};
 if(top.won){
  const g=ctor(),t=stage(g,top.p.slice(),{bell:top.bell,until:limit-1});
  if(process.env.SOLO)data.keel=finalSolos(t.g);
  if(process.env.ENCORE){
   data.free=[];
   for(const seed of [1,97021,1337]){
    const side=new Game(id,undefined,mode,{revision:3,free:true,seed});assert.equal(side.level.waves.length,6);
    for(const k of ['life','money','uid','towers'])side.s[k]=structuredClone(top.g.s[k]);
    const tail=additions[id]?orders(id,mode,additions[id].encore):[];
    const q=[...refit(id,mode,2),...top.q,...tail];
    const f=stage(side,q,{bell:top.bell,restore:!!process.env.RESTORE});
    data.free.push([seed,f.won,f.hp,f.peak,f.checks])
   }
  }
 }
 if(process.env.RESTORE&&top.won){
  const events=[];const h=stage(ctor(e=>events.push([e.kind,e.phase,e.gate])),top.p.slice(),{bell:top.bell,restore:true});
  assert.equal(h.hp,top.hp);data.restores=h.checks;
  data.boss=events.filter(e=>['crownCrack','skiffSignal','skiffSlap'].includes(e[0]));
 }
 if(process.env.WEAK){
  const p=top.p[0],weak=[p,...top.p.filter(([fn,i])=>fn==='upgrade'&&i===p[1])];const w=stage(ctor(),weak);
  data.weak=[w.won,w.hp,w.waver.at(-1)];
 }
 console.log(JSON.stringify(data));all.push(data);
}
if(process.env.STRICT){assert.equal(all.length,36);assert(all.every(r=>r.won&&r.hp===6&&r.free.every(f=>f[1]&&f[2]===6)));assert(all.filter(r=>r.mode==='classic').every(r=>r.keel.full.length));assert(all.filter(r=>r.mode==='tempest').every(r=>!r.keel.clears.length&&r.keel.support.length));assert(all.every(r=>!r.weak[0]));}


