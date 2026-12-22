// Known-valid model snapshots for inspecting the placed UI without playing
// every campaign. The test wallet buys/grades the towers via normal commands.
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear,linked} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {finalApproach} from './save-controls-fixture.mjs';

const mode='classic',revision=normalScore(mode);
function opening(id,emit){
 const g=new Game(id,emit,mode,{revision});g.s.runId='qa-placed-target-'+id;g.s.money=7200;return g
}
export function placedFixture(type,{partners=linked.includes(type)?2:0,choices=0,prefer,emit}={}){
 if(type==='keel'){
  const g=finalApproach();g.s.money=7200;g.emit=emit??g.emit;
  for(let i=0;i<g.level.pads.length;i++)if(!g.s.towers[i]&&g.build(i,type))return {g,i};
  throw Error('No current eligible Keel site in paid wave-12 fixture');
 }
 const order=prefer==null?levels:[levels[prefer],...levels.filter(l=>l.id!==prefer)];
 for(const l of order){
  if(l.fixture||type==='ram'&&l.reefTrial||!opening(l.id).open.includes(type))continue;
  for(let i=0;i<l.pads.length;i++){
   const g=opening(l.id,emit);
   if(!g.build(i,type))continue;
   if(partners){
    for(let j=0;j<l.pads.length&&g.options(i).length<partners;j++)if(j!==i)g.build(j,'dart');
    if(g.options(i).length!==partners)continue;
   }
   if(g.options(i).length<choices||type==='ram'&&!g.bearing(i))continue;
   assert.equal(g.s.towers[i].type,type);
   assert.equal(g.s.towers[i].grade,0);
   return {g,i}
  }
 }
 throw Error('No legal placed fixture for '+gear[type].name+' with '+partners+' partners')
}
