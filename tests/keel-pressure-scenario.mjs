import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {clone,sail} from './scenario.mjs';

export const keelSite=1,kilnSite=3;
export function restore(g){
 const x=Game.restore(clone(g.s));assert(x);
 x.paused=false;return x
}
export function outlets(g,i=keelSite){
 return g.s.towers[i]&&g.s.towers[i].type==='keel'?g.s.towers[i]:{type:'keel',grade:0}
}
export function paidLace(wave=14,branch=0,prepare=true,leanLive=false){
 // The live warning test needs a genuine affordable refit at the start of W13,
 // not just two simulation ticks before its last kill. Other fixtures retain
 // their original paid inventory and exact balances.
 if(leanLive)assert(wave===13&&branch===0&&prepare);
 const g=new Game(8,undefined,'classic',{revision:normalScore('classic')});
 g.s.runId='a7-lace-paid-'+wave+'-'+branch;
 const build=(type,i)=>assert(g.build(i,type)),up=(i,b=0)=>assert(g.upgrade(i,b));
 build('hook',8);build('arc',6);up(8);up(6);
 for(let w=1;w<wave;w++){
  if(w===3||w===5)up(8,1);
  if(!leanLive&&(w===6||w===8))up(6,1);
  if(!leanLive&&w===9)build('kiln',kilnSite);
  if(!leanLive&&w===10)up(kilnSite);
  if(!leanLive&&w===11)up(kilnSite,1);
  if(w===12){
   for(const i of leanLive?[8,6]:[8,6,kilnSite])assert(g.sell(i));
   assert.equal(g.s.money,leanLive?985:893);
   build('keel',keelSite);up(keelSite);up(keelSite,branch);up(keelSite,branch);
   assert.equal(g.s.money,leanLive?160:68)
  }
  sail(g);
  assert.equal(g.s.mode,'plan','wave '+w);
  assert.equal(g.s.life,6)
 }
 if(prepare){build('kiln',kilnSite);up(kilnSite)}
 if(leanLive)assert.equal(g.s.money,110);
 assert.equal(g.s.wave+1,wave);
 assert(Game.restore(clone(g.s)));
 return g
}
