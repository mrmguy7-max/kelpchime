import test from 'node:test';
import assert from 'node:assert/strict';
import {wheelProjection} from '../docs/mechanisms.js';
const sy=.58,cy=Math.sqrt(1-sy*sy),tau=2*Math.PI;
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} ≉ ${b}`);
test('each rendered bearing preserves vertical diameter and one horizontal world axle',()=>{
  for(let i=0;i<72;i++){
    const a=tau*i/72,g=wheelProjection(a);
    near(g.ux,0);near(g.uy,cy);near(g.axisHeight,0);
    near(Math.hypot(g.ax,g.ay/sy),1);near(Math.hypot(g.fx,g.fy/sy),1);
    near(g.ax*g.fx+g.ay*g.fy/(sy*sy),0);
    near(g.depth,cy*Math.cos(a));near(g.x,-10*g.fx);near(g.y,-62*cy-10*g.fy);
  }
  for(const a of [Math.PI/2,Math.PI*1.5]){
    const g=wheelProjection(a);near(g.fx,0);
    assert(Math.abs(g.ax)>0.999);
    near(g.uy,cy);
  }
});
test('both yaw traversals wrap continuously, including the roll of an off-axis spoke',()=>{
  const point=(heading,roll)=>{
    const g=wheelProjection(heading),rad=38.4;
    return [g.x+rad*(g.fx*Math.cos(roll)+g.ux*Math.sin(roll)),
      g.y+rad*(g.fy*Math.cos(roll)+g.uy*Math.sin(roll))];
  };
  for(const d of [-1,1]){
    let back=point(0,0);
    for(let i=1;i<=721;i++){
      const now=point(d*i*tau/720,i*.037);
      assert(Math.hypot(now[0]-back[0],now[1]-back[1])<2);
      back=now;
    }
    point(Math.PI-.001,.22).forEach((x,i)=>near(x,point(-Math.PI-.001,.22)[i]));
    point(tau+.001,.44).forEach((x,i)=>near(x,point(.001,.44)[i]));
  }
});
