import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {loomContacts,loomUpgrade} from '../docs/loom-preview.js';
import {levels} from '../docs/levels.js';
import {levels as stock} from './stock-geometry.mjs';
import {controls} from '../docs/controls.js';
import {sampleChannel} from '../docs/swim.js';

const workshop=(g,i)=>{
 const result=controls(g,{index:i},{});
 return typeof result==='string'?result:result.panel
};
const setup=(id,site,post,branch=1)=>{
 const g=new Game(id,undefined,'classic',{layout:null});g.s.money=500;
 assert(g.build(site,'loom'));assert(g.upgrade(site));assert(g.upgrade(site,branch));
 if(g.s.towers[site].link!==post)assert(g.turn(site,post));
 return g
};
test('Iron Narrows distinguishes two crossings, two follow-ups, and no new Cast Net posts',()=>{
 const i=5,g=setup(2,i,4),t=g.s.towers[i],q=g.bearing(i);
 assert.equal(q.label,'Post 5');
 assert.equal(q.crossings.length,2);
 assert.deepEqual(loomUpgrade(g,i,t,5),{before:4,after:4,added:0});
 const contacts=loomContacts(g.level,q,2);
 assert.deepEqual(contacts.map(x=>x.label).sort(),['+3','+4','1','2']);
 for(const m of contacts) {
   const {d,lane}=q.crossings[m.index];
   assert.equal(m.d,d+(m.kind==='follow'?28:0));
   assert.deepEqual({x:m.x,y:m.y},sampleChannel(g.level.routes[lane],m.d))
 }
 const before=structuredClone(g.s);
 const html=workshop(g,i);
 assert.match(html,/79→111 base cut · Adds a slow<br>No new posts here/);
 assert.match(html,/id="loomCoverage"[^>]*>2 crossings and 2 possible follow-ups on one tether/);
 assert.match(html,/Targeting · Tether<\/small>\s*<b data-target-value>Post 5 · 2 cuts<\/b>/);
 assert.match(html,/data-do="turn">[\s\S]*?class="targetAction">Cycle <span aria-hidden="true">›<\/span>/);
 assert.deepEqual(g.s,before,'inspecting never changes game data or the chosen post');
 assert(g.upgrade(i,1));
 assert.equal(g.bearing(i).key,4);
 assert.match(workshop(g,i),/111 base cut · 4 posts/);
});
test('Iron Narrows has a free-standing follow-up and unique shared badge names',()=>{
 const i=5,g=setup(2,i,0),t=g.s.towers[i];
 assert(g.upgrade(i,1));
 const marks=()=>loomContacts(g.level,g.bearing(i),2);
 const [cut,after]=marks();
 assert.equal(cut.label,'1');assert.equal(after.label,'+2');
 assert(Math.hypot(after.bx-after.x,after.by-after.y)>=20-1e-7,'leader clears the Loom tip');
 assert(g.turn(i,6));assert.deepEqual(marks().map(m=>m.label),['1','2*','+3']);
 assert.match(workshop(g,i),/# Cut · \+ Next · \* Both/);
 assert(g.turn(i,4));assert(marks().every(m=>m.x===m.bx&&m.y===m.by),'open-water badges stay on the cuts');
});
test('Loom rank IV reports additional legal choices only where they exist',()=>{
 const i=0,g=setup(2,i,2),t=g.s.towers[i];
 assert.deepEqual(loomUpgrade(g,i,t,5),{before:4,after:5,added:1});
 assert.match(workshop(g,i),/Adds a slow<br>\+1 post here/);
 const narrow=setup(2,5,4,0);
 const html=workshop(narrow,5);
 assert.match(html,/114→161 base cut · 60% extra on heavy swimmers/);
 assert.match(html,/Numbers mark the cuts/);
 assert.ok(!html.includes('+ Follow-up'));
});
test('near-coincident Echo Strait markers merge without hiding either trigger',()=>{
 const i=3,g=setup(15,i,5),t=g.s.towers[i],q=g.bearing(i);
 assert(g.upgrade(i,1));
 const marks=loomContacts(g.level,g.bearing(i),2);
 const overlaps=marks.filter(x=>x.members.some(m=>m.kind==='cut')&&x.members.some(m=>m.kind==='follow'));
 assert.equal(overlaps.length,1);
 const [close]=overlaps;
 assert.match(close.label,/^\d+\*$/);
 assert.equal(close.members.length,4,'two shared routes, a cut and follow-up per route');
 for(const follow of close.members.filter(m=>m.kind==='follow')){
   const cut=close.members.find(m=>m.kind==='cut'&&m.lane===follow.lane);
   assert(cut);
   assert.ok(Math.abs(cut.d-follow.d)<.12);
 }
 assert.equal(marks.flatMap(x=>x.members).length,q.crossings.length*2);
});
for(const [maps,layout] of [[stock,null],[levels,undefined]])test((layout===null?'Stock':'Latest')+' every displayed Loom hit uses an actual legal bearing and distance',()=>{
 let placements=0,choices=0;
 for (const l of maps.filter(x=>x.open.includes('loom'))){
  const g=new Game(l.id,undefined,'classic',{layout});
  for(let i=0;i<l.pads.length;i++){
   const t={type:'loom',grade:5},opts=g.options(i,t);
   if(opts.length)placements++;
   for(const q of opts){
    choices++;
    const contacts=loomContacts(l,q,2).flatMap(m=>m.members),a=contacts.filter(m=>m.kind==='cut'),b=contacts.filter(m=>m.kind==='follow');
    assert.equal(a.length,q.crossings.length);
    assert.equal(b.length,q.crossings.filter(c=>c.d+28<l.routes[c.lane].length).length);
    for(const c of b){
     assert.equal(c.d,q.crossings[c.index].d+28);
     assert(c.d<=l.routes[c.lane].length);
    }
   }
  }
 }
 if(layout===null){assert.equal(placements,81);assert.equal(choices,419)}
 else{assert(placements>0);assert(choices>=placements)}
});

test('visible hits match real combat and grouped overlaps preserve one strike per tick',()=>{
 const g=setup(2,5,4),i=5;
 assert(g.upgrade(i,1));
 const hits=loomContacts(g.level,g.bearing(i),2).flatMap(m=>m.members);
 for(const h of hits){
  g.s.enemies=[];
  const e=g.spawn('h',h.lane,h.d-.2),hp=e.hp;
  e.high=e.d=h.d+.4;
  g.fire(g.s.towers[i],i,g.s.enemies);
  assert.equal(hp-e.hp,h.kind==='follow'?83:105);
  assert.equal(e.chill,21);
 }
 const x=setup(15,3,5);assert(x.upgrade(3,1));
 const overlap=loomContacts(x.level,x.bearing(3),2).find(m=>m.members.length===4);
 const contacts=overlap.members.filter(m=>m.lane===0);
 const start=Math.min(...contacts.map(c=>c.d))-.1,end=Math.max(...contacts.map(c=>c.d))+.1;
 const e=x.spawn('f',0,start),hp=e.hp;
 e.high=e.d=end;
 x.fire(x.s.towers[3],3,x.s.enemies);
 assert.equal(hp-e.hp,111);
});
