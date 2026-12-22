// Shore and Surface share export transforms. Reef and Abyss use painted landmarks.
import {raster} from './ink.js';
export function portFor(level,lane){
 if(level.transform){
   const old=portFor(level.original,lane);
   return {...old,y:level.transform.y(old.y),end:level.routes[lane].samples.at(-1)}
 }
 const end=level.routes[lane].samples.at(-1),{id,region}=level;
 if(level.portrait?.ports[lane])return {...level.portrait.ports[lane],end,lane};
 let family,x=end.x,y=end.y,sx=1,sy=1,trim=false;
 if(region===0){
   family='wharf';sx=1.6;sy=1.38;y+=7;
   if(id===18){x=396;y=420;sx=1.42;sy=1.16;trim=true}
   if(id===19&&lane===1){x=395;sx=1.5}
 }else if(region===1){
   family='float';sx=1.5;sy=1.36;y+=7;
   if(id===20){x=lane===0?391:29;sx=1.32;sy=1.24}
   if(id===21&&lane===1){x=362;y=418;sx=1.48;sy=1.13;trim=true}
 }else if(region===2){
   family='reef';
   if(id===8){x+=lane?2:-1.5;y+=11;sx=1.25;sy=1.56}
   if(id===22)x=lane?36:387;
   if(id===23){
     // Private, replaceable study. No entry or exit changes here.
     x+=lane?1:2.5;y+=lane?18:0;sx=lane?1.08:1.24;sy=lane?.88:1
   }
 }else family='forge';
 return {family,x,y,sx,sy,trim,end,lane}
}
// Screen-facing parts of the *same* painted landmark. The rear deck and
// the gaps under the lintel stay in the ground layer. An occluding strip
// above each near sill separates the final approach from the apron.
const shapes={
 wharf:[
  'M-15 4L-15 -20L-5 -25L14 -20L14 6L10 6L10 -16L-11 -18L-11 3Z',
  'M-2 -18Q-7 -17 -7 -12Q-7 -6 -10 -3Q-3 0 8 -2Q6 -5 5 -13Q4 -17 -2 -18Z',
  'M-23 -6L-20 -6L-20 6L-14 0L-12 -4Q0 0 13 -4L15 11L14 17L6 22L-24 10Z'
 ],
 float:[
  'M-19 5L-19 -9Q-18 -24 0 -27Q18 -24 19 -9L20 6L15 6L14 -9Q12 -20 0 -21Q-12 -20 -14 -9L-14 5Z',
  'M-1 -20Q-6 -19 -6 -14Q-6 -8 -9 -4Q-2 0 10 -3Q6 -6 6 -14Q6 -19 -1 -20Z',
  'M-20 3L-15 -3Q0 0 16 -3L20 3L16 13Q1 24 -17 13Z'
 ],
 reef:[
  'M-28 8L-29 -11Q-25 -23 0 -26Q24 -24 29 -11L28 8L19 8L19 -10Q16 -19 0 -19Q-16 -19 -19 -10L-19 8Z',
  'M0 -18Q-10 -16 -10 -11Q-11 -4 -16 -1Q-4 3 16 0Q10 -6 10 -11Q9 -16 0 -18Z'
 ],
 forge:[
  'M-22 -2L-22 -23L-11 -25L-7 -30H7L12 -25L23 -23L23 -3L19 -3L19 -21L10 -22L0 -25L-10 -22L-19 -21L-19 -2Z',
  'M-1 -27Q-10 -26 -11 -17Q-12 -10 -17 -5Q-5 0 17 -4Q11 -12 10 -19Q9 -25 -1 -27Z',
  'M-25 -1 L-20 -4Q0 -2 21 -4L27 0L23 10Q0 28 -22 10Z'
 ]
};
export function gatesFor(level){
 if(!level.scene?.painting)return [];
 const gates=[];
 for(const [lane] of level.routes.entries()){
   const port=portFor(level,lane),{family,x,y,sx,sy,end}=port;
   const prior=gates.find(g=>g.end.x===end.x&&g.end.y===end.y);
   if(prior){prior.lanes.push(lane);continue}
   const pieces=[];
   function piece(path,matrix){
     const mask=new Path2D();mask.addPath(path,matrix);pieces.push(mask)
   }
   const toWorld=new DOMMatrix([sx,0,0,sy,x,y]);
   for(const shape of shapes[family])piece(new Path2D(shape),toWorld);
   // A side mouth at the edge of the Arch opens into the dark shelf
   // under its rear jamb. Keep that return in front as well, otherwise
   // a lure or a tail can resurface on the far side of the same post.
   if(level.id===22&&!level.portrait){
     const facing=lane===0?1:-1;
     // On compact or wide screens drape() extends the sea past the
     // painting. Carry the back of the arch into that visible margin
     // by one full swimmer, including its high-contrast stroke.
     const returnWall=new Path2D('M-3 0Q-2 9 9 11L17 14L29 36H84V-36H29L18 -18L8 -13Z');
     port.returnSide=facing;
     piece(returnWall,new DOMMatrix([facing,0,0,1,x,y]));
     port.returnMask=pieces.at(-1)
   }
   gates.push({...port,pieces,lanes:[lane]})
 }
 return gates
}
const registeredMasks=new WeakMap();
// Bake faces separately so reflected walls cannot cancel each other.
export function liftPorts(base,gates,registered=false){
 if(!gates.length)return;
 const m=base.getContext('2d').getTransform();
 let mask,absolute;
 if(registered){
   mask=registeredMasks.get(base);
   if(!mask){mask=raster();registeredMasks.set(base,mask)}
   if(mask.width!==base.width)mask.width=base.width;
   if(mask.height!==base.height)mask.height=base.height;
   absolute=mask.getContext('2d')
 }
 for(const p of gates){
   const outer=p.returnSide?42:0;
   const left=Math.max(0,Math.floor(m.e+(p.x-p.sx*42-(p.returnSide<0?outer:0))*m.a));
   const top=Math.max(0,Math.floor(m.f+(p.y-(outer?37:p.sy*33))*m.d));
   const w=Math.min(base.width-left,Math.ceil(m.a*(84*p.sx+outer))+2);
   const h=Math.min(base.height-top,Math.ceil(m.d*(outer?74:58*p.sy))+2);
   if(w<=0||h<=0)continue;
   const face=p.face||raster();
   face.width=w;face.height=h;
   const g=face.getContext('2d');
   const stencil=absolute||g;
   if(absolute){
     // Keep the authored alpha edge on the backing pixel grid. WPE can
     // cover neighboring pixels when these same curves are rebased to a crop.
     absolute.resetTransform();absolute.clearRect(left,top,w,h);
     absolute.setTransform(m)
   }else g.setTransform(m.a,0,0,m.d,m.e-left,m.f-top);
   for(const shape of p.pieces)stencil.fill(shape);
   if(absolute){
     g.imageSmoothingEnabled=false;
     g.drawImage(mask,left,top,w,h,0,0,w,h)
   }
   g.resetTransform();g.globalCompositeOperation='source-in';
   g.drawImage(base,left,top,w,h,0,0,w,h);
   p.face=face;p.left=left;p.top=top
 }
}
export function foreground(ctx,gates,game,active){
 if(!active.length)return;
 ctx.save();ctx.resetTransform();
 for(const p of gates){
   if(!p.face||!active.some(([e,q])=>p.lanes.includes(e.lane)&&game.level.routes[e.lane].length-q.d<98))continue;
   ctx.drawImage(p.face,p.left,p.top);
   // Draw-space samples are fresh each frame. Once a swimmer's center
   // passes behind this solid return, its bar must follow it under the
   // stone. Use the same world-space mask, including either reflection.
   if(p.returnMask)for(const [e,q] of active){
     if(p.lanes.includes(e.lane)&&game.level.routes[e.lane].length-q.d<98&&
        ctx.isPointInPath(p.returnMask,q.x,q.y))q.behindReturn=true
   }
 }
 ctx.restore()
}
// Tiny chime and wash tied to an actual loss of life. One set per bell.
// A still glint at the lip carries the same information in reduced motion.
export function contact(ctx,hit,motion,contrast){
 const {x,y,family,sx,sy}=hit.port;
 const t=hit.age/hit.ttl,ring=motion?Math.min(1,t*3):.4;
 const width=({wharf:9,float:9,reef:15,forge:17})[family]*sx;
 const lip=(family==='reef'?0:family==='forge'?-4:-3)*sy;
 ctx.save();ctx.translate(x,y+lip);
 ctx.globalAlpha=Math.min(1,(1-t)*1.6);
 ctx.lineCap='round';
 const stroke=(color,weight)=>{ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke()};
 const gleam=ctx.createLinearGradient(-width,0,width,0);
 gleam.addColorStop(0,'#ffb85d00');gleam.addColorStop(.3,'#ffcc70');gleam.addColorStop(.5,'#fffbd8');
 gleam.addColorStop(.8,'#ffd681');gleam.addColorStop(1,'#ffa75900');
 ctx.beginPath();ctx.moveTo(-width,-.8);ctx.quadraticCurveTo(0,2,width,0);
 stroke(contrast?'#fff':gleam,2.3);
 for(const side of [-1,1]){
    ctx.beginPath();ctx.moveTo(side*(width+1),-4);ctx.lineTo(side*(width+3+2*ring),-7-2*ring);
    stroke('#482b22a6',3.1);stroke(contrast?'#fff':'#ffd893',1.7);
    const r=width*.9+6*ring;
    ctx.beginPath();ctx.moveTo(side*r,4+ring*2);ctx.quadraticCurveTo(side*r*.6,6+6*ring,side*3,6+5*ring);
    stroke(contrast?'#fff':'#b8faffcf',1.45);
    if(motion){
     ctx.beginPath();ctx.arc(side*(width+7*ring),4-7*Math.sin(Math.PI*ring),1.3*(1-t),0,Math.PI*2);
     ctx.fillStyle='#e5fffc';ctx.fill()
    }
 }
 ctx.restore()
}
