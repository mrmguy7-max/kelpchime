import assert from 'node:assert/strict';
import {placedFixture} from './placed-target-fixture.mjs';
import {Game} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {openLoomDraft} from '../docs/loom-controller.js';
import {registeredLoomAtlas} from '../docs/loom-atlas.js';
const a=placedFixture('loom',{choices:2});
const g2=new Game(17,undefined,'classic',{revision:normalScore('classic')});g2.s.money=432;assert(g2.build(0,'loom'));
for(const {g,i} of [a,{g:g2,i:0}]){
 g.loomExperiment=registeredLoomAtlas(g.level);assert(g.loomExperiment);
 assert(g.upgrade(i,0));const prev=g.s.money;
 const d=openLoomDraft(g,{index:i},'upgrade',1);
 assert(d.suggest());assert.equal(d.state().quote.code,'needs-second');d.step(1);
 assert(d.suggest());assert.equal(d.state().quote.code,'legal');assert.equal(g.s.money,prev);assert.equal(d.apply().code,'legal');
 const d2=openLoomDraft(g,{index:i},'upgrade',1);assert.equal(d2.state().quote.code,'legal');assert.equal(d2.apply().code,'legal');
 assert.equal(g.s.towers[i].grade,5);
 console.log(g.level.name,i+1,g.s.towers[i].loomV1.points,g.s.money)
}
