import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {gear} from '../docs/catalog.js';
import {distance} from '../docs/routes.js';
import {firstReach,ownRing,reach} from '../docs/tactics.js';
import {summary} from '../docs/controls.js';

test('the reach warning matches the ring on every site, tower and rank',()=>{
 const dry=[];
 for(const l of levels)for(const type of l.open.filter(ownRing))l.pads.forEach((p,i)=>{
  const wet=grade=>l.routes.some(r=>r.samples.some(q=>distance(q,p)<=reach(l,gear[type].levels[grade])));
  for(let grade=0;grade<6;grade++){
   const rank=grade<2?grade:grade<4?2:3;
   assert.equal(firstReach(l,i,{type,grade})===rank,wet(grade),[l.name,i+1,type,grade].join(' '))
  }
  if(!wet(0))dry.push([l.name,i+1,type].join(' '))
 });
 assert.deepEqual(dry.sort(),['Breakwater Mouth 11 kelp','Far Moorings 3 kelp','Lace Reef 4 kelp','Lace Reef 4 kiln','Lace Reef 7 kelp','Lace Reef 7 kiln'])
});
test('a dry preview names the first useful rank and never blocks the purchase',()=>{
 const g=new Game(8);g.s.money=5000;
 assert.match(summary({type:'kiln',grade:0},g,3),/No channel in reach until rank II</);
 assert.match(summary({type:'kiln',grade:0},g,6),/No channel in reach until rank III</);
 assert.doesNotMatch(summary({type:'dart',grade:0},g,3),/No channel/);
 assert.doesNotMatch(summary({type:'kiln',grade:0},g,1),/No channel/);
 assert(g.build(3,'kiln'));assert(g.upgrade(3,0));
 assert.doesNotMatch(summary(g.s.towers[3],g,3),/No channel/)
});
