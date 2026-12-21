// Build labels from the actual bearings; grouped marks retain every hit.
import {sampleChannel} from './swim.js';
import {WIDTH,HEIGHT} from './routes.js';
import {loomFollowDistance} from './tactics.js';

const presentations=new WeakMap();
export function loomContacts(level,target,strands) {
  if(!target)return [];
  let cache=presentations.get(target);
  if(!cache){cache=new Map();presentations.set(target,cache)}
  if(cache.has(strands))return cache.get(strands);
  const display=[],follows=[];
  const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  target.crossings.forEach((p,index)=>{
    const route=level.routes[p.lane];
    const cut={index,kind:'cut',lane:p.lane,d:p.d,...sampleChannel(route,p.d)};
    // Two routes can share one physical cut.
    let group=display.find(q=>apart(q,cut)<3);
    if(!group){group={...cut,members:[]};display.push(group)}
    group.members.push(cut);
    const d=strands===2?loomFollowDistance(route,p.d):null;
    if(d!==null)follows.push({index,kind:'follow',lane:p.lane,d,...sampleChannel(route,d)});
  });
  for(const mark of follows){
    const merge=display.find(x=>apart(x,mark)<3||x.kind==='cut'&&apart(x,mark)<13&&
      x.members.some(k=>k.kind==='cut'&&k.lane===mark.lane&&Math.abs(k.d-mark.d)<13));
    if(merge)merge.members.push(mark);
    else display.push({...mark,members:[mark]});
  }
  display.forEach((m,i)=>{
    const id=String(i+1);
    m.label=m.kind==='follow'?'+'+id:id+(m.members.some(x=>x.kind==='follow')?'*':'');
    m.r=8+(m.label.length-1)*1.4;
    const fits=(x,y)=>x>=m.r+2&&x<=WIDTH-2-m.r&&y>=m.r+2&&y<=(level.height||HEIGHT)-2-m.r&&
      level.pads.every(p=>Math.abs(x-p.x)>=19+m.r||y<=p.y-62-m.r||y>=p.y+13+m.r)&&
      display.slice(0,i).every(p=>apart({x,y},{x:p.bx,y:p.by})>=p.r+m.r+3);
    m.bx=m.x;m.by=m.y;
    if(fits(m.x,m.y))return;
    // Stay near the strike, but leave room for the pad and earlier badges.
    for(let d=20;d<=64;d+=11)for(let j=0;j<8;j++){
      const a=j*Math.PI/4,x=m.x+d*Math.cos(a),y=m.y+d*Math.sin(a);
      if(fits(x,y)){m.bx=x;m.by=y;return}
    }
  });
  cache.set(strands,display);
  return display;
}
export function loomUpgrade(g,i,t,grade) {
  const here=g.options(i,t);
  const after=g.options(i,{...t,grade});
  return {before:here.length,after:after.length,added:after.filter(q=>!here.some(p=>p.key===q.key)).length};
}
