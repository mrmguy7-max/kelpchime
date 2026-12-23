import assert from 'node:assert/strict';
import {test} from 'node:test';
import {occupiedGate,placementShift} from '../docs/board.js';
import {levels} from '../docs/levels.js';
import {beasts} from '../docs/catalog.js';

test('temporary portrait placement crop is upward only, preserves scale and exposes selected pad even on short views',()=>{
 assert(placementShift(42,35,300)===0);
 assert.equal(placementShift(423,65,300),-197);
 for(const visible of [110,190,320,570])for(const radius of [20,35,70,110,210])for(const center of [24,50,100,220,330,610]){
  const dy=placementShift(center,radius,visible),projected=center+dy;
  assert(dy<=0);assert(projected>=23);assert(projected<=visible-22);
  if(visible>=2*radius+20&&center>=radius+9)assert(projected+radius<=visible-8.5,'available lower arc must stay visible');
 }
 assert.equal(placementShift(410,80,30),0,'side panes and unmeasurable bounds must not translate');
});
test('active gate label is only foregrounded near actual swimmer bodies, with every authored entrance geometry',()=>{
 const kind=Object.keys(beasts).find(k=>!beasts[k].boss),size=beasts[kind].size||10;
 for(const l of levels)for(let i=0;i<l.routes.length;i++){
  const p=l.routes[i].samples[12],gate=l.reefTrial?p.x+(i===0?-32:32):p.x,x=Math.max(12,Math.min(408,gate)),y=Math.max(12,p.y);
  assert.equal(occupiedGate(l,i,[]),false);
  assert.equal(occupiedGate(l,i,[[{kind},{x,y}]]),true);
  assert.equal(occupiedGate(l,i,[[{kind},{x:x+size+13,y}]]),true);
  assert.equal(occupiedGate(l,i,[[{kind},{x:x+size+15,y}]]),false);
 }
});
