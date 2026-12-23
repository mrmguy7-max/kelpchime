import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';

// Visit exactly the choices a player can reach with the native Cycle action.
// A single-window single-route island can have a solver option that the UI
// deliberately does not expose as a second choice. Never assign keelAim directly.
export function* paidKeelAttempts(g,i){
 const seen=new Set();
 for(let n=0;n<200;n++){
  const aim=g.s.towers[i].keelAim,key=aim?aim.lane+'/'+aim.point:'auto';
  assert(!seen.has(key),'Cycle repeated a manual aim before reaching Auto: '+key);
  seen.add(key);
  const trial=Game.restore(g.s);assert(trial);trial.paused=false;
  yield {trial,manual:!!aim};
  if(!g.turn(i)){
   assert.equal(key,'auto','Cycle must remain usable until returning to Auto');
   return;
  }
  if(!g.s.towers[i].keelAim)return;
 }
 assert.fail('Keel Cycle did not return to Auto');
}
