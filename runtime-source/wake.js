import {portFor} from './ports.js';
import {brush,tau,sparkle,raster} from './ink.js';
import {artwork,filtered,latePicture} from './artwork.js';
import {beasts} from './catalog.js';
import {isLateBoss,paintedBoss,lateEffects,lateEffect} from './late-art.js';
import {sampleChannel} from './swim.js';
import {contactOnly} from './rig.js';

const swimKinds={b:[2.63,0],f:[3.45,.22],s:[3,.08],r:[3,.26]};
const size={c:2.5,j:2.5,o:2.44,m:2.78,h:2.65,w:2.89};
const mint='#b9f8e6',ice='#e8ffff',cream='#ffebaf',dk='#051a2a';
// Cache a pale alpha silhouette per filtered atlas frame. The source itself
// owns the weak key, including each mip; the entire cache follows atlas lifetime.
const rims=new WeakMap();
function rim(src){
 let c=rims.get(src);if(c)return c;
 const [x,y,w,h]=src.frame,pad=Math.max(1,Math.ceil(w/64));
 c=raster();c.width=Math.ceil(w)+pad*2;c.height=Math.ceil(h)+pad*2;
 const g=c.getContext('2d');
 for(let j=0;j<8;j++)g.drawImage(src.image,x,y,w,h,pad+Math.cos(j*tau/8)*pad,pad+Math.sin(j*tau/8)*pad,w,h);
 g.globalCompositeOperation='source-in';g.fillStyle='#ffedb8b8';g.fillRect(0,0,c.width,c.height);
 c.pad=pad/w;rims.set(src,c);return c
}
export function body(ctx,e,p,time,motion,side,contrast,scale=2,study=false,signal=null){
 if(isLateBoss(e.kind)){
  const row=latePicture(e.kind);
  if(row)return paintedBoss(ctx,e,p,time,motion,contrast,row,signal);
  return bossStudy(ctx,e,p,signal?.nodes?.[0]?.p.heading,contrast)
 }
 const art=artwork()?.[e.kind];
 if(!art)return;
 const b=beasts[e.kind],fish=swimKinds[e.kind];
 const w=(fish?.[0]||size[e.kind])*b.size,h=w*168/184;
 const {at,oval,grad,path,line,poly}=brush(ctx);
 const beat=motion&&!e.stun?Math.sin(time*(e.kind==='f'?11:7.7)+e.id*1.733):0;
 const a=fish?p.angle-side*fish[1]+.037*beat:e.kind==='m'?.12*Math.sin(p.angle):.09*Math.cos(p.angle);
 const x=p.x,y=p.y,r=b.size;
 ctx.save();
 if(e.d<21)ctx.globalAlpha*=.32+.68*e.d/21;
 oval(x+1,y+.67*r,w*.34,r*.45,'#01192b7a');
 if(motion&&!e.stun&&(!study||e.dash)){
   at(x,y,1,()=>{
    for(const j of [-1,1]){
     const fin=new Path2D();fin.moveTo(0,j*r*.7);
     fin.quadraticCurveTo(-w*.36,j*r*.9,-w*(e.dash?1.05:.62),j*r*.53+beat*.9);
     line(fin,e.dash?'#ffdad7':'#cbf7ff77',e.dash?1.82:.96);
    }
   },p.angle)
 }
 if(e.chill){const wave=new Path2D();wave.ellipse(x,y+1,r+2,r*.8,0,.12*Math.PI,.88*Math.PI);line(wave,'#70f9da',1.7)}
 if(e.mantisUntil!==undefined)oval(x,y,r+2,r*.86,null,'#ffdba7',1.4);
 if(e.mark)for(let j=0;j<3;j++)at(x,y,1,()=>poly([0,-r-5,-2.5,-r,2.5,-r],'#dcff90',dk,.7),j*tau/3);
 if(e.traces?.length)oval(x,y+r*.36,r+1,r*.47,null,'#d8beff',1.5);
 if(contrast)oval(x,y,r*1.13,r*1.02,'#011c2ab5','#ffefad',1.4);
 // Preserve handedness across a whole crossing, including hairpins.
 // A hinged pectoral fin completes the stroke independently of the body.
 at(x,y,1,()=>{
   if(fish)ctx.scale(1,side);
   const src=filtered(art,w*scale/art.frame[2]),edge=rim(src);
   const layers=[[edge,[0,0,edge.width,edge.height],edge.pad*w],[src.image,src.frame,0]];
   if(fish&&study&&motion&&!e.stun){
     // The caudal joint trails the body by a quarter stroke. Only the
     // flexible tail moves here. A short overlap seals it to the torso.
     const [jx,jy]={b:[44,91],f:[54,78],s:[50,102],r:[49,86]}[e.kind];
     const frac=jx/184,dy=jy/168-.5;
     const cycle=time*(e.kind==='f'?11:7.7)+e.id*1.733;
     const flex=-side*(e.kind==='f'?.236:.192)*Math.sin(cycle-1.23);
     for(const [image,[sx,sy,sw,sh],m] of layers){
       const W=w+m*2,H=h+m*2,cut=(frac*w+m)/W;
       ctx.save();ctx.translate((frac-.5)*w,h*dy);ctx.rotate(flex);
       ctx.drawImage(image,sx,sy,(cut+.032)*sw,sh,-w*frac-m,-h*(.5+dy)-m,W*(cut+.032),H);
       ctx.restore();
       ctx.drawImage(image,sx+cut*sw,sy,(1-cut)*sw,sh,(frac-.5)*w,-h*.5-m,(1-cut)*W,H)
     }
   }else for(const [image,frame,m] of layers)ctx.drawImage(image,...frame,-w*.5-m,-h*.5-m,w+m*2,h+m*2);
   if(e.kind==='b'){
    line('M5 -9Q10 -16 14 -9','#ffce73',.95);oval(14,-9,2.2,2.2,'#fff6ba','#ae622e',.77)
   }
   if(fish&&motion&&!e.stun)at(.05*w,.073*h,w/42,()=>{
     path('M2 0Q-4 6 -11 5Q-7 1 -2 -2Z',grad(-8,2,0,0,'#ffffffbe',e.kind==='f'?'#ef8c4cce':e.kind==='b'?'#6394a5de':'#b0adedd6'),'#ffe5afc1',.48);
     line('M1 0L-6 3','#fff6d99a',.65)
   },.11+.27*beat);
 },a);
 if(e.strip)path('M'+(x-r)+' '+(y-r+3)+'v-4h6M'+(x+r)+' '+(y+r-3)+'v4h-6',null,'#fff79d',1.8);
 if(e.stun)for(let i=0;i<3;i++)sparkle(ctx,x+(i-1)*6,y-r-5-(i%2)*2.5,1.85,'#fff8af');
 if(e.burn)at(x-r*.72,y+r*.22,.95,()=>path('M0 4Q-6 2 -3 -6L-1 -2L1 -11Q8 0 0 4Z','#ff7e46','#fff0a7',1));
 if(e.kind==='r'&&e.age%90>=39&&e.age%90<55&&!e.stun&&!e.chill)at(x,y,1,()=>line('M-15 -5L-8 0L-15 5M-22 -5L-15 0L-22 5','#ffdda8',1.7),p.angle);
 ctx.restore();
}
// Dense shoals can stack a dozen health bars over the same creature. Use
// the boss and then the most advanced live swimmer in a local space. A
// stable ID breaks ties. Never move a bar away from its owner's center.
export function healthLayout(rows,level,contrast=false){
 const occupied=[];
 const order=rows.filter(([e,p])=>!p.behindReturn&&
   (beasts[e.kind].boss||e.hp<e.max&&(e.kind!=='s'||contrast))).sort(([e],[f])=>{
   const priority=Number(!!beasts[f.kind].boss)-Number(!!beasts[e.kind].boss);
   return priority||level.routes[e.lane].length-e.d-(level.routes[f.lane].length-f.d)||e.id-f.id
 });
 for(const [e,p] of order){
   const b=beasts[e.kind],r=b.size,n=b.boss?50:22;
   const y=p.y-(b.boss?1.38:1.15)*r-5;
   if(y<-1)continue;
   const x=p.x;
   if(occupied.some(z=>Math.abs(z.x-x)<(z.n+n)*.5+2&&Math.abs(z.y-y)<9))continue;
   if(!b.boss&&rows.some(([f,q])=>!q.behindReturn&&e.id!==f.id&&
     Math.abs(y-q.y)<beasts[f.kind].size*.59&&Math.abs(x-q.x)<n*.46+beasts[f.kind].size*.48))continue;
   occupied.push({x,y,n,e,p})
 }
 return occupied
}
export function bar(ctx,e,p,contrast){
 const b=beasts[e.kind];
 if(e.hp>=e.max&&!b.boss||e.kind==='s'&&!contrast)return;
 const r=b.size,n=b.boss?50:22;
 const y=p.y-(b.boss?1.38:1.15)*r-5;
 const k=Math.max(1,(n-2)*e.hp/e.max);
 const {rect}=brush(ctx);
 rect(p.x-n/2,y,n,b.boss?6:4,dk,1.5,'#fff6deac',.7);
 rect(p.x-n/2+1,y+1,k,b.boss?4:2,e.hp/e.max>.33?'#9effcb':'#ff855e',1);
 if(b.boss)for(let i=1;i<3;i++)rect(p.x-n/2+n*i/3,y,1,6,dk,0)
}
export const limits={impact:3,shot:25,other:13,surge:3};
const spans={build:.34,upgrade:.44,sell:.22,pop:.22,leak:.42,ring:.62,heal:.4,crack:.63,impact:.34,surge:.4,...lateEffects};
const life={dart:.112,bomb:19/30,kelp:.39,lens:.186,arc:.18,ember:.158,buoy:.34,chorus:.32,hook:.75,urchin:.25,shoal:.18,loom:.24,kiln:.41,well:.41};
export function enqueue(list,e){
 if(e.charge||e.kind==='surge'&&!e.changes.length)return;
 const ttl=e.kind==='shot'?(e.duration?e.duration/30:life[e.type]):spans[e.kind];
 if(!ttl)return;
 const group=limits[e.kind]?e.kind:'other';
 const these=list.filter(v=>v.group===group);
 if(these.length>=limits[group]){
   const replace=these.find(v=>group==='shot'?v.type!=='bomb':group==='other'?['pop','heal'].includes(v.kind):true);
   if(!replace&&['pop','heal'].includes(e.kind))return;
   list.splice(list.indexOf(replace||these[0]),1)
 }
 list.push({...e,age:0,group,ttl,airborne:e.type==='bomb'&&e.kind==='shot'||e.type==='hook'&&e.kind==='shot'});
}
const mix=(a,b,u)=>a+(b-a)*u;
const point=(p,q,u)=>({x:mix(p.x,q.x,u),y:mix(p.y,q.y,u)});
const clamp=u=>Math.max(0,Math.min(1,u));
// Rank increases the silhouette modestly; fork A and B retain different
// shapes, never imply extra contacts. No new timers, particles or assets.
const weight=grade=>1+Math.min(3,grade>=4?3:grade>=2?2:grade||0)*.16;
const polar=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
function crestMark(c,p,r,ink,u,contrast,shape=0){
 const a=clamp(1-u),d=contrast?'#09253a':dk;
 c.save();c.globalAlpha*=.72+.28*a;
 const z=new Path2D();
 for(let j=0;j<4;j++){
  const t=j*tau/4+(shape?.785:0),q=polar(p,t,r),k=polar(p,t,r*.52);
  z.moveTo(k.x,k.y);z.lineTo(q.x,q.y)
 }
 const {line}=brush(c);line(z,d,3.1);line(z,ink,1.25);c.restore()
}
function ray(g,p,q,color,w) {
  g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);
  g.lineWidth=w;g.strokeStyle=color;g.stroke()
}
function ring(g,q,r,color,w,dash=false,h=.71) {
  g.beginPath();g.ellipse(q.x,q.y,Math.max(.1,r),Math.max(.1,r*h),0,0,tau);
  if(dash)g.setLineDash([3,4]);
  g.lineWidth=w;g.strokeStyle=color;g.stroke();
  if(dash)g.setLineDash([]);
}
function burst(g,q,r,u,color,motion,n=5){
 const {oval}=brush(g);
 g.save();g.globalAlpha*=clamp((1-u)*1.9);
 const a=motion?.36+.64*Math.sin(u*1.58):.69;
 ring(g,q,r*a,'#1b264d9c',3.2);ring(g,q,r*a,color,1.8);
 if(motion)for(let j=0;j<n;j++){
   let t=j*2.4+q.x,v=r*(.56+u*.6)+(j%3)*2;
   oval(q.x+Math.cos(t)*v,q.y+Math.sin(t)*v*.7-9*Math.sin(u*Math.PI),1.6,1.2,color)
 }
 g.restore()
}
// The churn starts inside the lit mouth and opens into broken white
// crests. Its broad end drains last, in the direction of the actual push.
function sluice(ctx,p,contact,angle,u,motion,broad){
 const {at,oval,line}=brush(ctx);
 const dx=contact.x-p.x,dy=contact.y-p.y,L=Math.hypot(dx,dy);
 if(L<.4)return;
 const fade=motion?clamp(1.49-1.88*u):.90;
 if(!fade)return;
 const t=motion?u:.24,lead=motion?clamp((u-.18)*2.05):0;
 const bend=(Math.sin(angle)*dx-Math.cos(angle)*dy)/L*Math.min(21,L*.27);
 const drift=q=>Math.sin(q*Math.PI)*(bend*.56+Math.sin(q*7.7-t*7.3)*1.21);
 const width=q=>Math.min(L*.235,(broad?1.47:1)*((2.64+q*2.9)*(1+.18*Math.sin(15*q-t*14))+.94*Math.sin(q*24+t*17))*(.48+.52*fade));
 ctx.save();ctx.globalAlpha*=fade;
 at(p.x,p.y,1,()=>{
   const skin=(offset,wide,lo=lead,hi=1)=>{
     const ribbon=new Path2D();
     for(const sign of [1,-1])for(let j=0;j<=14;j++){
       const q=mix(lo,hi,sign===1?j/14:1-j/14);
       const y=drift(q)+(offset+wide*sign)*width(q);
       ribbon.lineTo(L*q,y)
     }
     ribbon.closePath();return ribbon
   };
   ctx.fillStyle='#0b637884';ctx.fill(skin(.2,1.23));
   const water=ctx.createLinearGradient(0,0,L,0);
   water.addColorStop(0,'#9bffffdd');water.addColorStop(.32,'#30cde6e9');
   water.addColorStop(.6,'#43ccedb5');water.addColorStop(1,'#aaf7f2ba');
   ctx.fillStyle=water;ctx.fill(skin(0,.96));
   ctx.fillStyle='#f5ffffef';ctx.fill(skin(-.62,.18,lead,.97));
   ctx.fillStyle='#dbfff4b9';
   for(let j=0;j<3;j++){
     const lo=(.34*j+1.45*t)%1,hi=Math.min(1,lo+.19);
     if(hi<=lead)continue;
     ctx.fill(skin(.38,.16,Math.max(lead,lo),hi));
     if(motion&&L>20)oval(L*hi,drift(hi)+width(hi)*(j===1?-1.5:1.33),1.78,.8,'#d7fff7df')
   }
   at(L,0,1,()=>{
     const r=(5.1+t*6.2)*(broad?1.35:1);
     for(const j of [-1,1]){
       const d=new Path2D();d.moveTo(-r*.73,j);
       d.bezierCurveTo(r*.16,j*r*.18,r*.65,j*r*1.1,r*.02,j*r*1.1);
       line(d,'#78e5f3d4',2.7);line(d,'#edfff8',1.13)
     }
   })
 },Math.atan2(dy,dx));
 ctx.restore()
}

// The sluice and nozzle have different discharge profiles. Offset only
// the wave shape. Both start at the latched outlet. Auto may carry its
// ribbon to the tracked hit; fixed aim paints a separate on-axis pulse.
function discharge(c,e,target,u,motion,wide,jet){
 const p=e.from,dx=target.x-p.x,dy=target.y-p.y,L=Math.hypot(dx,dy);
 if(L<2||contactOnly(e.pose,target))return;
 const a=e.pose.yaw;
 const reach=Math.min(17,L*.32);
 const control={x:p.x+Math.cos(a)*reach,y:p.y+Math.sin(a)*reach};
 const at=(t,offset=0)=>{
   const s=1-t,x=(control.x-p.x)*s+(target.x-control.x)*t,y=(control.y-p.y)*s+(target.y-control.y)*t;
   const z=Math.hypot(x,y)||1;
   return {x:s*s*p.x+2*t*s*control.x+t*t*target.x-y*offset/z,
     y:s*s*p.y+2*t*s*control.y+t*t*target.y+x*offset/z}
 };
 const time=motion?u:.195;
 const tail=motion?clamp((time-(jet?.119:.19))*(jet?2.94:1.82)):0;
 const opacity=clamp((jet?.58:.78)-time)*(jet?2.85:2.12);
 if(opacity<=0||tail>=1)return;
 const {line,oval}=brush(c);
 const rank=weight(e.grade);
 const width=t=>jet?1.76-.68*t:wide?
   Math.min(12.4,L*.26,2.3+10.5*Math.sqrt(t))*Math.min(1.1,rank)*(1+.09*Math.sin(12*t-time*16)):
   Math.min(L*.2,(2.2+2.7*t)*Math.min(1.14,rank));
 const stroke=(lo,hi,row)=>{
   const z=new Path2D();
   for(let i=0;i<=10;i++){
     const v=mix(lo,hi,i/10),d=at(v,row*width(v));z.lineTo(d.x,d.y);
   }
   return z
 };
 c.save();c.globalAlpha*=Math.min(1,opacity);
 if(jet){
   const z=stroke(tail,1,0);
   line(z,'#04293cd5',5.1);line(z,'#44e4ff',3.5);line(z,'#ffffff',1.58);
   const n=e.grade>=4?2:1;
   for(let i=0;i<n;i++){
     const t=clamp(.19+.29*i+time*1.16);
     if(t<tail||t>.93||L<16)continue;
     const m=at(t),next=at(t+.01),x=Math.atan2(next.y-m.y,next.x-m.x);
     c.beginPath();c.ellipse(m.x,m.y,1.85,4.75,x,.29,5.99);
     c.lineWidth=1.24;c.strokeStyle='#d8ffff';c.stroke()
   }
 }else{
   const skin=new Path2D();
   for(const sign of [1,-1])for(let j=0;j<=15;j++){
      const t=mix(tail,1,sign>0?j/15:1-j/15),r=at(t,width(t)*sign);
      skin.lineTo(r.x,r.y)
   }
   skin.closePath();
   const g=c.createLinearGradient(p.x,p.y,target.x,target.y);
   g.addColorStop(0,'#beffffef');g.addColorStop(.37,'#39cff0d1');g.addColorStop(1,'#47cded57');
   c.fillStyle=g;c.fill(skin);
   for(const side of [-1,1]){
     line(stroke(tail,1,side*.9),'#85f6ffc9',wide?1.61:1.42);
     if(wide)line(stroke(tail,.995,side*.39),'#ccfbffc2',1.31);
     if(motion&&L>14){
       const t=.2+.55*((time*3.1+side*.24+1)%1);
       if(t>tail){const q=at(t,width(t)*side*1.2);oval(q.x,q.y,1.3,1.04,ice)}
     }
   }
   line(stroke(tail,1,0),'#f1ffff',wide?1.8:1.33);
   if(wide){
     const lip=new Path2D(),front=motion?Math.min(.99,time*2.42+.2):.78;
     for(let i=-8;i<=8;i++){
       const q=at(front-.056*Math.cos(i*1.26),width(front)*i*.125);
       lip.lineTo(q.x,q.y)
     }
     line(lip,'#ecffffec',e.grade>=4?2.05:1.58)
   }
 }
 c.restore()
}
function volley(c,e,u,motion,A,B,master){
 const {at,path,line}=brush(c);
 // The shaft is already at contact on the damage tick. Only its wake fades.
 for(const [i,dest] of e.targets.entries()){
   if(e.retired?.has(dest))continue;
   const shaft=e.rack?.from[i]||e.pose;
   if(contactOnly(shaft,dest)){
     sparkle(c,dest.x,dest.y,4,ice);ring(c,dest,B?8:6,cream,1.4,true);continue
   }
   // A split shot through a Buoy starts at the common lens.
   const origin=i&&!e.rack?shaft.p:shaft.tip;
   const len=Math.hypot(dest.x-origin.x,dest.y-origin.y);
   const ink=B?'#ccffff':'#ffdf94';
   const trail=motion?point(origin,dest,u*u):origin;
   ray(c,trail,dest,'#07192486',2.5);
   ray(c,trail,dest,ink+'c2',1.36);
   if(len<7)continue;
   at(dest.x,dest.y,1,()=>{
     const d=Math.min(len,(B?24:A?17:19)*weight(e.grade));
     line('M-'+d+' 0H0',dk,3.35*weight(e.grade));line('M-'+d+' 0H0',ink,1.95*weight(e.grade));
     path('M0 0L-7 -3.4L-5 0L-7 3.4Z',ice,dk,.88);
     if(e.grade>0&&d>9){
       const k=Math.min(8,d-2);
       line(`M-${k} -2.8L-${k-3} 0L-${k} 2.8`,B?ice:cream,1.65)
     }
     if(A&&d>10)line('M-'+d+' -2.7l3 2.7 -3 2.7',cream,1.6);
     if(master&&B&&d>16)line('M-15 -2H-10M-15 2H-10',ice,1.3);
     if(A&&master&&d>13)line('M-12 -4L-7 0L-12 4',cream,1.2)
   },Math.atan2(dest.y-origin.y,dest.x-origin.x))
 }
}

export function fixedRamPulse(e,hit){
 if(e.meet||e.victim!=null||!e.pose?.foot?.ramKit)return null;
 const p=e.from,x=Math.cos(e.pose.yaw),y=Math.sin(e.pose.yaw);
 const n=Math.max(22,Math.min(42,(hit.x-p.x)*x+(hit.y-p.y)*y));
 return {x:p.x+n*x,y:p.y+n*y}
}

export function gesture(ctx,e,level,motion,contrast=false) {
 if(lateEffect(ctx,e,level,motion,contrast))return;
 const {at,oval,grad,line,poly,path,glow}=brush(ctx);
 const u=clamp(e.age/e.ttl),fade=clamp((1-u)*2.8),v=motion?u:.72,A=e.grade>=2&&e.grade%2===0,B=e.grade>=2&&e.grade%2===1,master=e.grade>=4;
 const p=e.from,q=e.targets?.[0],aim=(x,y)=>Math.atan2(y.y-x.y,y.x-x.x);
 ctx.save();ctx.globalAlpha*=fade;
 if(e.kind==='surge'){
   // One visible duct, latched at release, then a route-following wake
   // only for enemies actually displaced. The two angles can differ.
   const live=e.changes.slice().sort((a,b)=>Math.hypot(p.x-a.at.x,p.y-a.at.y)-Math.hypot(p.x-b.at.x,p.y-b.at.y));
   if(e.victim!=null){
    const i=live.findIndex(m=>m.id===e.victim);
    if(i>0)live.unshift(...live.splice(i,1))
   }
   const contact=live[0].at;
   const angle=e.pose?.yaw??aim(p,contact);
   const pulse=!level.reefTrial&&fixedRamPulse(e,contact);
   if(globalThis.KELP_CRAFT&&level.reefTrial||e.pose?.foot.ramKit)discharge(ctx,e,pulse||contact,u,motion,A,B);
   else if(level.reefTrial)sluice(ctx,p,contact,angle,u,motion,A);
   else{
     const elbow={x:p.x+13*Math.cos(angle),y:p.y+13*Math.sin(angle)};
     const jet=new Path2D();jet.moveTo(p.x,p.y);jet.quadraticCurveTo(elbow.x,elbow.y,contact.x,contact.y);
     line(jet,'#143a5bda',A?12:8);line(jet,'#45c9efca',A?9:5.7);line(jet,ice,B?2.6:1.7)
   }
   if(A&&!globalThis.KELP_CRAFT&&!e.pose?.foot.ramKit)for(const dir of [-1,1])at(p.x,p.y,1,()=>line('M0 0L13 '+dir*4,'#a7e7ff',1.24),angle);
   for(let j=0;j<Math.min(live.length,5);j++){
     const m=live[j],r=level.routes[m.lane];
     if(pulse){
       const foam=A?5.2:4;
       ring(ctx,m.at,foam,'#113e65c9',2.8);
       ring(ctx,m.at,foam,contrast?'#fff':ice,1.35)
     }else if(j&&!level.reefTrial)ray(ctx,contact,m.at,'#bbfbff89',1.45);
     const wake=new Path2D();wake.moveTo(m.at.x,m.at.y);
     const d=mix(m.d,m.after,motion?clamp(.47+u*1.23):1);
     for(let i=m.d;i>d;i-=3){
      const p0=sampleChannel(r,i);wake.lineTo(p0.x,p0.y)
     }
     const end=sampleChannel(r,d),prior=sampleChannel(r,d+6);
     wake.lineTo(end.x,end.y);
     if(level.reefTrial){
       ctx.save();ctx.globalAlpha*=j?.62:.9;
       line(wake,'#35ccdebd',A?7.8:5.2);line(wake,'#edfffd',j?1.1:1.43);ctx.restore()
     }else{line(wake,'#155587bd',A?9:5.4);line(wake,'#91fcff',A?5:2.9);line(wake,'#f1ffff',1.3)}
     if(level.reefTrial)at(end.x,end.y,1,()=>{
       line('M-3.5 -5 Q1.2 0 -3.5 5',ice,1.6);
       if(!j&&motion){
        for(const sign of [-1,1])oval(-2-u*5,sign*(5+4*u),1.12,.87,'#d6fbff')
       }
     },aim(prior,end));
     else at(end.x,end.y,1,()=>line('M-6 -4L0 0L-6 4',ice,2.1),aim(prior,end))
   }
 }else if(e.kind==='shot'){
  if(e.type==='bomb'){
    const high=motion?Math.min(270,Math.max(110,Math.min(q.y,p.y)*2.48)):0;
    const arc=t=>({x:mix(p.x,q.x,t),y:mix(p.y,q.y,t)-high*t*(1-t)});
    const r=level.reefTrial&&!contrast?(motion?13.4-4.4*u:11.5):(motion?18-6*u:14);
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.ellipse(q.x,q.y,r,.68*r,0,i*tau/4+.22,(i+1)*tau/4-.22);
      const quiet=level.reefTrial&&!contrast;
      ctx.strokeStyle=quiet?'#04202aca':dk;ctx.lineWidth=quiet?2.9:3.7;ctx.stroke();ctx.strokeStyle=cream;ctx.lineWidth=quiet?1.3:1.6;ctx.stroke()
    }
    if(motion){
      for(let j=8;j>0;j--){
        const a=arc(clamp(u-j*.025)),b=arc(clamp(u-(j-1)*.025));
        ray(ctx,a,b,j<4?'#fff2ae':'#ffac5389',.66*(9-j))
      }
    }else ray(ctx,p,q,'#ffdda790',1);
    const z=arc(v),R=(B?7.2:5.8)*weight(e.grade);
    glow(z.x,z.y,R*2.4,['#ffad47ab','#feb24800']);
    oval(z.x,z.y,R,R,'#182d40','#ffcb6d',1.65);
    oval(z.x-1.7,z.y-2.1,2.2,2.2,cream);
    if(B)at(z.x,z.y,1,()=>line('M-5 2Q-1 6 4 2','#ffaa56',1.7),.43);
    if(A)ring(ctx,z,R+2.6,'#ffd966',1.1,false,.91);
    if(master)crestMark(ctx,z,R+4,B?ice:cream,u,contrast,B)
  }else if(e.type==='dart'){
   volley(ctx,e,u,motion,A,B,master)
  }else if(e.type==='lens'){
   for(const dest of e.targets){
    if(contactOnly(e.pose,dest)){sparkle(ctx,dest.x,dest.y,B?8:6,ice);ring(ctx,dest,8,cream,1.23);continue}
    const w=weight(e.grade),tint=B?'#ffc879':A?'#9ff5ff':'#b6a7ff';
    ray(ctx,p,dest,'#17264e',w*(B?7:4.8));ray(ctx,p,dest,tint,w*(B?4.4:2.9));ray(ctx,p,dest,ice,w*(B?2:1.25));
    if(B)ring(ctx,dest,master?10:7,cream,1.65,true,1);
    if(master)crestMark(ctx,dest,B?10:7,tint,u,contrast,B);
    sparkle(ctx,dest.x,dest.y,4.2*w,ice)
   }
   sparkle(ctx,p.x,p.y,(B?7:5)*weight(e.grade),ice)
  }else if(e.type==='arc'){
    let prev=p;
    for(const dest of e.targets){
      const jag=new Path2D();jag.moveTo(prev.x,prev.y);
      const dx=dest.x-prev.x,dy=dest.y-prev.y,L=Math.hypot(dx,dy)||1,w=weight(e.grade);
      for(let i=1;i<6;i++){
       const z=point(prev,dest,i/6),offset=Math.min(L*.15,5.2*w)*Math.sin(e.index+i*4+(motion?u*8:0));
       jag.lineTo(z.x-dy*offset/L,z.y+dx*offset/L)
      }
      jag.lineTo(dest.x,dest.y);line(jag,'#372763',3.8*w);line(jag,B?'#d9baff':'#69d9ff',2.7*w);line(jag,ice,1.12*w);
      if(B)ring(ctx,dest,8*w,'#befaff',1.3,true,1);
      else if(master)crestMark(ctx,dest,5.8,ice,u,contrast);
      prev=dest
    }
  }else if(e.type==='ember'){
    // Damage and burn are immediate. The flame breaks up from the muzzle
    // toward a fixed hit, never travelling after its target has disappeared.
    if(!contactOnly(e.pose,q)){
      const start=motion?point(p,q,clamp(u*u*1.24)):p;
      const d=Math.hypot(start.x-q.x,start.y-q.y);
      at(start.x,start.y,1,()=>{
        const w=Math.min(d*.16,(B?4:5)*weight(e.grade));
        poly([0,0,d*.68,-w,d*.59,-.6,d*.86,-w,d,0,d*.57,w,d*.7,.9,d*.28,w*.56],grad(0,0,d,0,'#ffcb6b',B?'#ee593a':'#ff953e','#ffe9a7'),'#912d19b0',1.2);
        line('M0 0H'+d,cream,1.65*weight(e.grade))
      },aim(p,q))
    }
    sparkle(ctx,q.x,q.y,5*weight(e.grade),cream);
    if(A)ring(ctx,q,(11+5*v)*weight(e.grade),cream,1.65,true);
    if(B)crestMark(ctx,q,master?11:7,'#ffb57a',u,contrast,1)
    if(motion)for(const side of [-1,1])oval(q.x+side*(3+v*6),q.y-v*10,1.8,1.6,'#ffd472')
  }else if(e.type==='kelp'||e.type==='kiln'){
    const center=level.pads[e.index],r=e.range*Math.min(.97,v*.84+.18);
    const hot=e.type==='kiln';
    const w=weight(e.grade),tint=hot?(B?'#ffb269':'#ffe3a7'):(B?'#deeb8a':'#82f7ce');
    ring(ctx,center,r,hot?'#623b36a8':'#15495ba8',3.4*w,true,1);
    ring(ctx,center,r,tint,1.55*w,true,1);
    // Small marks sit only on affected swimmers, not imaginary targets.
    if(master)for(const hit of e.targets.slice(0,5))crestMark(ctx,hit,hot?6:7,tint,u,contrast,B);
    if(A)ring(ctx,center,r*.76,hot?'#ffdc9bbb':'#a6ffee91',1.2,false,1);
    if(!hot&&r>6){
     const swells=new Path2D(),spin=motion?v*.8:0;
     for(let j=0;j<(master?4:3);j++){
      const a=j*tau/(master?4:3)+spin,lo=a-.23,hi=a+.23;
      swells.moveTo(center.x+Math.cos(lo)*r*.95,center.y+Math.sin(lo)*r*.95);
      swells.quadraticCurveTo(center.x+Math.cos(a)*r*1.035,center.y+Math.sin(a)*r*1.035,center.x+Math.cos(hi)*r*.95,center.y+Math.sin(hi)*r*.95)
     }
     line(swells,tint,2*w)
    }
    if(B)for(let i=0;i<5;i++){
     at(center.x,center.y,1,()=>path('M'+(r-4)+' -3l6 3l-6 3Z',cream),tau*i/5)
    }
    if(hot){
     const charge=clamp(e.pressure??.55),height=(10+charge*12)*w,steam=new Path2D();
     for(let j=-1;j<=1;j++){
      const x=p.x+j*3*w;
      steam.moveTo(x,p.y);steam.bezierCurveTo(x+j*3,p.y-height*.42,x-j*4+Math.sin(v*6+j)*2,p.y-height*.68,x+j*5,p.y-height)
     }
     line(steam,'#783f3bb0',4*w);line(steam,B?'#ffbc7e':'#fff1cd',1.9*w);
     if(master&&B)ring(ctx,p,4+charge*6,cream,1.3,false,.55)
    }
    else if(master&&A)ring(ctx,center,r*.91,'#c4fff1a8',1.4,false,1)
  }else if(e.type==='buoy'){
    const w=weight(e.grade);
    ray(ctx,p,q,'#174d55a0',w*3.4);ray(ctx,p,q,'#9fffd08e',w*(B?3.4:2));ring(ctx,p,(10+v*8)*w,mint,1.5);
    if(master)ring(ctx,q,B?10:8,mint,1.4,B,1);
    if(A){const k=motion?v:.55,z=point(p,q,k);at(z.x,z.y,w,()=>line('M-5 -3L0 0L-5 3M1 -3L6 0L1 3',mint,1.35),aim(p,q))}
    if(A)for(const k of [.25,.55,.85]){const z=point(p,q,k);ring(ctx,z,4.5,mint,1.2,false,1)}
    if(B){ring(ctx,p,17,mint,1.5,true,1);ring(ctx,q,9,mint,1.4,true,1)}
    const z=point(p,q,v);sparkle(ctx,z.x,z.y,4.3,mint)
  }else if(e.type==='chorus'){
    for(const dest of e.targets){
      for(let j=0;j<(A?3:2);j++){
       const z=point(p,dest,clamp(v-j*.17)),r=(B?10-j*3:6-j)*weight(e.grade);
       ring(ctx,z,r,'#573653',3,false,1);ring(ctx,z,r,B?'#ffd3ed':'#fbcaff',1.5,false,1)
      }
      if(master)ring(ctx,dest,B?9:6,'#ffd4ed',1.5,B,1)
    }
  }else if(e.type==='hook'){
    const d=v*2,progress=d<1?d:2-d,z=point(p,q,progress);
    if(!motion)ray(ctx,p,q,'#baffef',1.39);
    at(z.x,z.y,(B?1.26:1)*weight(e.grade),()=>{
      line('M-18 -2Q-8 3 0 0','#aaffec88',3.2);
      path('M-5 -11Q17 0 -5 11Q4 0 -5 -11Z',grad(-6,0,7,0,'#81ddce','#fff1ca'),'#126066',1.6);
      if(e.grade>0)line('M-3 -8Q8 0 -3 8',ice,1.25);
      if(A)line(master?'M-22 0H-10':'M-17 0H-8','#b3fff0',1.4);
      if(B)line(master?'M-12 -9Q3 0 -12 9':'M-9 -8Q3 0 -9 8',ice,1.35)
    },aim(p,q)+(d>1?Math.PI:0))
  }else if(e.type==='urchin'){
    const w=weight(e.grade),r=(A?19:12)*w;
    burst(ctx,q,r,v,A?'#ffafcf':cream,motion,A?6:3);
    // Project only the actual trap contact. Piercing gets rose spines;
    // reserve branch gets a clean bright shell, not fake nearby traps.
    if(A)for(let j=0;j<5;j++)at(q.x,q.y,1,()=>poly([3,-1.5,r*.72,0,3,1.5],'#ffc3db','#60364c',.8),j*tau/5+v*.3);
    else if(B)ring(ctx,q,r*.55,cream,1.35,false,1)
  }else if(e.type==='shoal'){
    const home=e.homeAfter,returning=!!home&&motion&&v>.36;
    const z=returning?point(q,home,(v-.36)/.64):point(p,q,home&&motion?Math.min(1,v/.36):v);
    if(!motion&&home)ray(ctx,q,home,'#c4fafa72',1.4);
    const count=B?5:3;
    at(z.x,z.y,1,()=>{
     for(let j=-Math.floor(count/2);j<=Math.floor(count/2);j++){
      at(j*2,j*5,.76*weight(e.grade),()=>{
       line('M-15 0L-5 0','#9beaf49d',1.3);
       path('M-6 0Q1 -6 9 0Q1 6 -6 0L-10 -3L-9 3Z',A?cream:ice,'#0d546e',1.1);
       line('M-4 -1L5 0','#91e7dd',1.3);
       if(master)line(B?'M-17 -2L-7 -2':'M-3 -3L2 -4',cream,1.1)
      },j*.18)
     }
    },returning?aim(q,home):aim(p,q))
  }else if(e.type==='loom'&&Array.isArray(e.ends)&&Array.isArray(e.wire)){
    const origin=level.pads[e.index];
    for(const id of new Set(e.wire))if(e.ends[id-1])
      {const end=e.ends[id-1],w=weight(e.grade);ray(ctx,origin,end,'#152f52b0',3.9*w);ray(ctx,origin,end,id===2?'#ffe1a0':ice,(A?2.2:1.4)*w);}
    const visible=e.targets.slice(0,4);
    if(e.wire.includes(2)&&!e.wire.slice(0,4).includes(2))visible.push(e.targets[e.wire.indexOf(2)]);
    for(const hit of visible)if(hit){
      const r=(B?5.2:8.2)*weight(e.grade);
      sparkle(ctx,hit.x,hit.y,r,cream);
      if(B)ring(ctx,hit,r+2,ice,1.35,true,1);
      else if(e.grade>0)crestMark(ctx,hit,r+2,ice,u,contrast,0)
    }
  }else if(e.type==='loom'){
    if(e.targets.some(hit=>!e.follow?.includes(hit.id))){ray(ctx,level.pads[e.index],e.end,'#152f52b0',3.8*weight(e.grade));ray(ctx,level.pads[e.index],e.end,ice,(A?2.2:1.4)*weight(e.grade))}
    const visible=e.targets.slice(0,4);
    if(e.follow?.length&&!visible.some(hit=>e.follow.includes(hit.id))){
      const mark=e.targets.find(hit=>e.follow.includes(hit.id));if(mark)visible.push(mark)
    }
    for(const hit of visible){
      if(e.follow?.includes(hit.id)){
        const r=motion?5+7*u:8;
        ring(ctx,hit,r,'#10293a',3);ring(ctx,hit,r,'#abfff0',1.65,true)
      }else{
        const r=(B?5.2:8.2)*weight(e.grade);sparkle(ctx,hit.x,hit.y,r,cream);
        if(B)ring(ctx,hit,r+2,ice,1.35,true,1);
        else if(e.grade>0)crestMark(ctx,hit,r+2,ice,u,contrast,0)
      }
    }
  }else if(e.type==='well'){
    for(const dest of e.targets){
     const w=weight(e.grade),r=(A?15:10)*w;
     ray(ctx,p,dest,'#695f9db0',2.7*w);ray(ctx,p,dest,'#cebbffb0',1.25*w);
     ring(ctx,dest,r,'#d6d6ff',1.65,true);
     if(A)ring(ctx,dest,r*.69,'#aa99ff',1.6,false,1);
     else if(e.grade===1)ring(ctx,dest,r*.71,'#bcb1ff',1.3,false,1);
     // The slow orbit is a tether mark, not a damaging impact.
     if(e.grade>0){const t=motion?v*tau:0;
      for(let i=0;i<(master?3:2);i++){
       const z=polar(dest,t+i*tau/(master?3:2),r*.91);
       oval(z.x,z.y,B?1.65:2.1,B?1.65:2.1,'#e8deff','#453a81',.7)
      }
     }
    }
  }
 }else if(e.kind==='impact'){
   if(motion&&u<.42)glow(e.x,e.y,16,['#fff7cfbe','#ffbe674a','#ff983500']);
   burst(ctx,e,(A?38:B?22:27)*weight(e.grade),u,A?'#ffd284':'#fff1ab',motion,A?6:4);
   if(A||B)ring(ctx,e,(B?8:23)*v*weight(e.grade),'#ff995e',2.1,B);
   if(master)crestMark(ctx,e,B?19:28,cream,u,contrast,B)
 }else if(e.kind==='leak'||e.kind==='crack'){
   burst(ctx,e,25,u,'#ff9373',motion,4)
 }else if(e.kind==='pop'){
   if(motion)burst(ctx,e,9,u,'#fffbc5',true,3)
 }else if(e.kind==='heal'){
   at(e.x,e.y-11*v,1,()=>line('M-5 0H5M0 -5V5',mint,2.6))
 }else if(e.kind==='ring'){
   // Still Ring Bell belongs on the visible bronze. The mathematical
   // exit can be past the side wall, even at the edge of the painting.
   if(!motion)for(const [i,r] of level.routes.entries()){
     const p=level.scene?.painting?portFor(level,i):null;
     ring(ctx,p?{x:p.x,y:p.y-7*p.sy}:r.samples.at(-1),21,cream,2.2,true)
   }
   if(motion)for(const r of level.routes){
    const z=sampleChannel(r,r.length*(1-u));ring(ctx,z,14+v*12,cream,1.9)
   }
 }else if(e.index!=null){
   const q=level.pads[e.index];burst(ctx,q,35,u,e.kind==='sell'?mint:cream,motion,5)
 }
 ctx.restore()
}
const bronzeColor='#b57637';

// Geometric encounter markers for private renderer review, not production art.
function bossStudy(ctx,e,p,heading,contrast) {
 const palettes={crownB:['#b78c4b','#f8db8c'],skiffB:['#497476','#8af2e0'],mantisB:['#865d82','#fdb4d5'],unmooredB:['#55417f','#c4a0ff']};
 const [ink,glow]=palettes[e.kind],r=35,{oval,at,line,poly}=brush(ctx);
 const x=p.x,y=p.y,d=heading??p.angle;
 oval(x,y+9,r+4,r*.56,'#01192b91');
 at(x,y,1,()=>{
   poly([-35,0,-21,-24,18,-25,38,0,17,22,-23,20],ink,contrast?'#fff6d9':glow,2);
   oval(1,-5,18,11,ink,glow,1.7);
   line('M-17 0L-4 -8L5 -3L15 -11',glow,2);
 },d);
 if(e.kind==='unmooredB'){
   const live=Math.floor(Math.max(0,e.age-1)/72)%3;
   for(let i=0;i<3;i++){
    const a=d+i*2*Math.PI/3,s=i===live?5:2.2;
    oval(x+21*Math.cos(a),y+21*Math.sin(a),s,s,i===live?'#fff6cc':ink,glow,1.3)
   }
 }
 if(e.skiffPlan)oval(x,y,r+4,r*.92,null,'#ffe59a',2);
 if(e.unmooredMotion)oval(x,y,r+5,r*.94,null,'#fda6fd',2);
}
