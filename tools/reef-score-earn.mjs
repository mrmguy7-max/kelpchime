import {Game,rank} from '../docs/game.js';
import {registeredPlans} from '../tests/registered-plans.mjs';
import {orders} from '../tests/plans.mjs';
import {coverage,plan} from './bench.mjs';
import {legal} from './reef-score-lib.mjs';
import {chapters} from '../docs/navigation.js';
const revision=3,mode='classic';
const classic=chapters.slice(2).flatMap(c=>c.ids), ids=process.argv.slice(2).map(Number);
for(const id of classic){
 if(ids.length&&!ids.includes(id))continue;
 const g0=new Game(id,undefined,mode,{revision}), final=g0.level.waves.length-1;
 const recipes=registeredPlans(id,mode,1);
 const candidates=recipes.flatMap(p=>[p,[p[0],0],[p[0],3]]);
 const test=(q,restrict=true)=>{
  const g=new Game(id,undefined,mode,{revision});
  const proof=legal(g,q,{last:final});
  if(g.s.wave!==final||g.maxLife!==g.s.life)return null;
  if(restrict&&g.s.money<825)return null;
  const attempts=[];
  for(const i of g.level.pads.keys()){
   const solo=new Game(id,undefined,mode,{revision});
   solo.s=structuredClone(g.s);
   // Build and buy all levels up front, from real won cash. Only a later isolation sells the other towers.
   const ready=solo.s.money; const dedicated=!!solo.s.towers[i];if(dedicated)solo.sell(i);
   if(!solo.build(i,'keel')||![0,0,0].every(b=>solo.upgrade(i,b)))continue;
   const nominal=solo.s.money;
   for(const j of g.level.pads.keys())if(j!==i&&solo.s.towers[j])solo.sell(j);
   const r=legal(solo,[],{weak:true,restore:true});
   if(r.won)attempts.push({pad:i+1,receipt:nominal,ready,dedicated,restores:r.rcount,hearts:r.hp,perfect:r.hp===r.need});
  }
  return attempts.length?{shells:g.s.money,attempts,queue:q,preRank:g.s.towers.map(t=>t?rank(t):0),final}:null;
 };
 let found;
 outer:for(const p of candidates){const q=orders(id,mode,p);for(let n=q.length;n>=4;n--){const r=test(q.slice(0,n));if(r){found={p,n,...r};break outer}}
 for(let n=q.length-1;n>=3;n--){if(q[n][0]!=='upgrade'||q.slice(n+1).some(z=>z[0]==='upgrade'&&z[1]===q[n][1]))continue;const r=test(q.filter((_,i)=>i!==n));if(r){found={p,removed:n,...r};break outer}}}
 console.log(JSON.stringify({id,...found}));
}
