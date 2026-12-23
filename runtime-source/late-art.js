import {brush} from './ink.js';
import {newBosses,weakPoint} from './bosses.js';

// Art registration in local image coordinates; none are game colliders.
const scale={
 crownB:[.52,.55,76],skiffB:[.49,.56,78],mantisB:[.54,.51,81],unmooredB:[.58,.45,86],
 keel:[.51,.835,88],keelMax:[.43,.825,105]
};
const muzzle={keel:[[.615,.805]],keelMax:[[.65,.86],[.91,.558]]};
const ice='#ceffff',dark='#071d31';
export const isLateBoss=k=>Object.hasOwn(newBosses,k);
export const keelArt=grade=>grade>=4?'keelMax':'keel';
export const lateKey=k=>Object.hasOwn(scale,k);

export function artBox(k,row,x,y,factor=1){
 const [ax,ay,width]=scale[k],w=width*factor,h=row.frame[3]*w/row.frame[2];
 return {x:x-ax*w,y:y-ay*h,w,h,anchorX:x,anchorY:y}
}
function paper(ctx,row,box){
 ctx.drawImage(row.image,...row.frame,box.x,box.y,box.w,box.h)
}
export function keelMuzzle(foot,grade,j,row){
 const k=keelArt(grade),[x,y]=muzzle[k][j]||muzzle[k][0];
 const r=row&&artBox(k,row,foot.x,foot.y,foot.u);
 return r?{x:r.x+x*r.w,y:r.y+y*r.h}:
  {x:foot.x+(j?6:grade>=4?-6:0),y:foot.y-5}
}
export function paintedKeel(ctx,t,foot,row){
 if(!row)return false;
 const k=keelArt(t.grade),r=artBox(k,row,foot.x,foot.y,foot.u),{oval,at,line,path}=brush(ctx);
 oval(foot.x,foot.y+2,r.w*(k==='keel'?.46:.365),r.w*.18,'#06192d73');
 paper(ctx,row,r);
 // The dry brace/rail belongs to the silhouette. Charge never makes a
 // second copy of a hinge or wedge on top of the flattened sprite.
 if(t.grade)at(foot.x,foot.y,foot.u,()=>{
   if(t.grade===1)line('M-24 -13L-13 -25M13 -18L21 -13','#fbce8e',2);
   else if(!(t.grade%2)){
    path('M9 -13l21 -6 -4 5 -17 4Z','#bad8bc','#253937',1.75);
    line('M10 -15l18 -5','#e9efcc',1.55)
   }else{
    path('M9 -13l7 -10 10 0 5 7 -7 5Z','#9a7150','#2a2330',1.65);
    line('M13 -17l3 -5 8 0','#ffce89',1.65)
   }
 });
 return true
}
export function signals(g,e){
 if(!isLateBoss(e.kind))return null;
 const tick=g.s.tick;
 if(e.kind!=='unmooredB')return {tick};
 const age=Math.max(0,e.age-1),slot=Math.floor(age/72)%3;
 return {tick,slot,next:72-age%72<=21?(slot+1)%3:-1,
   nodes:[0,1,2].map(i=>weakPoint(g,e,i))};
}
// Move the actual painted right arm, not an extra copy over its old pose.
function paintedSlap(ctx,row,r,u){
 const wing=[[.60,.71],[.74,.64],[.89,.70],[1,.77],[1,1],[.58,1],[.56,.87]];
 const path=(start,expand=0)=>{
   for(const [i,[x,y]]of wing.entries())start[i===0?'moveTo':'lineTo'](r.x+Math.min(1,x+expand)*r.w,r.y+(y>0&&y<1?y-expand:y)*r.h);
   start.closePath();return start
 };
 const body=new Path2D(),limb=path(new Path2D(),.014);
 body.rect(r.x,r.y,r.w,r.h);path(body);
 ctx.save();ctx.clip(body,'evenodd');paper(ctx,row,r);ctx.restore();
 const x=r.x+r.w*.646,y=r.y+r.h*.727;
 // One downstroke followed by a shallower recoil on the same painted axle.
 const swing=Math.sin(Math.PI*u*2)*(u<.5?.23:.07);
 ctx.save();ctx.translate(x,y);ctx.rotate(swing);ctx.translate(-x,-y);
 ctx.clip(limb);paper(ctx,row,r);ctx.restore()
}
export function paintedBoss(ctx,e,p,time,motion,contrast,row,signal){
 const {oval,line,at,poly}=brush(ctx),x=p.x,y=p.y,k=e.kind,r=artBox(k,row,x,y);
 const drift=motion?Math.sin(time*(e.unmooredMotion?.from<=signal?.tick?3.1:2.5)+e.id*.95)*1.25:0;
 ctx.save();
 if(e.d<23)ctx.globalAlpha*=.28+.72*e.d/23;
 oval(x,y+9,r.w*.45,r.w*.22,'#06182ca3');
 if(contrast)oval(x,y,r.w*.405,r.h*.42,'#0f1d328b','#fff5ce',1.3);
 if(motion&&!e.stun)at(x,y,1,()=>{
  // Draw a wake behind the route-facing body, not around its collider.
  for(const side of [-1,1]){
   const d=new Path2D();
   d.moveTo(-r.w*.28,side*r.w*.15);
   d.quadraticCurveTo(-r.w*.52,side*(r.w*.17+drift),-r.w*.72,side*(r.w*.095+drift));
   line(d,e.unmooredMotion?.from<=signal?.tick?'#a9dff9ae':'#b1eeed7a',1.5)
  }
 },p.angle);
 // The paintings are upright 3/4 views: keep the anatomy upright through
 // hard bends instead of snapping to a mirror or turning it upside down.
 ctx.save();ctx.translate(x,y+drift);
 ctx.rotate(.115*Math.sin(p.angle));
 const local={...r,x:r.x-x,y:r.y-y};
 if(k==='skiffB'&&motion&&signal.slap!==undefined)paintedSlap(ctx,row,local,signal.slap);
 else paper(ctx,row,local);
 if(e.skiffPlan){
   const eyeX=local.x+local.w*.58,eyeY=local.y+local.h*.585;
   oval(eyeX,eyeY,7.5,6.3,'#ffa63122','#3d2832',2.25);
   oval(eyeX,eyeY,7.5,6.3,null,'#ffe28b',1.7);
   oval(eyeX,eyeY,2.8,2.25,'#fff7bc')
 }
 if(k==='mantisB'&&signal.pulse!==undefined)for(const [ax,ay]of [[.24,.29],[.83,.49]]){
   const u=signal.pulse,radius=4.5+u*6,fx=local.x+ax*local.w,fy=local.y+ay*local.h;
   oval(fx,fy,radius,radius*.8,null,'#ffdaef',1.5)
 }
 ctx.restore();ctx.restore()
}
export function drawWeakNodes(ctx,e,p,signal,contrast){
 if(!signal?.nodes)return;
 const {oval,poly,at,line}=brush(ctx),m=e.unmooredMotion;
 if(m){
   const head=signal.nodes[0].p,lunge=signal.tick>=m.from;
   at(p.x,p.y,1,()=>{
     for(const shift of [0,8]){
       const d='M'+(22+shift)+' -7Q'+(26+shift)+' -4 '+(29+shift)+' 0Q'+(27+shift)+' 4 '+(22+shift)+' 7';
       line(d,dark,3.3);line(d,lunge?'#d9f8ff':'#ffc8e7',1.7)
     }
   },head.heading)
 }
 for(const [i,{x,y}] of signal.nodes.entries()){
  if(i===signal.slot){
    oval(x,y,5.7,5.7,'#103644',dark,3.1);
    oval(x,y,5.7,5.7,'#397789','#bdffff',1.75);
    oval(x,y,2.3,2.3,'#f3ffff')
  }else if(i===signal.next)poly([x,y-4.5,x+4.5,y,x,y+4.5,x-4.5,y],'#152337','#e6caff',1.6);
  else oval(x,y,3.15,3.15,'#15283c',contrast?'#9fd8e9':'#82a2bc',1.05)
 }
}
export const lateEffects={crownCrack:.52,skiffSlap:.42,mantisPulse:.48,crest:.24};
export function lateEffect(ctx,e,level,motion,contrast){
 if(!Object.hasOwn(lateEffects,e.kind))return false;
 const u=motion?e.age/e.ttl:.42,{oval,line,at,poly}=brush(ctx);
 const light=contrast?'#fffae8':({mantisPulse:'#ffd1ec',crownCrack:'#ffdf9a',skiffSlap:'#ffd17a',crest:ice}[e.kind]);
 let x=e.x,y=e.y;
 if(e.kind==='skiffSlap'){
  const entry=level.routes[e.gate]?.samples[43];if(!entry)return true;
  x=entry.x;y=entry.y
 }
 ctx.save();ctx.globalAlpha*=Math.min(1,(1-e.age/e.ttl)*1.75);
 if(e.kind==='crownCrack')at(x,y,1,()=>{
  line('M-24 2l13 -7 5 7 10 -12 7 4 11 -3',dark,4.3);
  line('M-24 2l13 -7 5 7 10 -12 7 4 11 -3',light,2.5)
 });
 else if(e.kind==='mantisPulse'){
  const a=e.recipients.length?16+(e.radius-16)*u:17+8*u;
  oval(x,y,a,a,null,'#322440',3.1);oval(x,y,a,a,null,light,1.6)
 }else if(e.kind==='crest'){
  at(x,y,1,()=>{
    // The housing powers an outlet, but doesn't launch a projectile.
    // A symmetric charge glint leaves travel direction to the live crest.
    const r=2+2*u;
    oval(0,0,r,r*.78,null,dark,2.4);oval(0,0,r,r*.78,null,light,1.2);
    oval(0,0,1.35,1.35,light)
  })
 }else{
  const r=7+4*u;
  poly([x-r,y,x,y-r,x+r,y,x,y+r],null,dark,2.7);
  poly([x-r,y,x,y-r,x+r,y,x,y+r],null,light,1.55);
  oval(e.x+16,e.y+14,6+u*5,4+u*3,null,ice,1.35)
 }
 ctx.restore();return true
}
