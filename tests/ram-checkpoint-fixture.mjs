import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {journey} from '../docs/navigation.js';
import {buy,Memory,sail} from './score3-custody-fixture.mjs';
import {currentCheckpoint,currentRecipe} from './scenario.mjs';
import {orders} from './plans.mjs';

export const modes=['classic','surge','tempest'];
export const recipes=[[3,7,111,555],[4,0,97,762],[8,8,213,478]];
export const otherGates=[[8,8,147,335,2,1],[15,7,180,203,3,2]];
export const revision=normalScore('classic');
export const slotFor=s=>runKey(s.id,s.difficulty,s.free,revision,s.layout);
export const edge=g=>g.s.enemies.find(e=>e.high>g.level.routes[e.lane].length);
export const losses={id:8,mode:'tempest',wave:37,site:8,angle:213,buildAt:582};

export function blank(id,mode,wave){
 const {game:g}=currentCheckpoint(id,wave,mode,null,false);
 for(const [i,t] of g.s.towers.entries())if(t)assert(g.sell(i));
 return g;
}

export function until(g,tick){
 while(g.s.mode==='sail'&&g.s.tick<tick)g.step();
 assert.equal(g.s.tick,tick);
}
export function makeCase(id,mode){return new Game(id,undefined,mode,{revision})}
export function arm(g,site,angle,buildAt){
 assert(g.start());until(g,buildAt);
 assert(g.build(site,'ram'));assert(g.turn(site,{degrees:angle}));
 assert(Game.restore(g.s),'checkpoint before impact is ordinary and restorable');
 return g;
}
export function late(emit){
 const {id,mode,wave,site,angle,buildAt}=losses;
 const g=blank(id,mode,wave);
 assert.equal(g.s.money,2703);
 g.emit=emit||g.emit;
 return arm(g,site,angle,buildAt);
}

// Fill the chart with actual, paid wins up through the watch, not copied
// star vectors or faked receipts. No progression should change on Retry.
export function credited(id,mode){
 const disk=new Memory(),book=new LogBook(disk,false,true);
 assert(book.select(mode,true,revision));
 for(const course of journey){
  const g=makeCase(course,mode),recipe=currentRecipe(course,mode);
  const q=orders(course,mode,recipe.slice(0,2),g.level.layout);
  while(g.s.mode==='plan'){buy(g,q);sail(g,recipe[2])}
  assert.equal(g.s.mode,'won');assert.equal(g.s.life,g.maxLife);assert(book.finish(g));
  if(course===id)break;
 }
 book.last=id;book.prefs.muted=true;book.prefs.speed=1;
 assert(book.save());
 const win=JSON.parse(disk.getItem(KEY)).charts[mode].coastScore.coastWins[id];
 assert.equal(win.mode,'won');assert.equal(win.receipt.wave,makeCase(id,mode).level.waves.length);
 return {disk,book,win};
}
