import test from 'node:test';
import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {Game} from '../docs/game.js';
import {SwimLayer,sampleChannel} from '../docs/swim.js';
import {WaveClock} from '../docs/clock.js';
import {delta,Head,footprint,direction,project,swivel,pivot,contactOnly} from '../docs/rig.js';
import {beasts,gear,types,HZ} from '../docs/catalog.js';
import {enqueue,limits} from '../docs/wake.js';
import {checkpoint,clone,sail} from './scenario.mjs';
import {at,distance} from '../docs/routes.js';

test('continuous projection from every legal pad, all swivel types, all ranks and a fixed base',()=>{
 let cases=0;
 for(const l of levels)for(let i=0;i<l.pads.length;i++){
  const foot=Object.freeze(footprint(l,i));assert.equal(foot.x,l.pads[i].x);assert.equal(foot.y,l.pads[i].y);
  for(const k of l.open.filter(k=>swivel[k])){
   const anchor=pivot(foot,k);
   for(let rank=0;rank<6;rank++){
    let last;
    for(let deg=0;deg<=360;deg+=2){
     const a=deg*Math.PI/180,q={x:anchor.x+117*Math.cos(a),y:anchor.y+117*Math.sin(a)};
     const pose=project(foot,k,direction(foot,k,q),rank);
     assert.ok(distance(pose.p,anchor)<1e-7);
     assert.strictEqual(pose.foot,foot);
     assert.ok(Math.abs(distance(anchor,q)-distance(anchor,pose.tip)-distance(pose.tip,q))<1e-6);
     assert.equal(pose.back,Math.sin(pose.yaw)<0);
     if(last)assert.ok(distance(last,pose.tip)<3.7,'socket jumped around '+k+' '+deg);
     last=pose.tip;cases++
    }
   }
  }
 }
 assert.ok(cases>350000);
 console.log(cases,'poses including every tier and both hemispheres')
});
test('Tide Ram accepts the full compass, including swapped Urchin, diagonals, wrap and restoration',()=>{
 let tested=0;
 for(const l of levels.filter(l=>l.open.includes('ram'))){
  for(let i=0;i<l.pads.length;i++){
   const g=new Game(l.id);if(!g.build(i,'ram'))continue;
   const p=l.pads[i];
   for(const deg of [0,1,359,0,135,315,45,225,90,270,360,180]){
    g.turn(i,{degrees:deg});
    const v=g.bearing(i),a=Math.atan2(v.end.y-p.y,v.end.x-p.x);
    assert.ok(Math.abs(delta(a-(deg-90)*Math.PI/180))<1e-7);
    assert.deepEqual(Game.restore(g.s).bearing(i),v);tested++
   }
   for(const d of [NaN,Infinity,-1,361,'12',null])assert.equal(g.turn(i,{degrees:d}),false)
  }
 }
 const g=new Game(8);
 assert.ok(g.build(2,'urchin'));assert.ok(g.sell(2));assert.ok(g.build(2,'ram'));
 assert.ok(g.turn(2,{degrees:236.4}));assert.equal(g.s.towers[2].azimuth,236.4);
 assert.ok(tested>500)
});
test('a wrap takes the short arc, rapid opposite shots are independent after target death or sale',()=>{
 const foot=footprint(levels[8],2);
 for(const type of Object.keys(swivel))for(const still of [true,false]){
  const head=new Head(foot,type,Math.PI-.001),pt=pivot(foot,type);
  const targets=[{x:pt.x-90,y:pt.y-.1},{x:pt.x+71,y:pt.y+.7}];
  const originals=clone(targets),out=[];
  const launch=e=>{
   assert.ok(Math.abs(delta(e.pose.yaw-head.yaw))<1e-6);
   assert.deepEqual(e.from,e.pose.tip);out.push(e)
  };
  for(const t of targets)head.aim({kind:'shot',grade:4,index:2,type,targets:[t]},launch,still);
  targets[0].x=999;targets[1].y=999;
  head.advance(.001,launch,still);
  if(!still){assert.equal(out.length,1);assert.ok(Math.abs(delta(head.yaw+Math.PI))<.004)}
  for(let i=0;i<12;i++)head.advance(1/90,launch,still);
  assert.equal(out.length,2);assert.deepEqual(out.map(e=>e.targets[0]),originals);
  const fired=clone(out);
  head.steer({x:0,y:0});head.advance(.3,launch,still);
  assert.deepEqual(out,fired)
 }
});
test('Ram wheel accelerates on discharge, coasts, and holds the actual launch socket while the next order arrives',()=>{
 const foot=footprint(levels[8],0),head=new Head(foot,'ram',0),out=[];
 const emit=e=>out.push(e),targets=[{x:140,y:246}];
 for(let i=0;i<90;i++)head.advance(1/60,emit);
 const idle=head.wheelSpeed;
 head.aim({type:'ram',grade:0,kind:'shot',charge:true,targets},emit);
 for(let i=0;i<18;i++)head.advance(1/60,emit);
 assert.ok(head.charge>0);
 head.aim({type:'ram',grade:0,kind:'surge',targets,changes:[{id:1}]},emit);
 const pose=out.at(-1).pose;head.steer({x:10,y:1});head.advance(.05,emit);
 assert.ok(head.wheelSpeed>5*idle);assert.equal(head.yaw,pose.yaw);
 for(let i=0;i<75;i++)head.advance(1/60,emit);
 assert.ok(head.wheelSpeed<idle+1);assert.ok(Math.abs(delta(head.yaw-pose.yaw))>1);
 const stopped=head.wheel;head.advance(.2,emit,true);assert.equal(head.wheel,stopped)
});
test('fractional distances follow sampled bends, travel through tight shoals stays normal to the heading',()=>{
 let bends=0,oldHolds=0,newHolds=0;
 for(const l of levels)for(const r of l.routes){
  const layer=new SwimLayer((_,d)=>sampleChannel(r,d),{maxOffset:5.1,look:13,rate:6});
  let prev,legacy,heading;
  for(let d=0;d<r.length-6;d+=1.5){
   layer.sync([1,2,3].map((id,j)=>({id,distance:d+j*2.1,lane:0})),1/HZ);
   for(let u of [0,.5]){
    const s=layer.sample(1,u),center=sampleChannel(r,s.d),old=at(r,d);
    assert.ok(distance({x:s.baseX,y:s.baseY},center)<1e-7);
    assert.ok(Math.abs(s.offset)<=5.1001);assert.ok(Math.abs((s.x-center.x)*Math.cos(s.angle)+(s.y-center.y)*Math.sin(s.angle))<1e-7);
    if(prev){
     oldHolds+=Number(distance(old,legacy)<.0001);
     newHolds+=Number(distance(center,prev)<.0001);
     const turn=Math.abs(delta(s.angle-heading));assert.ok(turn<=.10001);
     if(turn>.01)bends++
    }
    heading=s.angle;prev=center;legacy=old
   }
  }
 }
 assert.ok(oldHolds>12000);assert.ok(newHolds<100);assert.ok(bends>1200);
 console.log('Repeated positions at 60 samples/s, nearest-tick vs interpolated',oldHolds,newHolds)
});
test('same-tick shove, enemy removal, id reuse, new lane and rewind discard old arcs',()=>{
 const l=levels[8],a=new SwimLayer((lane,d)=>sampleChannel(l.routes[lane],d));
 const sync=(d,lane=0,clear=false)=>a.sync([{id:1,lane,distance:d}],1/30,clear);
 sync(211);sync(215);sync(169);assert.equal(a.sample(1,.01).d,169);
 sync(172);assert.equal(a.sample(1,.5).d,170.5);
 sync(170,1);assert.equal(a.sample(1,0).d,170);
 sync(171,1,true);assert.equal(a.sample(1,0).d,171);
 a.sync([],1/30);assert.equal(a.sample(1,.5),null);
 sync(173);assert.equal(a.sample(1,.5).d,173)
});
test('render cadence, still and fast modes preserve every combat event and settlement',()=>{
 const {state}=checkpoint(8,17);
 let ref=[];
 const baseline=Game.restore(state,e=>ref.push(clone(e)));sail(baseline);
 for(const [hz,speed,draw] of [[60,1,true],[120,1,false],[30,3,true],[17,3,true],[60,2,false]]){
  const clock=new WaveClock(),history=[],g=Game.restore(state,e=>history.push(clone(e)));
  const layer=new SwimLayer((lane,d)=>sampleChannel(g.level.routes[lane],d));
  let frame=0;g.start();
  while(g.s.mode==='sail'){
   clock.frame(frame++*1000/hz,true,speed,()=>{
    g.step();layer.sync(g.s.enemies.map(e=>({lane:e.lane,id:e.id,distance:e.d,radius:beasts[e.kind].size})),1/HZ);
    return g.s.mode==='sail'
   });
   if(draw)for(const e of g.s.enemies)layer.sample(e.id,clock.fraction);
   if(frame===71){const prev=clone(g.s);clock.frame(1e7,false,speed,()=>g.step());assert.deepEqual(g.s,prev)}
   assert.ok(frame<14000);
  }
  assert.deepEqual(history,ref);assert.deepEqual(g.s,baseline.s)
 }
 assert.ok(ref.length>80)
});
test('bounded volleys retain Mortar markers and only mark actual shove events',()=>{
 const list=[];
 for(let i=0;i<100;i++){
  for(let kind of ['impact','shot','pop','surge'])enqueue(list,{kind,type:kind==='shot'&&i%5===0?'bomb':'dart',changes:[{id:i}]})
 }
 for(const [k,n]of Object.entries(limits))assert.equal(list.filter(e=>e.group===k).length,n);
 assert.ok(list.filter(e=>e.type==='bomb').length>=12);
 const snapshot=clone(list);enqueue(list,{kind:'surge',changes:[]});assert.deepEqual(list,snapshot)
});
test('very close contacts never draw an inverted bolt, overload never releases at an unfired pose',()=>{
 let close=0,total=0;
 for(const l of levels)for(const [i,pad]of l.pads.entries())for(const type of ['dart','lens','ember','buoy']){
  if(!l.open.includes(type))continue;
  const foot=footprint(l,i);
  for(const route of l.routes)for(let d=0;d<route.length;d+=3){
   const pt=route.samples[d];if(Math.hypot(pt.x-pad.x,pt.y-pad.y)>100)continue;
   const pose=project(foot,type,direction(foot,type,pt),5);
   const along=(pt.x-pose.tip.x)*Math.cos(pose.yaw)+(pt.y-pose.tip.y)*Math.sin(pose.yaw);
   total++;if(contactOnly(pose,pt))close++;else assert.ok(along>2.99999)
  }
 }
 assert.ok(close>10&&total>10000&&close<total/10);
 const head=new Head(footprint(levels[8],2),'dart',0),results=[];
 const emit=e=>{
   assert.ok(Math.abs(delta(e.pose.yaw-head.yaw))<.00001);assert.deepEqual(e.from,e.pose.tip);results.push(e.tag)
 };
 for(let j=0;j<18;j++)head.aim({kind:'shot',type:'dart',tag:j,grade:0,targets:[{x:j%2?33:384,y:210}]},emit);
 assert.equal(results.length,0);assert.equal(head.queue.length,5);
 for(let n=0;n<70;n++)head.advance(1/60,emit);
 assert.deepEqual(results,[13,14,15,16,17])
});
