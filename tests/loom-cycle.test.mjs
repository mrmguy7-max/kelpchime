import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Game} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {registeredLoomAtlas} from '../docs/loom-atlas.js';
import {openLoomDraft} from '../docs/loom-controller.js';
import {quoteAnchorPointers} from '../docs/anchor-engine-bridge.js';

const clone=o=>JSON.parse(JSON.stringify(o));
const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
test('every registered pad/rank suggests real legal cuts, cycles independently and never changes money or towers until Apply',()=>{
 let pads=0,grades=0,offered=0,pairs=0,cycles=0,only=0,latency=[];
 for(let id=0;id<24;id++){
  const g=new Game(id,undefined,'classic',{revision:normalScore('classic')});
  const ed=registeredLoomAtlas(g.level);assert(ed,'missing atlas '+id);g.loomExperiment=ed;
  for(let pad=0;pad<g.level.pads.length;pad++){
   pads++;
   for(let grade=0;grade<6;grade++){
    grades++;
    g.s.towers[pad]={type:'loom',grade,uid:1};
    const original=clone(g.s);
    const quote=points=>quoteAnchorPointers(g,{pad,grade,points,edition:ed,allowMooring:ed.allowMooring,partial:true});
    const d=openLoomDraft(g,{index:pad},'move');assert(d);
    const label=[id,pad,grade].join('/');
    const begin=performance.now(),st=d.state();latency.push(performance.now()-begin);
    assert(st.spots.length>0,label+' no suggested anchor');
    for(const p of st.spots){let q=quote([p]);assert(['legal','needs-second'].includes(q.code),label+' bad first dot');offered++}
    assert(d.suggest());const first=d.state().points[0];
    if(st.spots.length>1){assert(d.suggest());assert(!same(first,d.state().points[0]),label+' no real cycle');cycles++}
    else{assert(!d.suggest());only++}
    if(st.count===2){
     d.step(1);let second=d.state();assert(second.spots.length,label+' no legal second');
     for(const p of second.spots){assert.equal(quote([second.points[0],p]).code,'legal',label+' bad second dot');offered++}
     assert(d.suggest());let pair=clone(d.state().points),proof=quote(pair);assert.equal(proof.code,'legal');assert(new Set(proof.hits.map(x=>x.wire)).size===2);pairs++;
     if(second.spots.length>1){assert(d.suggest());assert.deepEqual(d.state().points[0],pair[0]);assert(!same(d.state().points[1],pair[1]));cycles++}
     else{assert(!d.suggest());only++}
     d.step(0);const other=clone(d.state().points[1]),firstBefore=clone(d.state().points[0]),s=d.state();
     for(const p of s.spots){assert.equal(quote([p,other]).code,'legal',label+' bad first replacement dot');offered++}
     if(s.spots.length>1){assert(d.suggest());assert.deepEqual(d.state().points[1],other);assert(!same(firstBefore,d.state().points[0]));cycles++}
    }
    d.abort();assert.deepEqual(g.s,original,label+' preview mutated real watch');g.s.towers[pad]=null;
   }
  }
 }
 latency.sort((a,b)=>a-b);console.log(JSON.stringify({pads,grades,offered,pairs,cycles,only,firstStateMs:{median:latency[Math.floor(latency.length/2)],p95:latency[Math.floor(latency.length*.95)],max:latency.at(-1)}}));
 assert.equal(pads,205);assert.equal(grades,1230);assert.equal(pairs,410);assert(cycles>1200)
});
