// Presentation for the private Lace Reef branch review. All contact points
// and atlas anchors are expressed in the original 3-D model's units.
import {ramKit} from './ramkit.js';
const atlas=globalThis.KELP_CRAFT||ramKit;
export const equipped=!!globalThis.KELP_CRAFT;
const tau=2*Math.PI,views=72,sy=.58,cy=Math.sqrt(1-sy*sy);
const q=(a,n=views)=>(Math.round(a*n/tau)%n+n)%n;
const yaw=a=>Math.atan2(Math.sin(a)/sy,Math.cos(a));
const bearer={ram:69,dart:109};
const lengths={ram:[63,66,63,75,66,82],dart:[66,70,52,77,55,82]};
export function hub(foot,k){
 if(!bearer[k]||(!(equipped&&foot.study)&&!(foot.ramKit&&k==='ram')))return null;
 return {x:foot.x,y:foot.y-cy*foot.u*bearer[k]}
}
function port(p,L,v){
 const theta=v*tau/views,x=L*Math.cos(theta),y=L*sy*Math.sin(theta);
 return {view:v,p,tip:{x:p.x+x,y:p.y+y},yaw:Math.atan2(y,x),length:Math.hypot(x,y),back:y<0}
}
export function register(foot,k,heading,grade){
 const p=hub(foot,k);if(!p)return null;
 const a=yaw(heading),view=q(a);
 // Continuous socket trajectory. The nearest of 72 painted poses differs
 // by at most 2.5 degrees of world yaw, below two phone pixels at release.
 const v=foot.ramKit&&!foot.study?a*views/tau:view;
 return {foot,type:k,...port(p,lengths[k][grade]*foot.u,v),view}
}
// The outer sockets of a broadside can traverse independently. Allocate
// the outside contact to its nearer arm, preventing crossed launch rails.
export function socketRack(pose,grade,targets=[]){
 if(!equipped||!pose.foot.study||pose.type!=='dart')return;
 const {p,foot,view}=pose,u=foot.u,a=view*tau/views;
 const offsets=grade===2?[-15,15]:grade===4?[0,-24,24]:[0];
 const c=Math.cos(a),s=Math.sin(a);
 const parts=offsets.map((slot,j)=>{
   const at={x:p.x-u*s*slot,y:p.y+sy*u*c*slot};
   const v=q(a+Math.sign(slot)*(grade===2?.15:.235));
   return {slot,...port(at,lengths.dart[grade]*u,v)}
 });
 const open=new Set(parts),from=[];
 for(let i=0;i<Math.min(targets.length,parts.length);i++){
   const t=targets[i];
   const side=c*(t.y-p.y)/sy-s*(t.x-p.x);
   let b;
   for(const x of open){
     if(!b||i===0&&x.slot===0||!(i===0&&b.slot===0)&&Math.abs(side-x.slot*u)<Math.abs(side-b.slot*u))b=x;
   }
   open.delete(b);
   const v=q(Math.atan2((t.y-b.p.y)/sy,t.x-b.p.x));
   Object.assign(b,port(b.p,lengths.dart[grade]*u,v),{active:true});from.push(b)
 }
 return {parts,from}
}
// Allocate exactly one backing canvas per active part. The cache lives
// with a real tower or preview and is released with it. Drawing a stable
// pose never samples the full source again.
const saved=new WeakMap();
function cache(head){
 let c=saved.get(head);
 if(!c)saved.set(head,c={});
 return c
}
function stamp(c,art,tiles,id,key,i,dx=0,dy=0){
 const box=atlas.rows[key][i];if(!box)return;
 const [sheet,x,y,w,h]=box;
 // The compact carriage is packed as one complete half-resolution
 // sprite per part. Preserve authored coordinates and one texture sample.
 const scale=atlas===ramKit&&sheet===1?2:1;
 const width=scale===2?box[7]:w,height=scale===2?box[8]:h;
 let t=tiles[id];
 if(!t||t.tile.width<width||t.tile.height<height){
    const tile=document.createElement('canvas');
    tile.width=Math.ceil(Math.max(width,t?.tile.width||0)/32)*32;
    tile.height=Math.ceil(Math.max(height,t?.tile.height||0)/32)*32;
    const g=tile.getContext('2d',{alpha:true,willReadFrequently:true});
    tiles[id]=t={tile,g,last:null};
 }
 if(t.last!==box){
   t.g.clearRect(0,0,width,height);
   const src=art[sheet];
   for(let j=5;j<box.length;j+=6){
     const sx=box[j],sy=box[j+1],sw=box[j+2],sh=box[j+3];
     t.g.drawImage(src,sx,sy,sw,sh,box[j+4],box[j+5],sw,sh);
   }
   t.last=box
 }
 c.drawImage(t.tile,0,0,width,height,x+dx,y+dy,width*scale,height*scale);
}
function gleam(c,x,y,r,ice){
 const z=c.createRadialGradient(x,y,0,x,y,r);
 z.addColorStop(0,'#ffffff');
 z.addColorStop(.25,ice?'#ccffff':'#fff2a8');
 z.addColorStop(1,ice?'#92ffff00':'#ffcb5e00');
 c.fillStyle=z;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
// Orthographic projection of a vertical rotor plane. There is no pitch
// term: world-forward rotates around world-up, and world-up never rotates.
export function wheelProjection(a){
 const f=Math.cos(a),s=Math.sin(a);
 return {x:-10*f,y:-62*cy-10*s*sy,fx:f,fy:sy*s,ux:0,uy:cy,
   ax:-s,ay:sy*f,depth:cy*f,axisHeight:0}
}
function rotor(c,art,tiles,a,phase){
 const w=wheelProjection(a),thickness=20.4,alpha=c.globalAlpha;
 const bx=w.ax*thickness/2,by=w.ay*thickness/2;
 const radial=(k,r)=>[w.x+r*w.fx*Math.cos(k),w.y+r*(w.fy*Math.cos(k)-w.uy*Math.sin(k))];
 // Viewing direction only affects which existing material surfaces are
 // lit. It never moves the rotor, changes its thickness or adds a face.
 const oblique=(1-Math.abs(w.fx))**1.65;
 const visible=k=>Math.sin(a)*cy*Math.cos(k)+sy*Math.sin(k);
 const span=(x,y,dx,dy,width,color)=>{
   c.strokeStyle=color;c.lineWidth=width;
   c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x+dx,y+dy);c.stroke()
 };
 const rad=40.3,segments=28;
 // Cast, oxidized bronze holds the real width of the wheel; pale teal
 // axial flutes are mounted to and turn with this same roll angle.
 for(let i=0;i<segments;i++){
   const u=i*tau/segments,v=(i+1)*tau/segments,m=(u+v)/2,lit=visible(m);
   if(lit<0)continue;
   const [x,y]=radial(u,rad),[X,Y]=radial(v,rad);
   c.fillStyle='#133e41';
   c.beginPath();c.moveTo(x-bx,y-by);c.lineTo(X-bx,Y-by);
   c.lineTo(X+bx,Y+by);c.lineTo(x+bx,y+by);c.closePath();c.fill();
   if(oblique>.01){
     c.globalAlpha=alpha*oblique*(.46+.54*lit);
     c.strokeStyle='#96c9b7';c.lineWidth=2.7;
     for(const side of [-1,1]){
       c.beginPath();c.moveTo(x+bx*side,y+by*side);
       c.lineTo(X+bx*side,Y+by*side);c.stroke();
     }
     c.globalAlpha=alpha;
   }
 }
 for(let i=0;i<12;i++){
   const k=i*tau/12+phase,beam=visible(k);
   if(beam<=0)continue;
   c.globalAlpha=alpha*oblique*Math.min(1,beam*2.8);
   const [x,y]=radial(k,rad);
   span(x,y,bx*.81,by*.81,3.8,'#51a38d');
   span(x,y,bx*.68,by*.68,1.3,'#b6dcc7');
 }
 c.globalAlpha=alpha;
 // The shaft points across the true rotor axis. It remains registered
 // through an exact edge profile when the painted face projects to zero.
 if(oblique>.01){
   c.globalAlpha=alpha*oblique;
   span(w.x,w.y,w.ax*13.2,w.ay*13.2,8.6,'#132c32');
   span(w.x,w.y,w.ax*12.6,w.ay*12.6,4.6,'#7ab6ac');
   c.fillStyle='#c5ddbc';c.beginPath();c.arc(w.x,w.y,2.3,0,tau);c.fill();
   c.globalAlpha=alpha;
 }
 if(Math.abs(w.fx)>=.0001){
   c.save();c.transform(w.fx,w.fy,w.ux,w.uy,w.x,w.y);
   c.rotate(-phase);stamp(c,art,tiles,2,'wheel',0,0,60);c.restore();
 }
}
function drive(c,art,tiles,t,pose,h,still){
 const v=pose.view,k=t.grade;
 stamp(c,art,tiles,0,'shoe',0);
 const phase=still?0:h.wheel;
 if(atlas.rows['direct'+k]){
   const offset=Math.round(phase*72/tau)%12;
   stamp(c,art,tiles,1,'direct'+k,v*12+offset);
   return
 }
 stamp(c,art,tiles,1,'sluice'+k+'A',v);
 rotor(c,art,tiles,v*tau/views,phase);
 stamp(c,art,tiles,3,'sluice'+k+'B',v);
}
function bow(c,art,tiles,t,pose,h,still){
 const v=pose.view,k=t.grade,u=pose.foot.u;
 stamp(c,art,tiles,0,'mast',0);
 stamp(c,art,tiles,1,'drum'+(k===3||k===5?1:k),v);
 const ready=socketRack(pose,k);
 let live=ready;
 if(h.rack&&h.rackGrade===k&&h.coast>0){
   if(h.pulse>0)live=h.rack;
   else if(!still&&k>=2&&k%2===0){
     const back=Math.min(1,h.coast/.145);
     for(const part of live.parts){
       const a=h.rack.parts.find(m=>m.slot===part.slot);
       if(!a)continue;
       const d=(a.view-part.view)*tau/views;
       part.view=q(part.view*tau/views+back*Math.atan2(Math.sin(d),Math.cos(d)))
     }
   }
 }
 const sorted=live.parts.slice().sort((a,b)=>a.p.y-b.p.y);
 for(const m of sorted){
   const slot=live.parts.indexOf(m);
   // Leave the release itself registered. Only the recoiling slide moves.
   const kick=still||!m.active||h.pulse>.126?0:Math.min(1,Math.max(0,h.recoil/.088))*5.5;
   const a=m.view*tau/views;
   const dx=(m.p.x-pose.p.x)/u-kick*Math.cos(a);
   const dy=(m.p.y-pose.p.y)/u-kick*sy*Math.sin(a);
   stamp(c,art,tiles,2+slot,'shaft'+k,m.view,dx,dy)
 }
}
export function paintWorks(c,art,t,foot,head,pose,still){
 const {u,x,y}=foot,tiles=cache(head);
 c.save();c.translate(x,y);c.scale(u,u);
 c.save();c.scale(1,.56);
 const sh=c.createRadialGradient(0,5,6,0,4,44);
 sh.addColorStop(0,'#171222f0');sh.addColorStop(.68,'#161223d5');
 sh.addColorStop(.83,'#15112677');sh.addColorStop(1,'#11122a00');
 c.fillStyle=sh;c.beginPath();c.arc(0,4,44,0,tau);c.fill();c.restore();
 if(t.type==='ram')drive(c,art,tiles,t,pose,head,still);
 else if(t.type==='dart')bow(c,art,tiles,t,pose,head,still);
 else stamp(c,art,tiles,0,'crystal',pose.view);
 if(head.charge>0&&t.type==='ram'){
   const r=1-Math.min(1,head.charge*3);
   gleam(c,(pose.tip.x-x)/u,(pose.tip.y-y)/u,5+r*7,true);
 }else if(head.pulse>.04){
   const r=still?6:4+head.pulse*34;
   const tips=t.type==='dart'&&head.rackGrade===t.grade?head.rack?.from:[pose];
   for(const m of tips||[pose])gleam(c,(m.tip.x-x)/u,(m.tip.y-y)/u,r,t.type!=='dart')
 }
 c.restore()
}
