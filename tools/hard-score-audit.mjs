import assert from 'node:assert/strict';
import {rank} from '../docs/game.js';
import {beasts} from '../docs/catalog.js';
import {additions} from '../tests/plans.mjs';
// Keep the historical Expanded-score/carry-over formations at their
// original pads. The paired registered audit proves the current routes.
import {Game,orders} from '../tests/stock-geometry.mjs';

const modes=['surge','tempest'],chosen=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23];
function purchase(g,q){
 while(q.length){
  const [f,i,k]=q[0];
  if(f==='build'&&g.s.towers[i]||f==='upgrade'&&g.s.towers[i]&&rank(g.s.towers[i])===4){q.shift();continue}
  if(!g[f](i,k))break;
  q.shift()
 }
}
function progress(g,stock,bell=false){
 const q=stock.slice();let peak=0,flights=0,waves=0,checks=0;
 while(g.s.mode==='plan'){
  purchase(g,q);const wave=g.s.wave+1, money=g.s.money;assert(g.start());
  let checked=false;
  while(g.s.mode==='sail'){
   if(bell&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?90:55)))g.ring();
   g.step();peak=Math.max(peak,g.s.enemies.length);flights=Math.max(flights,g.s.flights.length);
   assert(g.s.tick<7500);
   if(g.s.mode==='sail'&&!checked&&g.s.tick>=95){
    const v=Game.restore(g.s);assert(v);assert.deepEqual(v.s,g.s);checks++;checked=true
   }
  }
  if(g.s.receipt){
   const r=g.s.receipt;
   assert.equal(r.wave,wave);assert.equal(r.award,g.level.stipend);
   assert.equal(g.s.money,money+r.award+r.bounty+r.interest);
   assert.equal(r.balance,g.s.money);
   if(g.level.contract)assert.equal(r.bounty,0)
  }
  waves++;
 }
 assert(Game.restore(g.s));
 return {g,q,peak,flights,waves,checks,win:g.s.mode==='won'}
}
const report=[], seed=[1,97021,1337];
for(const mode of modes)for(const id of chosen){
 const ctor=()=>new Game(id,undefined,mode,{revision:2});
 const q=id===17?orders(id,mode,['B7 k5 B8 P2 A4 h3 e1 k6',2]):orders(id,mode);
 let c=progress(ctor(),q,false),also=false;
 if(!c.win){c=progress(ctor(),q,true);also=true}
 const r={id,mode,won:c.win,waves:c.waves,hp:c.g.s.life,peak:c.peak,noBell:!also,free:[],restores:c.checks};
 if(c.win){
  const alternate=additions[id]?orders(id,mode,additions[id].encore):[];
  const fq=c.q.concat(alternate.filter(([fn,i])=>fn==='build'&&!c.g.s.towers[i]).flatMap(([,i])=>alternate.filter(([,j])=>j===i)));
  for(const s of seed){
   const make=()=>{
    const e=new Game(id,undefined,mode,{revision:2,free:true,seed:s});
    for(const k of ['life','money','uid','towers'])e.s[k]=structuredClone(c.g.s[k]);
    return e
   };
   let f=progress(make(),fq,false);
   if(!f.win)f=progress(make(),fq,true);
   r.free.push({won:f.win,peak:f.peak,hp:f.g.s.life,waves:f.waves});r.restores+=f.checks;
  }
 }
 report.push(r);
 if(!r.won||r.free.some(e=>!e.won))console.log('Fail',r)
}
const results={campaign:report.filter(r=>r.won).length,noBell:report.filter(r=>r.won&&r.noBell).length,
 optional:report.flatMap(r=>r.free).filter(r=>r.won).length,
 legalReloads:report.reduce((t,r)=>t+r.restores,0),
 peak:Math.max(...report.map(r=>Math.max(r.peak,...r.free.map(f=>f.peak))))};
console.log(JSON.stringify(results));
assert.equal(results.campaign,48);assert.equal(results.optional,144);assert.ok(results.peak<=100);
