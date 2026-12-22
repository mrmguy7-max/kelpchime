import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {direction,footprint,Head,project} from '../docs/rig.js';
import {blank} from './ram-checkpoint-fixture.mjs';
import {clone} from './scenario.mjs';

// Deliberately focused Stormwall W30 view: first 29 waves and funds earned
// with registered paid commands; sell at the ordinary planning checkpoint
// and buy/upgrade a single real Ram. No injected currency, position, enemy,
// changed damage, or hand-authored event. Browser may set heading natively.
export const site=4;
export const ramCases=[
 {name:'east',angle:90,grade:4,tick:214,hits:3,size:[390,844]},
 {name:'south',angle:180,grade:4,tick:224,hits:3,size:[390,844]},
 {name:'north',angle:0,grade:4,tick:208,hits:3,size:[320,568]},
 {name:'west',angle:270,grade:4,tick:183,hits:3,size:[320,568],reduced:true,contrast:true},
 {name:'diagonal-east',angle:50,grade:4,tick:225,hits:3,size:[568,320]},
 {name:'diagonal-west-narrow',angle:250,grade:5,tick:212,hits:6,size:[390,844],reduced:true},
 {name:'branch-ii-wide',angle:250,grade:2,tick:212,hits:3,size:[390,844]},
 {name:'automatic',angle:null,grade:4,tick:203,hits:3,size:[390,844]}
];
let seed;
export function paidPlan(grade){
 seed??=clone(blank(16,'classic',30).s);
 const g=Game.restore(seed);assert(g);g.paused=false;
 assert(g.build(site,'ram'));
 assert(g.upgrade(site));
 for(let i=0;i<Math.floor(grade/2);i++)assert(g.upgrade(site,grade%2));
 assert.equal(g.s.towers[site].grade,grade);
 return g
}
export function projectRelease(g,e){
 const foot=footprint(g.level,site),target=e.meet||e.end;
 const head=new Head(foot,'ram',direction(foot,'ram',target),e.uid);
 let released;head.aim({...e,targets:[{...target}]},value=>{released=value});
 assert(released&&released.pose.foot.ramKit);
 assert.deepEqual(released.pose,project(foot,'ram',direction(foot,'ram',target),e.grade));
 return released
}
export function contactRun(spec,GameClass=Game){
 const seed=paidPlan(spec.grade).s,g=GameClass.restore(seed);assert(g);g.paused=false;
 if(spec.angle!==null)assert(g.turn(site,{degrees:spec.angle}));
 else assert.equal(g.s.towers[site].tracking,g.s.towers[site].link);
 let event;
 g.emit=e=>{if(e.kind==='surge'&&g.s.tick===spec.tick)event=clone(e)};
 assert(g.start());
 while(g.s.mode==='sail'&&g.s.tick<spec.tick)g.step();
 assert.equal(g.s.tick,spec.tick);assert(event,spec.name+' real paid release missing');
 assert.equal(event.changes.length,spec.hits);
 return {event,g}
}
