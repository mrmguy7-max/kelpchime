// Purposely selected demonstrations on the unchanged campaign. No grants,
// shop manipulation, skipped waves, special health, commands or bonus bells.
// The single letter in each token identifies a family. Case selects one of
// its two branches, the following number is the post as shown in the UI.
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {gear,types,HZ} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {twin} from './forks.mjs';
import {plan,run,symbol} from './bench.mjs';

// Internal island index, difficulty, build order, opening width, compared post.
// Zero opening width means master the first post before buying the second.
const rows=[
  [4,"classic","d4 d3 k7 b6 p2 u5 D1",2,4],
  [17,"tempest","e7 k5 b8 P2 A4 h3 e1 k6",2,8],
  [6,"tempest","k6 D5 P2 b3 E7 K1 D4",4,6],
  [12,"classic","H4 Q5 A2 p6 b1 E3",5,6],
  [16,"tempest","a5 A2 Q4 H6 k9 b7 E1 s3 H8",0,5],
  [13,"tempest","e2 A3 k7 E4 E5 s1 H6",2,2],
  [17,"classic","H7 A5 y8 P2 k4 b3 E1 s6",2,8],
  [14,"surge","Q8 c5 Q7 k2 e4 Q6 P3 k1",0,5],
  [17,"tempest","e7 k5 B8 P2 A4 h3 e1 k6",2,3],
  [15,"tempest","k7 u8 P6 P4 b5 s3 H2 A1",2,8],
  [13,"tempest","P2 s3 P4 k7 E5 s1 H6",2,3],
  [12,"surge","t5 q2 E6 t4 P1 B3",2,5],
  [12,"classic","q4 Q2 q6 E5 P1 B3",2,4],
  // Keep the original result below. This placement makes both crowns matter.
  [14,"tempest","Q8 r5 k7 Q2 E4 D6 P3 k1",2,5],
  [14,"tempest","k7 w8 P5 B2 E4 Q6 P3 k1",2,8]
];
const examples={},differences=[];
let omitted=0,downgraded=0,fewerHearts=0;
for(const [j,row]of rows.entries()){
 const [id,mode,order,opening,post]=row,l=levels[id],key=types[j];
 const tokens=order.split(' ');
 assert.equal(new Set(tokens.map(t=>t.slice(1))).size,tokens.length);
 for(const t of tokens){
  assert.match(t,/^[a-z][1-9][0-9]?$/i);
  assert.ok(l.open.includes(symbol[t[0].toLowerCase()])&&l.pads[+t.slice(1)-1]);
 }
 const v=twin(row);
 assert.ok(v,key+' needs two affordable, effective, full-heart wins with equal wave purchases');
 assert.equal(v.left.key,key);
 assert.deepEqual([v.left.crown,v.right.crown],gear[key].crowns);
 for(const arm of [v.left,v.right]){
  assert.equal(arm.uses,0);
  assert.equal(arm.end,l.waves.length);
  assert.ok(arm.work>=10&&arm.activeWaves>=4&&arm.end-arm.first>=4)
 }
 assert.equal(v.post.win,false,gear[key].name+' now survives the post omission');
 omitted++;
 for(const x of v.rankIII){
  if(!x.win)downgraded++;
  else if(!x.full)fewerHearts++;
 }
 const label=gear[key].name+' on '+(id+1)+' '+l.name+' · '+mode+' · post '+post;
 console.log(label,'mastered before wave',v.left.first,'active waves',v.left.activeWaves,v.right.activeWaves,'without post lost wave',v.post.end,'without final upgrade',v.rankIII.map(x=>x.win?'won with '+x.life:'lost wave '+x.end).join(' / '));
 examples[key]={island:id+1,level:l.name,mode,order,opening,post,comparison:v};
 differences.push(v.firstDifference)
}
// In the original Tollwater example the automatic broad fan can also
// clear at rank III. Keep this counterexample visible beside the pair.
const fan=twin([14,"tempest","Q8 r5 k7 Q2 E4 Q6 P3 k1",2,5]);
assert(fan&&!fan.post.win);
assert.deepEqual(fan.rankIII.map(v=>[v.win,v.life]),[[true,6],[false,0]]);
console.log('Original Tollwater rank III, auto',fan.rankIII.map(v=>[v.life,v.end]));
assert.equal(Object.keys(examples).length,15);
assert.equal(differences.length,types.length);
// Every example is a selected witness. A rebalanced edition may want
// different examples. Never use this to estimate a typical player's win rate.
assert.equal(downgraded,2*types.length,'at least one rank III alternative now wins');
const summary={families:rows.length,fullWins:rows.length*2,withoutPostLost:omitted,withoutFinalLost:downgraded,withoutFinalLower:fewerHearts,withoutFinalFull:rows.length*2-fewerHearts-downgraded};
console.log(summary);

// Same five towers, same specialties, same purchase schedule, different order
// around a single spiral. Report actual combat ticks, excluding input and menus.
const times=['H4 Q3 P5 k1 b2','H1 Q2 P5 k4 b3'].map(order=>{
 const s=run(9,'classic',plan(9,order,2),{trace:true});
 assert.ok(s.win&&s.hp===6&&s.game.s.uses===0&&s.stops===849);
 return {order,ticks:s.total,seconds3x:+(s.total/(3*HZ)).toFixed(2),cash:s.cash,master:s.master,
  shopping:s.order.map(w=>[w.cash,...w.acts.map(([op,,arg])=>[op,arg])])}
});
assert.deepEqual(times[0].shopping,times[1].shopping);
assert.equal(times[0].cash,times[1].cash);
assert.ok(times[0].seconds3x>times[1].seconds3x+40);
console.log('Spiral Watch, identical orders and balance at 3×',times.map(s=>s.seconds3x));
mkdirSync('test-results',{recursive:true});
writeFileSync('test-results/forks.json',JSON.stringify({summary,examples,times},null,2));
