import test from 'node:test';
import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {masterConfig,masterMap,masterWatch} from '../docs/master-watch.js';
import {MasterEditor} from '../docs/master-editor.js';
import {commitMasterSlot,masterSlots,slotKey} from '../docs/master-slots.js';
import {receipt,report} from '../docs/panels.js';
import {sideReport} from '../docs/practice.js';
import {Disk,seedWatch} from './save-controls-fixture.mjs';
import {currentRecipe,sail,spend} from './scenario.mjs';
import {orders} from './plans.mjs';
import {toll,tollOrders,tollPayments} from './watch-polish-fixture.mjs';

const cfg=(id,effects=[],waves=2)=>masterConfig({version:1,id,mode:'classic',waves,effects});
const memory=()=>new Disk(seedWatch('paid'));
const replace=(before,after,state='ready')=>{
 const ed=new MasterEditor(after.id,after.mode,{});
 ed.choice={i:1,operation:'replace',name:'Specific <draft>',state,config:before};
 ed.config=after;return ed.confirmation()
};
test('the same count does not hide added, changed or removed pad effects',()=>{
 const before=cfg(0,[[5,'slow']]),after=cfg(0,[[0,'fast']]),html=replace(before,after);
 assert.notEqual(html,replace(before,before));
 assert.match(html,/1 of 6 sites customized[\s\S]+1 of 6 sites customized/);
 assert.match(html,/Site 1:<\/b> Map default → Fast site/);
 assert.match(html,/Site 6:<\/b> Slow site → Map default/);
 assert.doesNotMatch(html,/Site [2-5]:/);
 assert.match(replace(before,before),/No site changes/);
 assert.doesNotMatch(replace(before,before),/→/);
 assert.match(replace(cfg(0,[[0,'neutral']]),cfg(0,[[0,'slow']])),/Site 1:<\/b> Neutral → Slow site/);
 assert.match(html,/Specific &lt;draft&gt;/);
});
test('all-pad actions group repeated changes and only compare equal courses',()=>{
 const all=levels[8].pads.map((_,i)=>[i,'slow']),before=cfg(8,all),cleared=replace(before,cfg(8));
 assert.equal([...cleared.matchAll(/Slow site → Map default/g)].length,1);
 assert.match(cleared,/Sites 1, 2, 3, 4, 5, 6, 7, 8, 9, 10/);
 const different=replace(cfg(0,[[0,'fast']]),cfg(8,[[0,'slow']]));
 assert.match(different,/Different islands/);
 assert.match(different,/Saved sites[\s\S]*Site 1:<\/b> Fast site[\s\S]*Replacement sites[\s\S]*Site 1:<\/b> Slow site/);
 assert.doesNotMatch(different,/→/);
 const review=replace(cfg(0,[[0,'fast']]),cfg(0), 'review');
 assert.match(review,/Saved<\/strong> · Needs review/);
 assert.doesNotMatch(review,/Fast site|No site changes|→/);
 assert.match(review,/Replacement sites[\s\S]*Map defaults on all sites/);
 const invalid=replace(null,cfg(0,[[0,'fast']]),'invalid');
 assert.match(invalid,/Saved site settings are unavailable/);
 assert.match(invalid,/Replacement sites[\s\S]*Site 1:<\/b> Fast site/);
});
test('opening comparison never writes, and a stale Replace still loses to the committed slot',()=>{
 const s=memory(),before=cfg(0,[[5,'slow']]),after=cfg(0,[[0,'fast']]);
 let list=masterSlots(s);
 for(let i=1;i<=5;i++)assert.equal(commitMasterSlot(s,{i,operation:'save',epoch:list.epoch,raw:null,name:'Plan '+i,config:before}),'ok');
 list=masterSlots(s);
 const snapshots=s.snapshot(),held=list.rows[0],cmd={...held,operation:'replace',epoch:list.epoch,config:after};
 assert.match(replace(held.config,after),/Slow site → Map default/);
 assert.deepEqual(s.snapshot(),snapshots);
 assert.equal(commitMasterSlot(s,cmd),'ok');
 assert.equal(commitMasterSlot(s,cmd),'changed');
 assert.deepEqual(masterSlots(s).rows[0].config.effects,after.effects);
 for(let i=2;i<=5;i++)assert.equal(s.getItem(slotKey(i)),snapshots[slotKey(i)]);
 assert.equal(commitMasterSlot(s,{...cmd,i:6}), 'full')
});
test('four genuine Tollwater wave receipts display each signed payment and no invented interest',()=>{
 const s=memory(),before=s.snapshot(),g=masterWatch(cfg(toll,[],4),undefined,s);
 tollOrders.forEach((moves,i)=>{
  const {launch,...expected}=tollPayments[i],q=moves.slice();
  spend(g,q);assert.equal(q.length,0);assert.equal(g.s.money,launch);
  sail(g);assert.equal(g.s.life,6);assert.deepEqual(g.s.receipt,expected);
  assert.equal(g.s.money,launch+expected.bounty+expected.award+expected.interest);
  const markup=sideReport(g);assert(markup.includes(receipt(expected,'Wave '+expected.wave)));
  assert.equal(markup.includes('data-pay="interest"'),expected.interest>0);
  assert.match(markup,i===3?/Replay this challenge/:new RegExp('Plan wave '+(i+2)))
 });
 assert(!g.start());assert.deepEqual(s.snapshot(),before)
});
test('full-length Tollwater uses the same real interest receipt, other islands and losses do not invent it',()=>{
 const s=memory(),before=s.snapshot(),full=masterMap(toll,'classic').waves.length;
 const game=masterWatch(cfg(toll,[],full),undefined,s),choice=currentRecipe(toll);
 const q=orders(toll,'classic',choice.slice(0,2),game.level.layout);
 for(let w=1;w<=full;w++){spend(game,q);sail(game,choice[2]===true);assert.equal(game.s.life,6)}
 assert.equal(game.s.mode,'won');assert.equal(game.s.receipt.wave,full);
 assert.equal(game.s.receipt.interest,40);
 const html=sideReport(game);assert(html.includes(receipt(game.s.receipt,'Wave '+full)));
 assert.match(html,/Replay this challenge/);assert.doesNotMatch(html,/Plan wave/);
 const ranked=report(game,{credited:()=>true,activeLayout:()=>game.s.layout,runs:new Map(),state:()=>null,total:0});
 assert(ranked.includes(receipt(game.s.receipt)));
 const normal=masterWatch(cfg(0,[],1),undefined,s);
 assert(normal.build(1,'dart')&&normal.build(3,'dart'));sail(normal);
 assert.equal(normal.s.receipt.interest,0);assert.doesNotMatch(sideReport(normal),/data-pay="interest"/);
 const lost=masterWatch(cfg(toll,[],4),undefined,s);sail(lost);
 assert.equal(lost.s.mode,'lost');assert.match(sideReport(lost),/No clear pay/);
 assert.doesNotMatch(sideReport(lost),/class="receipt"|data-pay="interest"/);
 assert.deepEqual(s.snapshot(),before)
});
