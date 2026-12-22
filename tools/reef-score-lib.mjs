import assert from 'node:assert/strict';
import {Game,invested,rank} from '../docs/game.js';
import {gear,beasts} from '../docs/catalog.js';
import {chapters} from '../docs/navigation.js';
import {registeredPlans,refit} from '../tests/registered-plans.mjs';
import {orders,additions} from '../tests/plans.mjs';
import {keelOutlets} from '../docs/keel.js';

const modes=['classic','surge','tempest'],seeds=[1,97021,1337];
const ids=chapters.slice(2).flatMap(c=>c.ids);
const subset=process.argv.slice(2), testModes=new Set(subset.filter(x=>modes.includes(x))),testIDs=new Set(subset.filter(x=>ids.includes(+x)).map(Number));
const revision=3; // Explicitly replay the approved Score3 rules.
export const legal=(g,original,{last=Infinity,restore=false,weak=false}={})=>{
 const q=original.slice(),witness=[];
 let peak=0,flights=0, ticks, rcount=0;
 for(;g.s.mode==='plan'&&g.s.wave<last;){
  const steps=[],money0=g.s.money,w=g.s.wave+1;
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;steps.push(q.shift())}
  const cash=g.s.money,life=g.s.life;assert(g.start());
  while(g.s.mode==='sail'){
   g.step();
   peak=Math.max(peak,g.s.enemies.length);flights=Math.max(flights,g.s.flights.length);
   if(restore&&g.s.mode==='sail'&&g.s.tick===187){
    const later=Game.restore(g.s,g.emit);assert(later);assert.deepEqual(later.s,g.s);
    later.paused=false;g=later;rcount++;
   }
   assert(g.s.tick<7500);
   if(g.s.mode==='sail')ticks=g.s.tick;
  }
  if(g.s.receipt){
   const rr=g.s.receipt;assert.equal(rr.wave,w);
   assert.equal(rr.balance,cash+rr.bounty+rr.award+rr.interest);
   assert.equal(rr.award,g.level.stipend);
  }
  witness.push({w,money0,cash,balance:g.s.money,life:g.s.life,leaks:g.s.leaks,ticks,steps,changed:g.s.life<life});
  if(g.s.life<g.maxLife&&!weak)break;
 }
 return {g,q,witness,peak,flights,rcount,hp:g.s.life,won:g.s.mode==='won',need:g.maxLife};
};
export function refits(g,i,all){
 const original=g.s.money;
 const actions=[];
 for(const j of g.level.pads.keys())if(g.s.towers[j]&&(all||j===i))actions.push(['sell',j]);
 const refit=g.freeRefit;
 const payout=actions.reduce((tot,[,j])=>tot+g.refund(j),0);
 const enough=original+payout>=825;if(!enough)return null;
 actions.push(['build',i,'keel'],...([0,0,0].map(b=>['upgrade',i,b])));
 return {original,payout,refit,actions};
}
function branches(g,id,mode,best,choice){
 const list=[];
 for(const i of g.level.pads.keys()){
  const mk=()=>{const v=new Game(id,undefined,mode,{revision});v.s=structuredClone(g.s);return v};
  // A true, budgeted rebuild uses paid refunds at earned final checkpoint.
  for(const all of [true,false]){
   const v=mk(),summary=refits(v,i,all);if(!summary)continue;
   const run=legal(v,summary.actions,{weak:true});
   if(!run.q.length&&run.won&&run.hp===run.need)list.push({i:i+1,solo:all,payout:summary.payout,starting:summary.original,change:run.witness[0].steps,balance:run.witness[0].cash});
  }
 }
 return list;
}
