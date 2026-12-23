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
export const ramSampleAges=[0,.047,.125];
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

/** Verify the hosted sampler's proof; never turn a missing frame into a pass. */
export function assertNativeRamFrames({event,frames,frameWindow,captureSize},frozenWebKit,label){
 assert(event?.changes?.length,label+' real sampled shot');
 assert.equal(frames.length,ramSampleAges.length,label+' three genuine frames');
 assert.equal(frameWindow,frozenWebKit?'effect-lifetime':'eight-ticks',label+' expected sampling scope');
 const [width,height]=captureSize;
 assert(Number.isInteger(width)&&width>0&&Number.isInteger(height)&&height>0,label+' actual canvas size');
 const prefix='data:image/png;base64,',signature='89504e470d0a1a0a';
 const hit=event.changes[0],seen=new Set();
 let lastAge=-1,lastDraw=0,lastTick=event.tick;
 for(const [i,f] of frames.entries()){
  assert.deepEqual(f.shot,[site,event.tick,hit.id,hit.d],label+' same actual shot');
  assert.equal(f.ttl,.4,label+' native effect lifetime');
  assert(f.age>=ramSampleAges[i]&&f.age>lastAge&&f.age<f.ttl,label+' increasing live effect ages');
  assert(Number.isInteger(f.drawNumber)&&f.drawNumber>lastDraw,label+' distinct renderer calls');
  assert(Number.isInteger(f.atTick)&&f.atTick>=lastTick&&(frozenWebKit||f.atTick<=event.tick+8),label+' allowed actual tick window');
  assert(typeof f.image==='string'&&f.image.startsWith(prefix)&&!seen.has(f.image),label+' distinct PNG pixels');
  const png=Buffer.from(f.image.slice(prefix.length),'base64');
  assert(png.length>=33&&png.subarray(0,8).toString('hex')===signature&&png.subarray(12,16).toString()==='IHDR'
   &&png.readUInt32BE(16)===width&&png.readUInt32BE(20)===height,label+' exact canvas PNG dimensions');
  seen.add(f.image);lastAge=f.age;lastDraw=f.drawNumber;lastTick=f.atTick
 }
}
