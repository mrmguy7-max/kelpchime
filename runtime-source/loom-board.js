import {brush} from './ink.js';
import {gear} from './catalog.js';
import {reach} from './tactics.js';
import {currentLoomQuote} from './loom-experiment.js';
const ink='#071d31';
export const loomRenderQuote=(g,pad,t,editor)=>{
 if(editor){
   const view=editor.state(),q=view.quote;
   return {points:view.points,anchors:q?.anchors||(q?.first?[q.first]:[]),draft:true,grade:view.grade,spots:view.spots}
 }
 return t?.loomV1?currentLoomQuote(g,pad,t):null
};
export function drawCustomLoom(ctx,g,pad,view){
 if(!view)return;
 const base=g.level.pads[pad],{oval,poly,at,line,path}=brush(ctx);
 ctx.save();
 if(view.draft){
    const r=reach(g.level,gear.loom.levels[view.grade]),a=g.loomExperiment;
    ctx.save();ctx.beginPath();ctx.arc(base.x,base.y,r,0,Math.PI*2);ctx.clip();
    for(const [rings,tint,stroke] of [[a.bank,'#a8f6b317','#9be9a96b'],[a.moorings,'#f8da7218','#ffcf7a86']])
      for(const ring of rings)poly(ring.flatMap(q=>[q.x,q.y]),tint,stroke,1.1);
    for(const ring of a.obstacles??[])poly(ring.flatMap(q=>[q.x,q.y]),'#f57d681f','#f9957c46',12);
    ctx.restore();
    // Every offered dot has passed the selected anchor geometry/pair quote.
    for(const point of view.spots??[]){
      oval(point.x,point.y,6,6,'#08352beb','#baffd8',1.5);
      oval(point.x,point.y,2,2,'#e9ffdf');
    }
 }
 view.points.forEach((point,i)=>{
  const a=view.anchors[i],bright=a?(i?'#ffe1a0':'#f2f9ff'):'#faa782';
  ctx.setLineDash(i||!a?[4,2]:[]);
  const rope=[base.x,base.y,point.x,point.y];
  poly(rope,null,ink,4,false);poly(rope,null,bright,1.65,false);
  ctx.setLineDash([]);
  at(point.x,point.y,1,()=>{
   if(a?.surface==='mooring'){
    oval(0,3,8.7,3.4,ink,bright,1.15);
    path('M-5 2Q0 -10 5 2L4 4H-4Z','#e8af64',ink,1.22);
    line('M0 -5V-10Q1 -14 5 -12',bright,1.24);
   }else{
    oval(0,0,6.8,5.2,ink,bright,1.34);
    line('M0 3V-6M-3 -6H3',bright,1.17);
   }
   if(view.draft){
    ctx.font='bold 9px sans-serif';ctx.fillStyle=bright;
    ctx.strokeStyle=ink;ctx.lineWidth=2.2;
    ctx.strokeText(String(i+1),9,-6);ctx.fillText(String(i+1),9,-6)
   }
  });
  if(view.draft)for(const c of a?.contacts??[]){
    oval(c.x,c.y,3.4,3.4,bright,ink,1.3)
  }
 });
 ctx.restore()
}



