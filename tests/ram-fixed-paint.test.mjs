import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixedRamPulse,gesture} from '../docs/wake.js';
import {assertNativeRamFrames,contactRun,projectRelease,ramCases,site} from './ram-fixed-paint-fixture.mjs';

const near=(a,b,e=1e-8)=>assert(Math.abs(a-b)<e,a+' != '+b);
function onAxis(from,tip,yaw){
 const x=tip.x-from.x,y=tip.y-from.y;
 near(x*Math.sin(yaw)-y*Math.cos(yaw),0);
 assert(x*Math.cos(yaw)+y*Math.sin(yaw)>0);
 return Math.hypot(x,y)
}
test('all physical aim bearings stay forward regardless of where actual contacts sit',()=>{
 const from={x:97,y:209};
 for(let angle=0;angle<360;angle++){
  const yaw=angle*Math.PI/180,pose={foot:{ramKit:true},yaw},e={from,pose};
  const ux=Math.cos(yaw),uy=Math.sin(yaw);
  for(const [along,across] of [[-5,39],[0,-30],[25,47],[42,-11],[165,62]]){
   const contact={x:from.x+along*ux-across*uy,y:from.y+along*uy+across*ux};
   near(onAxis(from,fixedRamPulse(e,contact),yaw),Math.max(22,Math.min(42,along)));
   assert.equal(fixedRamPulse({...e,meet:contact},contact),null);
   assert.equal(fixedRamPulse({...e,victim:0},contact),null);
  }
 }
 assert.equal(fixedRamPulse({from},{x:224,y:306}),null)
});
class Path {
 constructor(raw=null){this.raw=raw;this.points=[]}
 moveTo(x,y){this.points.push([x,y])}
 lineTo(x,y){this.points.push([x,y])}
 ellipse(...args){this.ellipseArgs=args}
 closePath(){}
}
function observed(){
 const strokes=[],gradient={addColorStop(){}};
 return {strokes,globalAlpha:1,
  createLinearGradient:()=>gradient,
  save(){},restore(){},translate(){},rotate(){},scale(){},fill(){},
  beginPath(){this.raw=new Path()},
  ellipse(...args){this.raw.ellipse=args},
  moveTo(...args){this.raw.moveTo(...args)},
  lineTo(...args){this.raw.lineTo(...args)},
  stroke(path=this.raw){strokes.push({path,color:this.strokeStyle,width:this.lineWidth})}
 }
}

for(const spec of ramCases)test(spec.name+' genuine Stormwall W30 release, including colored render commands',()=>{
 const {event,g}=contactRun(spec),before=structuredClone(event);
 const e={...projectRelease(g,event),age:.07,ttl:.66};
 for(const motion of [false,true])for(const contrast of [false,true]){
  const p=observed(),previous=globalThis.Path2D;globalThis.Path2D=Path;
  try{gesture(p,e,g.level,motion,contrast)}finally{globalThis.Path2D=previous}
  const color=contrast?'#fff':'#e8ffff';
  const glints=p.strokes.filter(v=>v.color===color&&v.width===1.35).map(v=>v.path.ellipse);
  const core=p.strokes.find(v=>v.color===(e.grade%2?'#ffffff':'#f1ffff')&&v.path.points.length===11);
  assert(core,'painted muzzle centerline recorded');
  assert.equal(p.strokes.filter(v=>v.color==='#f1ffff'&&v.width===1.3).length,Math.min(5,spec.hits),'actual impacts retain old route wakes');
  if(spec.angle===null){
   assert.equal(fixedRamPulse(e,e.changes[0].at),null);
   assert.equal(glints.length,0);
   assert.equal(p.strokes.filter(v=>v.color==='#bbfbff89').length,Math.min(5,spec.hits)-1);
   continue
  }
  near(core.path.points[0][0],e.from.x);near(core.path.points[0][1],e.from.y);
  const {x,y}=fixedRamPulse(e,e.changes.toSorted((a,b)=>Math.hypot(e.from.x-a.at.x,e.from.y-a.at.y)-Math.hypot(e.from.x-b.at.x,e.from.y-b.at.y))[0].at);
  near(core.path.points.at(-1)[0],x);near(core.path.points.at(-1)[1],y);
  assert(onAxis(e.from,{x,y},e.pose.yaw)>=21.9999999);
  assert.equal(p.strokes.filter(v=>v.color==='#bbfbff89').length,0,'no fake sideways branches');
  const impacted=e.changes.toSorted((a,b)=>Math.hypot(e.from.x-a.at.x,e.from.y-a.at.y)-Math.hypot(e.from.x-b.at.x,e.from.y-b.at.y)).slice(0,5);
  assert.deepEqual(glints.map(v=>v.slice(0,2)),impacted.map(m=>[m.at.x,m.at.y]));
 }
 assert.deepEqual(event,before,'paint does not rewrite gameplay events');
 for(const hit of event.changes)assert(hit.after<hit.d)
});
test('high-contrast explanation does not promise never-filtered health bars',()=>{
 const text=readFileSync(new URL('../docs/panels.js',import.meta.url),'utf8');
 assert.match(text,/Outlined swimmers and prioritized health bars/);
 assert.doesNotMatch(text,/persistent health bars/)
});

test('Ram native proof bounds effect lifetime without waiving absent, repeated or cropped samples',()=>{
 const makePng=(value,width=390,height=844)=>{
  const png=Buffer.alloc(33);
  Buffer.from('89504e470d0a1a0a','hex').copy(png);
  png.writeUInt32BE(13,8);png.write('IHDR',12);
  png.writeUInt32BE(width,16);png.writeUInt32BE(height,20);png[24]=value;
  return 'data:image/png;base64,'+png.toString('base64')
 };
 const event={tick:214,changes:[{id:1704,d:249.6}]};
 const native=(frozen=false)=>({
  event,frameWindow:frozen?'effect-lifetime':'eight-ticks',captureSize:[390,844],
  frames:[.021,.163,frozen ? .305 : .218].map((age,i)=>({age,ttl:.4,drawNumber:51+i,atTick:[214,218,frozen ? 223 : 220][i],
   shot:[site,214,1704,249.6],image:makePng(i+1)}))
 });
 assert.doesNotThrow(()=>assertNativeRamFrames(native(),false,'candidate'));
 assert.doesNotThrow(()=>assertNativeRamFrames(native(true),true,'pinned older WebKit'));
 const late=native();late.frames[2].atTick=223;
 assert.throws(()=>assertNativeRamFrames(late,false,'candidate late'),/allowed actual tick window/);
 const corruptions=[
  [q=>q.frames.pop(),/three genuine frames/],
  [q=>q.frames[2].shot[2]++,/same actual shot/],
  [q=>q.frames[2].age=.4,/increasing live effect ages/],
  [q=>q.frames[2].age=q.frames[1].age,/increasing live effect ages/],
  [q=>q.frames[2].drawNumber=q.frames[1].drawNumber,/distinct renderer calls/],
  [q=>q.frames[2].image=q.frames[1].image,/distinct PNG pixels/],
  [q=>q.frames[2].image=makePng(3,389),/exact canvas PNG dimensions/]
 ];
 for(const [mutate,reason] of corruptions){
  const q=native(true);mutate(q);
  assert.throws(()=>assertNativeRamFrames(q,true,'archived negative control'),reason)
 }
});
