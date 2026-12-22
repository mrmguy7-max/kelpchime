import assert from 'node:assert/strict';
import test from 'node:test';
import {levels,levelFor} from '../docs/levels.js';
import {beasts} from '../docs/catalog.js';
import {chapters} from '../docs/navigation.js';
import {finalBoss} from '../docs/bosses.js';
import {normalScore,COAST_SCORE} from '../docs/scores.js';
import {auditDiversity} from '../tools/score3-diversity.mjs';

const modes=['classic','surge','tempest'],expected=[[12,22,32],[18,28,38],[24,34,44],[30,40,50]];
test('Score3 has exactly the approved 72 ranked schedules, six bonus waves each, and no ordinary bosses',()=>{
 let total=0,bosses=0,highest=0;
 for(const current of levels)for(const [tier,mode] of modes.entries()){
  assert.equal(normalScore(mode),COAST_SCORE);
  const l=levelFor(current.id,mode,COAST_SCORE),count=expected[current.chapter][tier];
  assert(l&&l.routes===current.routes&&l.pads===current.pads&&l.scene===current.scene&&l.track===current.track);
  assert.equal(l.waves.length,count);total+=l.waves.length;
  const campaignBoss=tier>0&&current.id===chapters[current.chapter].ids.at(-1)?[finalBoss[current.chapter]]:[];
  const species=l.waves.flatMap(w=>w.queue.filter(x=>beasts[x.kind].boss).map(x=>x.kind));
  assert.deepEqual(species,campaignBoss);bosses+=species.length;
  if(campaignBoss.length)assert(l.waves.at(-1).queue.some(x=>x.kind===campaignBoss[0]));
  const old=levelFor(current.id,mode,1);
  const a=levelFor(current.id,mode,COAST_SCORE,true,1),b=levelFor(current.id,mode,COAST_SCORE,true,97021);
  assert.equal(a.waves.length,6);assert.equal(b.waves.length,6);
  assert.deepEqual(a.waves,levelFor(current.id,mode,COAST_SCORE,true,1).waves);
  assert.notDeepEqual(a.waves,b.waves);assert.notDeepEqual(a.waves,levelFor(current.id,mode,1,true,1).waves);
  for(const w of [...l.waves,...a.waves,...b.waves]){
   assert(w.name&&w.queue.length&&Number.isFinite(w.scale));highest=Math.max(highest,w.queue.length);
   assert.deepEqual(w.lanes,[...new Set(w.queue.map(x=>x.lane))].sort());
   assert(w.queue.every((x,i)=>beasts[x.kind]&&l.routes[x.lane]&&Number.isInteger(x.tick)&&x.tick>=0&&(!i||x.tick>=w.queue[i-1].tick)));
   if(l.contract)assert.equal(w.pay??l.stipend,l.stipend);
  }
  assert(a.waves.every(w=>w.queue.every(q=>!beasts[q.kind].boss)));
  assert.equal(l.bank,old.bank);assert.equal(l.refit,old.refit);assert.equal(l.interest,old.interest);
 }
 assert.equal(total,2232);assert.equal(bosses,8);assert(highest<=128);
});

test('new encounters add strategic formations, not repeats renamed or inflated',()=>{
 const a=auditDiversity(levels,levelFor);
 assert.deepEqual({repeats:a.repeats,thin:a.thin},{repeats:[],thin:[]});
});
