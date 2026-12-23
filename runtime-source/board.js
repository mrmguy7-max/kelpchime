import {currentBell,crownInlay,keeperInlay} from './trophy-reward.private.js';
import {raster as layer,epoch as rasterEpoch,brush,cream,gold,tau,sparkle,grain,rng,paintFX,warmFX} from './ink.js';
import {gear,beasts,directed,linked,HZ} from './catalog.js';
import {WIDTH,HEIGHT,distance} from './routes.js';
import {stats} from './game.js';
import {reach,carriageLead,autoRam} from './tactics.js';
import {survey} from './survey.js';
import {checkPaint,ground,artwork,actors,loadRam,latePicture,loadLate} from './artwork.js';
import {isLateBoss,keelArt,keelMuzzle,signals,drawWeakNodes} from './late-art.js';
import {mount,urchin} from './moorings.js';
import {footprint,defaultAim,Head,direction,project} from './rig.js';
import {SwimLayer,sampleChannel} from './swim.js';
import {gatesFor,liftPorts,foreground,contact} from './ports.js';
import {body,bar,enqueue,gesture,healthLayout} from './wake.js';
import {loomContacts} from './loom-preview.js';
import {drawCustomLoom,loomRenderQuote} from './loom-board.js';
import {keelBuy,keelOutlets,keelDelay} from './keel.js';
import {paintRegistered} from './map-registration.js';

const ink='#071d31';
const directShot=type=>type==='dart'||type==='ember';
const samePoint=(a,b)=>a.x===b.x&&a.y===b.y;
const mark=(ctx,text,x,y,r=7,active=true,opaque=false)=>{
 const {oval}=brush(ctx);
 oval(x,y,r,r,active?(opaque?'#072740':'#072740ef'):'#123649dc',active?cream:'#9cb4ae',1.1);
 ctx.fillStyle=active?cream:'#a2c3c7';
 ctx.font='700 '+(r*1.29)+'px "DM Sans", sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
 ctx.fillText(text,x,y+.65)
};
// Touch targets overlap on short screens even when the painted stands don't.
// Split only their shared edge by nearest center; hit testing/keyboard stay native.
export function padMask(i,points,size){
 const a=points[i],h=size/2;let boundary;
 for(const b of points){
  const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;
  if(d===0||d>=size*size)continue;
  boundary??=[[-h,-h],[h,-h],[h,h],[-h,h]];
  // Layout and raster rounding can otherwise leave a subpixel dead
  // strip between the two independently clipped native buttons.
  const seam=.42*Math.sqrt(d);
  const next=[],side=p=>dx*p[0]+dy*p[1]-d/2-seam;
  let u=boundary.at(-1),before=side(u);
  for(const v of boundary){
   const after=side(v);
   if((before<=0)!==(after<=0)){
    const t=before/(before-after);
    next.push([u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])])
   }
   if(after<=0)next.push(v);
   u=v;before=after
  }
  boundary=next
 }
 return boundary?'polygon('+boundary.map(p=>p.map(v=>(v+h).toFixed(3)+'px').join(' ')).join(',')+')':''
}
function laneCurve(r){
 const d=new Path2D();
 for(let i=0;i<=r.length;i+=4)d.lineTo(r.samples[i].x,r.samples[i].y);
 const p=r.samples.at(-1);d.lineTo(p.x,p.y);
 return d
}
function drape(ctx,img,l,dx,dy,col){
 const {grad,line,oval,at,poly}=brush(ctx),h=l.height||HEIGHT,w=WIDTH;
 const x=-dx-3,y=-dy-3,W=w-2*x,H=h-2*y;
 // Blur the margins so they never resemble extra pads.
 const tone=layer();tone.width=11;tone.height=14;
 const g=tone.getContext('2d');
 g.imageSmoothingQuality='high';g.drawImage(img,0,0,tone.width,tone.height);
 ctx.save();ctx.globalAlpha=.29;ctx.drawImage(tone,x,y,W,H);ctx.restore();
 ctx.fillStyle=grad(x,y,x,H,'#02374530','#00122823','#000d1c78');ctx.fillRect(x,y,W,H);
 ctx.save();ctx.translate(x,y);grain(ctx,W,H,.038);ctx.restore();
 // Hand-engraved soundings around the quiet margins.
 const margin=(cx,cy,a,ext,cross,turn)=>{
  at(cx,cy,1,()=>{
   for(let n=11;n<ext;n+=13.4){
     const d=new Path2D();d.moveTo(n,-15);
     for(let i=0;i<=cross+28;i+=3.8){
       const z=.13*n+.017*i+turn,wide=Math.min(n*.33,26);
       d.lineTo(n+wide*(.6*Math.sin(z)+.33*Math.cos(.73*z+i*.006)),i)
     }
     line(d,n>65?'#9bded71a':'#a3d7d411',.77)
   }
   ctx.fillStyle=grad(0,0,Math.min(ext,63),0,'#000f1cbb',col+'08');
   ctx.fillRect(0,-2,Math.min(ext,63),cross+4);
   if(ext>43){
     const rim=Math.min(ext*.24,20);
     line('M'+rim+' -2V'+(cross+4),'#d6ca9530',.9);
     for(let i=31;i<cross;i+=22)line('M'+rim+' '+i+'h'+(i%5===1?6:2.5),'#ffe8ae4a',1)
   }
   if(ext<119)return;
   // Compass petals are large and faint. They cannot be mistaken for a pad.
   at(ext*.65,cross*turn,.76,()=>{
    oval(0,0,88,88,null,'#e5cf9028',1.2);oval(0,0,81,81,null,'#dff1d41b',1);
    for(let j=0;j<32;j++){
      if(j%4===0) {
       const len=j%8?52:112;
       poly([0,0,-8,-9,0,-len,8,-9],'#d0fffb0b','#eccb8e39',.9);
       poly([0,0,0,-len,8,-9],'#ecd9941f');
      }
      line('M0 -78L0 -'+(j%4?84:96),'#e5cf9033',.85);
      ctx.rotate(tau/32)
    }
   },-a-.14)
  },a)
 };
 if(dx>8){margin(w,0,0,dx,h,.71);margin(0,h,Math.PI,dx,h,.72)}
 if(dy>8){margin(0,0,-Math.PI/2,dy,w,.42);margin(w,h,Math.PI/2,dy,w,.42)}
}
// Read only the last source row, then diffuse its palette without copying
// any rock, coral or crystal shape from the painting into the apron.
export function coastApronPixels(edge,out,w,h,tone){
 const sums=new Int32Array(3*(w+1));
 for(let x=0;x<w;x++)for(let c=0;c<3;c++)sums[3*x+3+c]=sums[3*x+c]+edge[4*x+c];
 const broad=new Uint8ClampedArray(w*3),radius=Math.round(w*.14);
 for(let x=0;x<w;x++){
  const left=Math.max(0,x-radius),right=Math.min(w,x+radius+1);
  for(let c=0;c<3;c++)broad[3*x+c]=(sums[3*right+c]-sums[3*left+c])/(right-left)
 }
 for(let y=0;y<h;y++){
  const t=y/(h-1),fade=(1-t)**2,edgeWeight=(1-t)**7;
  for(let x=0;x<w;x++){
   const i=4*(y*w+x);
   for(let c=0;c<3;c++){
    const shore=broad[3*x+c]+(edge[4*x+c]-broad[3*x+c])*edgeWeight;
    out[i+c]=tone[c]+(shore-tone[c])*fade
   }
   out[i+3]=255
  }
 }
}
const aprons=new WeakMap();
function quietApron(ctx,img,w,h,below,col){
 let tile=aprons.get(img);
 if(tile?.epoch!==rasterEpoch){
  const c=layer(),iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  c.width=Math.min(iw,640);c.height=32;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingQuality='high';
  g.drawImage(img,0,ih-1,iw,1,0,0,c.width,1);
  const edge=g.getImageData(0,0,c.width,1).data;
  const wash=g.createImageData(c.width,c.height);
  const tone=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16));
  coastApronPixels(edge,wash.data,c.width,c.height,tone);
  g.putImageData(wash,0,0);
  tile={epoch:rasterEpoch,canvas:c};aprons.set(img,tile)
 }
 // The end of the wash is the same color as the solid canvas under it.
 // Nothing in the mapped painting or its camera is moved or redrawn here.
 ctx.drawImage(tile.canvas,0,h,w,Math.min(below,89))
}
function bottom(ctx,img,l,dx,dy,below=dy){
 const w=WIDTH,h=l.height||HEIGHT;
 // Extend the water color across aspect-ratio gutters. The playable center
 // retains the native proportions of the selected painting.
 ctx.save();
 const col=['#063a41','#061b33','#052433','#061331'][l.region];
 ctx.fillStyle=col;ctx.fillRect(-dx-2,-dy-2,w+2*dx+4,h+dy+below+4);
 if(img){
  if(dx>0||dy>0)drape(ctx,img,l,dx,Math.max(0,dy),col);
  if(l.id===23&&dx>0){
   const rim=Math.min(dx,16),pw=img.naturalWidth||img.width,ph=img.naturalHeight||img.height;
   const sw=pw*rim/w;
   for(const edge of [0,w]){
    const outside=edge===0?-rim:0;
    ctx.save();ctx.translate(edge,0);
    // Extend only the thin no-pad source margin. Fade in the normal
    // sea-gutter color farther out; preserve every interior map pixel.
    ctx.scale(-1,1);
    ctx.drawImage(img,edge===0?0:pw-sw,0,sw,ph,edge===0?0:-rim,0,rim,h);
    ctx.restore();
    const wash=ctx.createLinearGradient(edge,0,edge+(edge===0?-rim:rim),0);
    wash.addColorStop(0,col+'00');wash.addColorStop(.55,col+'4d');wash.addColorStop(1,col);
    ctx.fillStyle=wash;ctx.fillRect(edge+outside,0,rim,h)
   }
  }
  if(l.transform)paintRegistered(ctx,img,w,l.transform);else ctx.drawImage(img,0,0,w,h);
  if(l.portrait&&below>0)quietApron(ctx,img,w,h,below,col);
  const {grad,rect}=brush(ctx);
  if(dx>3&&l.id!==23){
   rect(-Math.min(dx,29),0,Math.min(dx,29),h,grad(-Math.min(dx,29),0,0,0,col+'00',col+'a4'));
   rect(w,0,Math.min(dx,29),h,grad(w,0,w+Math.min(dx,29),0,col+'a4',col+'00'))
  }
  if(l.id!==23&&!l.portrait){ctx.strokeStyle='#ffdc8e54';ctx.lineWidth=1;ctx.strokeRect(0,0,w,h)}
 }
 ctx.restore()
}
// Draw each shared contrast reach once, outside the registered architecture.
export function coastContrast(ctx,l,lanes,gates,last){
 const bounds=new Path2D();
 bounds.rect(-48,-48,WIDTH+96,(l.height||HEIGHT)+96);
 ctx.save();
 for(const g of gates)for(const piece of g.pieces){
  // Intersect exclusions individually: overlapping bell pieces stay
  // protected rather than toggling back on through even-odd parity.
  const open=new Path2D();
  open.addPath(bounds);open.addPath(piece);
  ctx.clip(open,'evenodd')
 }
 const all=new Path2D(),active=new Path2D();
  for(const [i,r] of l.routes.entries()){
   // Flat cap ends at the real contact; the shared masks protect solid art.
   const path=laneCurve(r);all.addPath(path);
   if(lanes.includes(i))active.addPath(path)
  }
  ctx.lineCap='butt';ctx.lineJoin='round';ctx.lineWidth=34;
  ctx.strokeStyle='#00202d75';ctx.stroke(all);
  if(lanes.length){
   ctx.lineWidth=2;ctx.strokeStyle='#fbfce478';
   ctx.setLineDash([3,6]);ctx.stroke(active);ctx.setLineDash([])
  }
 ctx.lineCap='round';last?.();
 ctx.restore()
}

// Keep the released ordinary stroke path. An 11-unit shoulder covers the
// rotating chevron, shadow, and raster edge beyond every authored Bell piece.
export function coastBellTargets(l,lanes,gates){
 return gates.filter(g=>lanes.some(i=>{
  const r=l.routes[i];
  for(let u=52;u<r.length-18;u+=111){
   const p=r.samples[u];
   if(Math.abs(p.x-g.x)<32*g.sx+11&&Math.abs(p.y-g.y)<32*g.sy+11)return true
  }
 }))
}
function channel(ctx,l,lanes,contrast,gates){
 const {line,at}=brush(ctx);
 const protectedCoast=l.portrait&&gates.length;
 const accents=()=>l.routes.forEach((route,i)=>{
   const active=lanes.includes(i);
   if(contrast&&!protectedCoast){
    const d=laneCurve(route);
    line(d,'#00202d75',34);
    if(active){ctx.setLineDash([3,6]);line(d,'#fbfce478',2);ctx.setLineDash([])}
   }
   if(l.reefTrial&&!contrast&&active){
    // Let the clear channel carry the eye. No line crosses the painted banks.
    const d=laneCurve(route);
    line(d,'#01293b1a',22);
    line(d,'#03283913',14)
   }
   if(active&&!l.reefTrial){
    for(let u=52;u<route.length-18;u+=111){
     const p=route.samples[u];
     at(p.x,p.y,.87,()=>{line('M-5 -5L1 0L-5 5','#001d2f66',3.3);line('M-5 -5L1 0L-5 5',contrast?'#fcfbcf':'#e3ffff8a',1.69)},p.heading)
    }
   }
 });
 if(protectedCoast&&contrast)coastContrast(ctx,l,lanes,gates,accents);
 else{
  const bare=protectedCoast&&coastBellTargets(l,lanes,gates);
  if(bare?.length)liftPorts(ctx.canvas,bare,true);
  accents();
  if(bare?.length){
   ctx.save();ctx.resetTransform();ctx.imageSmoothingEnabled=false;
   for(const p of bare)if(p.face)ctx.drawImage(p.face,p.left,p.top);
   ctx.restore()
  }
 }
 l.routes.forEach((_,i)=>gateLetter(ctx,l,i,lanes.includes(i)))
}
function gateBadgePoint(l,i){
 const p=l.routes[i].samples[12],gate=l.reefTrial?p.x+(i===0?-32:32):p.x;
 return {x:Math.max(12,Math.min(408,gate)),y:Math.max(12,p.y)}
}
function gateLetter(ctx,l,i,active,front=false){
 const {x,y}=gateBadgePoint(l,i);mark(ctx,'ABC'[i],x,y,10.6,active,front)
}
export function occupiedGate(l,i,active){
 const p=gateBadgePoint(l,i);
 return active.some(([e,q])=>Math.hypot(q.x-p.x,q.y-p.y)<=(beasts[e.kind]?.size||10)+14)
}
// Move the completed picture, not its scale or lane geometry. When the
// circle cannot fit in the free viewport, prefer its center and as much
// of both arcs as fit. Negative offset is strictly a temporary crop.
export function placementShift(center,range,visible){
 if(!(visible>50))return 0;
 const clearance=Math.min(Math.max(28,range+9),visible*.49);
 return -Math.ceil(Math.min(Math.max(0,center-24),Math.max(0,center+clearance-visible)))
}

// Tiny painted fans. A few slender branches sway independently about
// their actual roots. The coral is inside the reef and behind every actor.
const fans=new Map();
function fan(k) {
 if(fans.has(k))return fans.get(k);
 const src=layer();src.width=128;src.height=188;
 const c=src.getContext('2d');c.scale(2,2);c.translate(31,92);
 const {line,oval,grad}=brush(c),random=rng(7112+k*643);
 const colors=[['#691c51','#d25c73','#ffad79','#ffeeae'],['#401e66','#8954a6','#e789b6','#ffceb5'],['#382c70','#7c5cbd','#be97f5','#ffe1c1']][k%3];
 function b(x,y,a,length,r,div){
   const endX=x+Math.sin(a)*length,endY=y-Math.cos(a)*length;
   const g=grad(x,y,endX,endY,colors[Math.min(2,3-div)],colors[Math.min(3,4-div)]);
   const cx=x+Math.sin(a-.37)*length*.58,cy=y-Math.cos(a-.37)*length*.52;
   const d='M'+x+' '+y+' Q'+cx+' '+cy+' '+endX+' '+endY;
   line(d,'#361541bd',r+.94);line(d,g,r);
   c.save();c.translate(-r*.16,-r*.08);line(d,'#fff0ba91',Math.max(r*.16,.38));c.restore();
   if(div){
    b(endX,endY,a*.61+.32*random()-.13,length*.7,r*.75,div-1);
    b(endX,endY,a*.53-(random()*.43+.44),length*.59,r*.59,div-1);
    if(div>1)b(endX,endY,a*.42+.57+random()*.39,length*.68,r*.65,div-1)
   }else{
    oval(endX,endY,r*.78,r*1.04,colors[2],'#74154182',.46,a);
    oval(endX-.35,endY-.47,r*.46,r*.67,colors[3],null,0,a)
   }
 }
 b(0,0,.16*random(),28+random()*3,6.4,3);
 fans.set(k,src);return src
}
// Shoals occupy shaded negative space beyond the painted channels. No
// creature in these groups has a status bar, attack pulse or luminous eye.
const reefFringe={
 // Keep the arch and the nursery’s outside bend clear in motion.
 arch:[[14,214,1,.36,0],[407,219,-1,.37,1],[205,430,1,.32,2]],
 nursery:[[11,228,1,.34,1],[412,133,-1,.34,2],[23,411,1,.31,0],[209,525,-1,.26,2]],
 lace:[[7,190,1,.42,1],[417,203,-1,.48,0],[10,545,1,.48,0],[407,520,-1,.46,2],[147,597,1,.31,1],[276,599,-1,.27,2]],
 spiral:[[4,139,1,.40,0],[7,444,1,.41,1],[414,445,-1,.33,0],[312,193,-1,.26,2]],
 sisters:[[4,56,1,.43,0],[6,262,1,.43,2],[10,443,1,.5,1],[409,444,-1,.45,0],[206,445,1,.29,1]],
 pearl:[[7,211,1,.34,2],[415,230,-1,.4,0],[4,444,1,.32,1],[416,445,-1,.25,2],[264,159,-1,.23,1]]
};
const shadePockets={arch:[151,396,117],nursery:[29,385,36],lace:[143,606,130],spiral:[7,413,38],sisters:[3,418,68],pearl:[7,193,31]};
function underwater(ctx,t,id,transform){
 const {at,path,line}=brush(ctx);
 // No fringe data means open water. Keep light shafts and plankton,
 // never copy a different map's coral or fish onto a playable lane.
 const places=Object.hasOwn(reefFringe,id)?reefFringe[id]:[];
 for(const [x,y,dir,size,k] of places){
  for(let j=0;j<3;j++){
   const a=Math.sin(t*.89+x*.05+j*.62)*.106+.22+j*.39;
   at(x+dir*j*1.9,transform?.y(y)??y,size*dir,()=>{
     ctx.globalAlpha=j===1?.81:.62;ctx.drawImage(fan(k+j*3),-31,-92,64,94)
   },a*dir,size)
  }
 }
 if(!Object.hasOwn(shadePockets,id))return;
 const [left,top,width]=shadePockets[id];
 for(let i=0;i<(width>90?5:3);i++){
  const u=(t*(7.65+i*.12)+i*12)%width;
  const y=top+i*4.4+Math.cos(t*.71+i)*4;
  at(left+u,transform?.y(y)??y,.41+i*.02,()=>{
   ctx.globalAlpha=.23*Math.min(1,u/15,(width-u)/15);
   path('M-9 0Q-1 -8 11 0Q-1 7 -9 0L-16 -5L-15 5Z','#06294d');
   line('M-6 -2Q2 -6 9 -1','#dcf1ec',1.56)
  },.14*Math.sin(t+i))
 }
}
function living(ctx,l,t){
 const {line,oval,path,at,grad,poly}=brush(ctx),h=l.height||450;
 const reef=l.region===2,under=reef||l.region===3;
 ctx.save();
 if(under){
  const light=grad(0,0,0,h*.43,'#fff8c926','#c4f1fc0c','#c4ffff00');
  const shafts=new Path2D();
  for(let j=0;j<5;j++){
    const x=87+66*j+Math.sin(t*.59)*13;
    shafts.moveTo(x,-2);shafts.lineTo(x+5+j%3*12,-2);
    shafts.lineTo(x-74,h*.43);shafts.lineTo(x-102-j%2*10,h*.43);shafts.closePath()
  }
  ctx.fillStyle=light;ctx.fill(shafts)
 }
 // Use ordinary alpha for both the shafts and the plankton.
 for(let i=0;i<38;i++){
  const x=i*141.18%410+5+3.65*Math.sin(t*.66+i*2.11);
  const y=under?h-((i*341.37+t*(6+i%7*1.8))%h):i*170.42%h;
  const a=.37+.32*Math.sin(t*1.24+i*76.8);
  ctx.globalAlpha=a*(l.reefTrial?.34:.62);
  if(i%9===4&&under){oval(x,y,1.5,1.5,null,'#8ce6f7',.68);oval(x-.45,y-.6,.67,.67,'#fffddc')}
  else if(!under||i%6===2)sparkle(ctx,x,y,1.35+i%3*.62,'#fffbd8');
  else oval(x,y,.67,.72,'#baf6fc')
 }
 ctx.restore();
 if(reef)underwater(ctx,t,l.scene?.fringe,l.transform);
 if(l.region===1){
  // Breakers skim the offshore pontoons in time with an unhurried swell.
  const wake=new Path2D();
  for(const p of l.pads){
    const a=t*.72+p.x*.046+p.y*.025;
    for(const j of [0,1]){
      const side=j?1:-1,x=p.x+side*(15+5*Math.sin(a+j)),y=p.y+23+1.9*Math.sin(a*1.42);
      wake.moveTo(x-side*7,y+1.8);wake.quadraticCurveTo(x,y+1,x+side*7,y-3.5)
    }
  }
  line(wake,'#cffbff7a',1.11)
 }
}
export function preview(game,sel){
 const i=sel.index,owned=game.s.towers[i],type=owned?.type||sel.type;
 if(i==null||!type)return null;
 const t=owned||{type,grade:0,link:sel.link??null,azimuth:sel.azimuth};
 const aim=game.bearing(i,t);
 return {i,t,owned,type,aim,legal:type==='keel'?(!!owned||keelBuy(game,i)):!directed.includes(type)||!!aim,options:game.options(i,t)}
}
function loomTether(ctx,g,i,t,target,selected=false,legalPosts=[]) {
 const p=g.level.pads[i],tone=gear.loom.color,{oval,poly,at,line}=brush(ctx);
 ctx.save();
 if(selected){
   ctx.setLineDash([3,3]);
   for(const q of legalPosts)if(q.key!==target?.key){
     const {x,y}=q.end;oval(x,y,17,17,null,ink,3.4);oval(x,y,17,17,null,tone,1.75)
   }
 }
 ctx.setLineDash([]);
 if(target){
   const {end}=target,wire=[p.x,p.y,end.x,end.y];
   if(selected){oval(end.x,end.y,19,19,null,ink,3.4);oval(end.x,end.y,19,19,null,cream,1.75)}
   poly(wire,null,'#061830cf',selected?4.4:3.4,false);
   poly(wire,null,tone,selected?2.1:1.3,false);
   if(!selected)for(const m of loomContacts(g.level,target,stats(t).strands)){
     if(m.kind==='follow')oval(m.x,m.y,4.7,4.7,ink,'#a5f3ec',1.35);
     else sparkle(ctx,m.x,m.y,4.6,cream)
   }
 }else if(selected)at(p.x,p.y,1,()=>line('M-14 -14L14 14M-14 14L14 -14','#ff8766',4));
 ctx.restore()
}
function keelLine(r,start,end){
 const stroke=new Path2D(),a=sampleChannel(r,start),b=sampleChannel(r,end);
 stroke.moveTo(a.x,a.y);
 for(let n=start+4;n<end;n+=4){const p=sampleChannel(r,n);stroke.lineTo(p.x,p.y)}
 stroke.lineTo(b.x,b.y);
 return stroke
}
function keelHeading(route,d){
 const a=sampleChannel(route,d-5),b=sampleChannel(route,d+5);
 return Math.atan2(b.y-a.y,b.x-a.x)
}
const keelGuide=new WeakMap();
function keelMarks(r,q){
 let m=keelGuide.get(q);
 if(!m){
   const {start,end}=q;
   m={path:keelLine(r,start,end),start:sampleChannel(r,start+8),
    arrows:[.50,.84].map(k=>{const d=start+k*(end-start);return {...sampleChannel(r,d),heading:keelHeading(r,d)}})};
   keelGuide.set(q,m)
 }
 return m
}
function keelWake(ctx,r,start,end,grade,contrast){
 if(end<=start)return;
 const stroke=keelLine(r,start,end),b=sampleChannel(r,end),{line,at,path,grad,oval}=brush(ctx);
 const heavy=grade>1&&grade%2,max=grade>=4;
 const glint=contrast?'#fff7ce':heavy?'#ffedba':'#eafffc',deep='#12384c';
 // The finial's visible weight is a wake style, never an added strike.
 if(max){line(stroke,heavy?'#a8cfe636':'#4ddfe944',heavy?26:22);line(stroke,heavy?'#b2d5e67c':'#5adbe8a0',heavy?16:12)}
 line(stroke,heavy?'#9797c883':'#7ce6f0a0',max?(heavy?13:8.3):heavy?9.4:grade?6.6:5.4);
 line(stroke,glint,heavy?2:1.25);
 at(b.x,b.y,max?1.32:1,()=>{
  // The curled lip opens only as the real crest travels away from its gate.
  if(max)ctx.scale(Math.min(1,(end-start)/42),1);
  const hull=max?heavy?
   'M-24-14Q-20-23-12-18Q2-16 1-6Q3-2 1 0Q3 2 1 6Q2 16-12 18Q-20 23-24 14Q-15 8-17 0Q-15-8-24-14Z':
   'M-29-12Q-16-13-8-5Q-2-4 1 0Q-2 4-8 5Q-16 13-29 12Q-17 4-19 0Q-17-4-29-12Z':
   heavy?'M-21 -13Q-6 -17 -2 -9Q4 -4 0 0Q4 4 -2 9Q-6 17 -21 13L-16 0Z':
   'M-23 -9Q-10 -12 1 0Q-10 12 -23 9L-14 0Z';
  if(max){
   // Compact painterly crest at the real travelling hit cursor; the wake
   // extends only over the existing sampled tail, never across a whole lane.
   paintFX(ctx,'crest','water',-13,0,29,heavy?25:17,0,.98);
   if(heavy)paintFX(ctx,'crest','gold',-10,0,23,23,0,.73);
   else paintFX(ctx,'plume','water',-21,0,21,10,0,.78);
   const water=heavy?'M-28 -14Q-32 -23 -20 -20Q-9 -21 -3 -13Q0 -8 1 0Q3 8 -4 14Q-8 21 -21 19Q-30 23 -28 13Q-19 6 -16 0Q-19 -6 -28 -14Z':'M-34 -10Q-24 -17 -14 -8Q-7 -4 1 0Q-7 4 -14 8Q-24 17 -34 10Q-22 3 -18 0Q-22 -3 -34 -10Z';
   path(water,grad(-34,0,1,0,'#185a7410','#169fb922','#49d9e23e',heavy?'#ffe29b55':'#c2fffb55'));
   const curl=heavy?'M-27 -15C-17 -23 -5 -13 -2 -7Q2 0 -2 7C-5 13 -17 23 -27 15M-22 -10Q-13 -17 -7 -10M-22 10Q-13 17 -7 10':'M-34 -10Q-24 -14 -16 -7T1 0M-34 10Q-24 14 -16 7T1 0';
   line(curl,heavy?'#e9ae6360':'#a4f9f460',3.8);line(curl,glint+'b8',1.4);
   const z=new Path2D();for(let j=0;j<11;j++){const y=(j%2?1:-1)*(3+(j*7%12)),x=-7-(j*11%24);z.moveTo(x,y);z.quadraticCurveTo(x-3,y+(j%2?3:-3),x-5,y*.92)}line(z,'#f2ffffc8',1.36);
   for(let j=0;j<8;j++){const y=(j%2?1:-1)*(9+j%4*(heavy?2.7:1.45)),x=-7-(j*9%25);oval(x,y,1.30,.87,glint)}
  }else {const n=[.65,.82,1,1][grade]||1;paintFX(ctx,'crest','water',-11,0,20*n,(heavy?17:13)*n,0,.86);if(heavy)paintFX(ctx,'crest','gold',-9,0,18*n,15*n,0,.58);path(hull,grad(-23,0,1,0,'#49aac01a',heavy?'#ad99cb55':'#95e4e94e',glint+'81'),deep,1.1)}
  if(!max)line(heavy?'M-16 -12Q-3 -14 1 0Q-3 14 -16 12':'M-17 -8Q-8 -8 1 0Q-8 8 -17 8',glint,2);
  if(max){
   const foam=heavy?'M-24-16Q-15-21-12-14Q-10-10-17-9M-24 16Q-15 21-12 14Q-10 10-17 9':
    'M-29-11Q-18-12-6-4M-29 11Q-18 12-6 4';
   line(foam,contrast?glint:heavy?'#ffd18e88':'#95fff088',1.3)
  }
  if(grade)for(const side of [-1,1]){
    oval(-13,side*(heavy?13:9),2.25,1.45,glint);
    if(grade>1)line(heavy?'M-21 '+side*10+'l-5 '+side*4:'M-21 '+side*4+'q-5 '+side*2+' -10 '+side*2,glint,max?2:1.25)
  }
 },keelHeading(r,end));
}
function keelPreview(ctx,g,{i,t,legal}){
 const p=g.level.pads[i],{at,line}=brush(ctx);
 if(!legal)return at(p.x,p.y,1,()=>line('M-14 -14L14 14M-14 14L14 -14','#ff8766',4));
 keelOutlets(g,i,t).forEach((q,j)=>{
  const {path,start,arrows}=keelMarks(g.level.routes[q.lane],q);
  line(path,'#102437',8);line(path,'#64bcb8',5);line(path,'#edfff4',1.35);
  for(const {x,y,heading}of arrows)at(x,y,1,()=>{
    const tip='M-6 -6L3 0L-6 6';
    line(tip,'#102437',5.35);line(tip,'#edfff4',2.6)
  },heading);
  mark(ctx,String(j+1),start.x,start.y,9);
 })
}
function showReach(ctx,g,sel,info){
 const {i,t,type,aim,legal}=info;
 if(type==='keel')return keelPreview(ctx,g,info);
 if(type==='loom'){
  const q=loomRenderQuote(g,i,t,sel.loomDraft);
  return q?drawCustomLoom(ctx,g,i,q):loomTether(ctx,g,i,t,aim,true,info.options);
 }
 const center=g.level.pads[i],s=stats(t),r=reach(g.level,s);
 const {oval,path,line,at,poly}=brush(ctx),tone=legal?gear[type].color:'#ff8766';
 ctx.save();
 oval(center.x,center.y,r,r,tone+'20','#052137ae',3.2);
 ctx.setLineDash([5.7,4]);oval(center.x,center.y,r,r,null,cream,1.58);ctx.setLineDash([]);
 const autonomous=autoRam(g,t);
 if(autonomous||!directed.includes(type)&&!linked.includes(type))for(const id of g.wave.lanes){
    let last=false,d=new Path2D();
    for(const p of g.level.routes[id].samples){
     if(distance(p,center)>r){last=false;continue}
     if(!last)d.moveTo(p.x,p.y);else d.lineTo(p.x,p.y);
     last=true
    }
    line(d,tone+'72',9);line(d,cream,1.5)
 }
 if(!legal){
  at(center.x,center.y,1,()=>line('M-14 -14L14 14M-14 14L14 -14',tone,4))
 }else if(aim&&!autonomous){
  const a=Math.atan2(aim.end.y-center.y,aim.end.x-center.x);
  const length=type==='ram'?r:distance(center,aim.end);
  at(center.x,center.y,1,()=>{
    if(type==='ram'){
      const w=s.width;poly([0,-w,length,-w,length,w,0,w],tone+'1f',tone+'ac',1.2)
    }
    line('M0 0H'+length,ink,4.3);line('M0 0H'+length,tone,2.2);
    at(Math.max(19,length-14),0,1,()=>path('M-7 -6L3 0L-7 6Z',cream,ink,1))
  },a);
  if(type!=='ram')oval(aim.end.x,aim.end.y,14,14,null,tone,2.25);
  for(const p of aim.crossings||[])mark(ctx,'×',p.x,p.y,8.4);
  if(type==='urchin'){
   for(let j=0;j<s.spots;j++){
    const p=sampleChannel(g.level.routes[aim.lane],aim.d+21*(j-(s.spots-1)/2));
    urchin(ctx,p.x,p.y,6.45,t.grade)
   }
  }
  if(type==='buoy'&&g.s.towers[aim.key]){
   let d=reach(g.level,stats(g.s.towers[aim.key]))*(s.reach||1);
   ctx.setLineDash([2,5]);oval(center.x,center.y,d,d,null,tone,2.75)
  }
 }
 ctx.restore()
}

function drawingTethers(ctx,g,selected){
 const {oval,poly}=brush(ctx),l=g.level;
 ctx.save();
 for(let i=0;i<l.pads.length;i++){
   const t=g.s.towers[i];if(!t)continue;
   const p=l.pads[i];
   if(t.type==='urchin'){
    for(const m of t.traps){
     const q=sampleChannel(l.routes[m.lane],m.d);
     if(m.armed)urchin(ctx,q.x,q.y,t.grade===4?7.8:6.7,t.grade);
     else oval(q.x,q.y,3,2,'#18263665','#ffd59782',1)
    }
   }else if(t.type==='loom'){
    if(selected!==i){
     const q=loomRenderQuote(g,i,t);
     if(q)drawCustomLoom(ctx,g,i,q);else loomTether(ctx,g,i,t,g.bearing(i,t))
    }
   }else if(linked.includes(t.type)){
    const q=g.bearing(i,t);if(!q)continue;
    ctx.setLineDash([2,5]);
    poly([p.x,p.y,q.end.x,q.end.y],null,'#0618308f',2.3,false);
    poly([p.x,p.y,q.end.x,q.end.y],null,t.window?'#c6ffdd':'#eee0a899',1.12,false);
    ctx.setLineDash([]);
   }
 }
 ctx.restore()
}
export class Board {
 constructor(canvas,holder){
  this.canvas=canvas;this.holder=holder;this.ctx=canvas.getContext('2d',{alpha:false});
  this.motion=true;this.contrast=false;this.selection={};this.effects=[];this.ready=false;
  this.clock=0;this.age=0;this.alpha=1;this.releases=0;this.maxFX=0;
 }
 bind(game){
  this.base=layer();fans.clear();warmFX();
  this.game=game;this.placementTray=null;this.ports=gatesFor(game.level);this.bellSkin=currentBell();this.ready=false;this.effects.length=0;this.bg=null;
  this.age=0;this.clock=0;this.onLoading?.(true);
  this.swim=new SwimLayer((lane,d)=>sampleChannel(game.level.routes[lane],d),{
   maxOffset:(lane,d,r)=>{
     if(!game.level.reefTrial)return Math.min(5.1,Math.max(0,19-r));
     // The two bends pass either side of the coral shelf. A shoal can
     // fan out in open water but must file through the narrowest neck.
     const y=sampleChannel(game.level.routes[lane],d).y;
     const room=lane?Math.min(18,12+Math.abs(y-375)*.09,13+Math.abs(y-505)*.12):
       Math.min(18,14+Math.abs(y-198)*.1,13+Math.abs(y-340)*.13);
     return Math.max(0,Math.min(4.3,room-r))
   },gaps:30,look:13,rate:6
  });
  this.slots=game.level.pads.map((_,i)=>({foot:footprint(game.level,i),target:defaultAim(game.level,i),head:null}));
  this.side=game.level.routes.map(r=>r.samples[24].x>210?-1:1);this.ready=false;this.alpha=1;
  this.sync(true);this.restoreFlights();
  this.resize();
  const current=()=>this.loading===task&&game===this.game;
  const task=this.loading=Promise.all([ground(game.level),actors(),loadRam(game.level)]).then(([img])=>{
    if(!current())return;
    this.bg=img||survey(game.level);this.resize();
    if(this.ctx.isContextLost?.())throw Error();
    checkPaint(this.base);checkPaint(this.canvas);
    this.onLoading?.(false)
  }).catch(()=>{
    if(current()){this.bg=null;this.onError?.()}
  });
  if(!game.side){
    const late=new Set(game.level.waves.flatMap(w=>w.queue.map(e=>e.kind)).filter(isLateBoss));
    if(!game.level.fixture&&(game.s.free||game.level.waves.length>11))late.add('keel').add('keelMax');
    Promise.all([...late].map(k=>loadLate(k))).then(()=>{if(current())this.draw()})
  }
 }
 sync(reset=false,dt=1/HZ){
  this.swim.sync(this.game.s.enemies.map(e=>({id:e.id,lane:e.lane,distance:e.d,radius:beasts[e.kind].size})),dt,reset);
  if(reset){this.alpha=1;this.effects.length=0;for(const slot of this.slots)slot.head=null}
  this.bindHeads();
  if(this.motion&&this.game.s.mode==='sail'){
   for(const [i,slot] of this.slots.entries()){
    const h=slot.head;
    if(!h||h.pulse>.006||h.queue.some(x=>x.event))continue;
    if(!this.game.level.reefTrial&&!directShot(h.type))continue;
    const lead=carriageLead(this.game,i,this.game.s.towers[i]);
    if(lead)h.steer(lead)
   }
  }
 }
 restoreFlights(){
  // Rebuild in-flight shots at their current age without replaying audio or damage.
  const g=this.game;
  this.effects=this.effects.filter(e=>!e.airborne);
  for(const f of g.s.flights){
    const home=this.slots[f.index],slot=f.relay==null?home:this.slots[f.relay];
    const type=f.relay==null?f.type:'buoy',grade=f.relay==null?f.grade:f.relayGrade??g.s.towers[f.relay]?.grade??0;
    const pose=project(slot.foot,type,direction(slot.foot,type,f.meet||f.end),grade);
    const left=f.due-g.s.tick;
    if(slot.head?.type===type&&(f.relay==null?slot.head.uid===f.uid:slot.head.uid===f.relayUid)){
      slot.head.yaw=pose.yaw;
      if(f.type==='ram')slot.head.charge=left/HZ
    }
    if(f.type==='ram')continue;
    const duration=f.type==='bomb'?19:gear.hook.levels[f.grade].trip*2;
    const elapsed=duration-left-(f.type==='hook'&&!f.back?duration/2:0);
    enqueue(this.effects,{kind:'shot',airborne:true,type:f.type,index:f.index,grade:f.grade,
      from:pose.tip,pose,targets:[{...f.end}],duration});
    this.effects.at(-1).age=Math.max(0,elapsed/HZ)
  }
 }
 bindHeads(){
  const g=this.game;
  for(let i=0;i<this.slots.length;i++){
    const slot=this.slots[i],t=g.s.towers[i];
    if(!t){slot.head=null;continue}
    if(slot.head?.uid===t.uid)continue;
    const end=g.bearing(i,t)?.end||slot.target;
    slot.head=new Head(slot.foot,t.type,direction(slot.foot,t.type,end),t.uid)
  }
 }
 turn(i,previewNow=false){
  if(autoRam(this.game,this.game.s.towers[i]))return;
  const slot=this.slots[i],end=this.game.bearing(i)?.end;
  if(slot.head&&end&&slot.head.charge<=0)slot.head.steer(end,!this.motion||previewNow&&!slot.head.queue.some(q=>q.event));
 }
 resize(){
  const {clientWidth:w,clientHeight:h}=this.canvas;
  if(!this.game||!w||!h)return;
  const l=this.game.level,height=l.height||HEIGHT;
  const ratio=Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(2600000/(w*h)));
  this.w=w;this.h=h;this.dpr=ratio;
  const parent=this.canvas.parentElement,portrait=parent.classList.contains('portraitBoard');
  const apron=l.id===23&&!l.portrait?16:0;
  let room=Infinity;
  if(portrait){
   const css=getComputedStyle(parent),safe=parseFloat(css.getPropertyValue('--coast-inset'))||0;
   // The compact full roster is 8–9px taller when more cards wrap.
   // Use the same protective bounds with it open or closed.
   const available=h-(w<=350?141:135)-safe;
   const deepest=Math.max(...l.pads.map(p=>p.y));
   room=Math.max(.25,Math.min(available/l.portrait.activeBottom,(available-22)/deepest));
  }
  this.zoom=Math.min(w/(WIDTH+apron*2),h/height,room);
  this.dx=(w-this.zoom*WIDTH)/2;this.baseDy=portrait?0:(h-this.zoom*height)/2;this.dy=this.baseDy+this.placementOffset();
  const styles=parent.parentElement.style,cap='--workshop-room';
  if(portrait){
   const bottom=Math.max(l.portrait.activeBottom*this.zoom,Math.max(...l.pads.map(p=>p.y))*this.zoom+22);
   const safe=parseFloat(getComputedStyle(parent).getPropertyValue('--coast-inset'))||0;
   const max=Math.floor(h-bottom-safe-11)+'px';
   if(styles.getPropertyValue(cap)!==max)styles.setProperty(cap,max);
  }else if(styles.getPropertyValue(cap))styles.removeProperty(cap);
  this.bottomApron=portrait?Math.max(0,(h-this.dy)/this.zoom-height):this.dy/this.zoom;
  // Canvas dimension setters clear the bitmap even when the value is unchanged.
  // Still recompute projections and repaint for scene changes and recovery.
  const backingWidth=Math.round(w*ratio),backingHeight=Math.round(h*ratio);
  for(const item of [this.canvas,this.base]){
   if(item.width!==backingWidth)item.width=backingWidth;
   if(item.height!==backingHeight)item.height=backingHeight
  }
  for(const slot of this.slots)slot.foot.scale=this.zoom*this.dpr;
  this.projectPads();
  this.ready=true;this.draw(0)
 }
 placementOffset(){
  const tray=this.placementTray,g=this.game,sel=this.selection;
  if(!tray||tray.hidden||tray.dataset.placing!=='true'||!this.canvas.parentElement.classList.contains('portraitBoard')||!g||sel.index==null||!sel.type||g.s.towers[sel.index])return 0;
  const p=g.level.pads[sel.index];if(!p)return 0;
  const r=this.canvas.getBoundingClientRect(),visible=Math.min(this.h,tray.getBoundingClientRect().top-r.top)-8;
  const radius=reach(g.level,stats({type:sel.type,grade:0}))*this.zoom;
  return placementShift(p.y*this.zoom,radius,visible)
 }
 framePlacement(tray){
  this.placementTray=tray;
  if(!this.ready)return;
  const dy=this.baseDy+this.placementOffset();if(this.dy===dy)return;
  this.dy=dy;
  this.bottomApron=this.canvas.parentElement.classList.contains('portraitBoard')?Math.max(0,(this.h-dy)/this.zoom-(this.game.level.height||HEIGHT)):dy/this.zoom;
  this.projectPads()
 }
 projectPads(){
  this.backgroundKey=null;
  const positions=this.game.level.pads.map(({x,y})=>({x:this.dx+x*this.zoom,y:this.dy+y*this.zoom}));
  const size=Math.max(44,this.zoom*54);
  positions.forEach(({x,y},i)=>{
    const el=this.holder.children[i];if(!el)return;
    el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+size+'px;height:'+size+'px;';
    const mask=padMask(i,positions,size);if(mask)el.style.clipPath=mask
  });
 }
 transform(ctx){
   ctx.setTransform(this.zoom*this.dpr,0,0,this.zoom*this.dpr,this.dx*this.dpr,this.dy*this.dpr);
   ctx.lineCap=ctx.lineJoin='round'
 }
 locate(x,y){
   const r=this.canvas.getBoundingClientRect();
   return {x:(x-r.left-this.dx)/this.zoom,y:(y-r.top-this.dy)/this.zoom}
 }
 fire=e=>{
   enqueue(this.effects,e);this.releases++;
   if(this.onRelease)this.onRelease(e)
 };
 emit(e){
  const g=this.game;
  if(e.kind==='crest'){
   const tower=g.s.towers[e.index],foot=this.slots[e.index]?.foot;
   if(tower&&foot){
     const point=keelMuzzle(foot,tower.grade,e.outlet,latePicture(keelArt(tower.grade)));
     enqueue(this.effects,{...e,...point,fresh:true});
   }
   return
  }
  if(e.kind==='leak'){
    const port=this.ports.find(p=>Math.hypot(e.x-p.end.x,e.y-p.end.y)<1);
    if(port){
      const prior=this.effects.find(f=>f.kind==='leak'&&f.port===port);
      if(prior){prior.age=Math.min(prior.age,.08);return}
      enqueue(this.effects,{...e,port});return
    }
  }
  if(['sail','retry'].includes(e.kind))this.sync(true);
  if(e.kind==='ring'){this.swim.sync(g.s.enemies.map(q=>({id:q.id,lane:q.lane,distance:q.d,radius:beasts[q.kind].size})),0)}
  if(['upgrade','build','sell'].includes(e.kind)){this.bindHeads();this.turn(e.index)}
  if(e.kind==='surge'&&!e.changes.length){
    const head=this.slots[e.index]?.head;
    if(head?.uid===e.uid){head.charge=0;if(!g.level.reefTrial)this.turn(e.index)}
    return
  }
  if(e.kind==='shot'||e.kind==='surge'){
   const relay=e.relay!=null;
   const slot=this.slots[relay?e.relay:e.index],head=slot.head;
   if(!head||!relay&&head.uid!==e.uid){
    // A projectile can land after the tower was sold. The replacement must
    // never swivel or recoil on the previous tower's event.
    if(e.kind==='surge'){
     const pose=project(slot.foot,e.type,direction(slot.foot,e.type,e.meet||e.end),e.grade);
     this.fire({...e,pose,from:pose.tip})
    }
    return
   }
   if(e.type==='shoal'&&e.from&&e.aim==null){
     this.fire(e);return
   }
   const frozen=e.kind==='surge'?{...e,targets:[{...(e.meet||e.end)}]}:relay?{...e,socketGrade:g.s.towers[e.relay]?.grade||0}:e;
   // These strikes resolve on this tick, before removals. Latch the real
   // heading and drain the turn now, including any pending Buoy link.
   if(directShot(e.type)){
     // One physical outlet can show only its latest pose after catch-up.
     // Earlier releases keep their contacts, without a second shaft.
     for(const f of this.effects){
       if(f.kind==='shot'&&directShot(f.type)&&f.pose.foot===slot.foot)f.spent=true
     }
     head.aim({...frozen,fresh:true},this.fire);
     head.advance(0,this.fire,true)
   }else head.aim(frozen,this.fire,!this.motion);
   if(e.kind==='surge'&&this.motion&&!g.level.reefTrial)this.turn(e.index);
  }else if(e.kind==='pop'){
    // Direct hits and removals use the same sampled route point. Give
    // only a matching pop the same first draw as the waiting strike.
    const fresh=this.effects.some(f=>f.fresh&&f.kind==='shot'&&f.targets.some(p=>samePoint(p,e)));
    enqueue(this.effects,{...e,fresh})
  }else enqueue(this.effects,e)
 }
 advance(dt){
  // A long frame at 3× must still present a new contact once.
  for(const e of this.effects){
    if(e.fresh)e.fresh=false;else e.age+=dt
  }
  this.effects=this.effects.filter(e=>e.age<e.ttl);
  for(const slot of this.slots)slot.head?.advance(dt,this.fire,!this.motion);
  this.maxFX=Math.max(this.maxFX,this.effects.length)
 }
 drawDirect(e,active){
  const ctx=this.ctx,{oval}=brush(ctx);
  const away=t=>!active.some(([fish,p])=>fish.id===t.id&&distance(p,t)<=beasts[fish.kind].size);
  // Latch a stationary fallback on first paint. If another salvo already
  // owns this outlet, show just the earlier points of contact.
  if(!e.marks){
    e.localOnly=e.spent;
    e.marks=e.localOnly?e.targets:e.targets.filter(away)
  }else if(!e.spent){
    // A swimmer can move or die between paints. Retire just its trail
    // without shifting a sibling onto a different rail or reviving a body.
    for(const t of e.targets)if(!e.marks.includes(t)&&away(t))(e.retired??=new Set()).add(t)
  }
  if(!e.spent&&e.retired?.size!==e.targets.length)gesture(ctx,e,this.game.level,this.motion,this.contrast);
  for(const t of e.marks){
    // No animated pop under Reduced Motion. The queue can also evict one.
    if(this.motion&&this.effects.some(f=>f.kind==='pop'&&samePoint(f,t)))continue;
    ctx.save();ctx.globalAlpha*=Math.min(1,(1-e.age/e.ttl)*2.8);
    if(e.localOnly)sparkle(ctx,t.x,t.y,4.2,cream);
    else{
      oval(t.x,t.y,5.6,4.2,null,ink,3);
      oval(t.x,t.y,5.6,4.2,null,cream,1.45)
    }
    ctx.restore()
  }
 }
 draw(dt=0,alpha=this.alpha,speed=1){
  if(!this.ready||!this.bg)return;
  const ctx=this.ctx,g=this.game,l=g.level,s=g.s;
  this.alpha=alpha;
  this.clock+=dt;this.age+=dt*speed;
  if(dt>0)this.advance(dt*speed);
  const time=this.motion?this.clock:0;
  const key=g.wave.lanes.join()+this.contrast;
  if(this.backgroundKey!==key){
   this.backgroundKey=key;
   const q=this.base.getContext('2d',{alpha:false});q.resetTransform();this.transform(q);
   bottom(q,this.bg,l,this.dx/this.zoom,this.dy/this.zoom,this.bottomApron);channel(q,l,g.wave.lanes,this.contrast,this.ports);
   if(this.bellSkin==='abyss-crown')crownInlay(q,this.ports,this.contrast);
   if(this.bellSkin==='keeper-bell')keeperInlay(q,this.ports,this.contrast);
   liftPorts(this.base,this.ports)
  }
  ctx.resetTransform();ctx.drawImage(this.base,0,0);this.transform(ctx);
  if(this.motion&&!this.still){
   living(ctx,l,time);
   if(this.bellSkin==='keeper-bell')keeperInlay(ctx,this.ports,this.contrast,time)
  }
  const {line,oval,at,poly}=brush(ctx);
  if((l.reefTrial||this.motion&&!this.still)&&s.mode==='plan'&&!(globalThis.KELP_WATCH&&s.wave>2))for(const lane of g.wave.lanes) {
    const route=l.routes[lane];
    if(l.reefTrial){
      const scroll=this.still||!this.motion?0:time*26;
      for(let j=scroll%138;j<route.length;j+=138){
       if(j<34||j>route.length-46)continue;
       const p=sampleChannel(route,j),a=sampleChannel(route,j-5),b=sampleChannel(route,j+5);
       at(p.x,p.y,1,()=>{
        ctx.globalAlpha*=Math.min(1,(j-34)/23,(route.length-46-j)/23);
        line('M-4.6 -5L1.6 0L-4.6 5','#06283a86',3.5);
        line('M-4.6 -5L1.6 0L-4.6 5',this.contrast?'#fffad4':'#cff9efe3',1.92)
       },Math.atan2(b.y-a.y,b.x-a.x))
      }
      continue
    }
    for(let j=(time*33)%158+31;j<route.length-30;j+=158){
      const p=route.samples[Math.floor(j)];
      at(p.x,p.y,1,()=>line('M-4 -4L1 0L-4 4','#e2ffffc1',1.95),p.heading)
    }
  }
  const sel=this.selection,info=preview(g,sel);
  if(info)showReach(ctx,g,sel,info);
  drawingTethers(ctx,g,info?.type==='loom'?info.i:null);
  if(g.gates&&s.mode==='plan'&&!info){
    // The authored Gate B channel connects the existing gate badge and
    // Bell. No independent circles or pad hints can drift off its course.
    const {samples:q,length}=l.routes[1];
    ctx.save();ctx.setLineDash([4,7]);ctx.lineWidth=2.4;ctx.strokeStyle='#fff1a8';
    ctx.beginPath();ctx.moveTo(q[14].x,q[14].y);
    for(let j=17;j<=length-8;j+=3)ctx.lineTo(q[j].x,q[j].y);
    ctx.stroke();ctx.restore();
  }
  const wantHint=!l.id&&!s.towers.some(Boolean)&&!info&&!s.wave;
  for(let i=0;i<l.pads.length;i++){
    const slot=this.slots[i],p=slot.foot,t=s.towers[i],chosen=i===sel.index;
    const bonus=g.gold.includes(i),r=50*p.u;
    if(l.reefTrial&&bonus&&!chosen&&!this.contrast){
     // Let the gold trace live on the stone itself. The star still
     // distinguishes the fast bearing at low saturation.
     for(const sign of [0,Math.PI]){
      ctx.beginPath();ctx.ellipse(p.x,p.y,r*.99,r*.74,0,sign+.23,sign+Math.PI-.23);
      ctx.strokeStyle='#5e321fce';ctx.lineWidth=3.9;ctx.stroke();
      ctx.strokeStyle='#ffda76';ctx.lineWidth=1.87;ctx.stroke()
     }
    }else if(bonus||chosen||this.contrast) {
     oval(p.x,p.y,r+3,(r+3)*.78,null,ink,4.5);
     oval(p.x,p.y,r+3,(r+3)*.78,null,chosen?cream:bonus?gold:'#fff',2.1)
    }
    if(bonus)sparkle(ctx,p.x+r*.83,p.y-r*.53,4.9,'#ffe274');
    if(!t&&!chosen){
      const focus=wantHint&&i===1;
      if(focus){
       oval(p.x,p.y,r+5+Math.sin(time*4)*2,r*.86+4,null,'#fff4ac',2);
       at(p.x,p.y-32-Math.sin(time*4)*2,1,()=>pathArrow(ctx))
      }
      const radius=Math.min(13.8,10+.12*r);
      if(l.reefTrial&&!this.contrast&&!info&&s.mode==='sail'&&!bonus)ctx.globalAlpha=.60;
      oval(p.x,p.y,radius,radius,bonus?'#623920ed':'#042739d8',bonus?gold:'#ffecb5',1.44);
      at(p.x,p.y,1,()=>line('M-5.6 0H5.6M0 -5.5V5.5',cream,2.46));ctx.globalAlpha=1;
    }else if(t||info&&(info.type!=='keel'||info.legal)){
      ctx.save();
      const what=t||info.t,head=t?slot.head:new Head(p,info.type,direction(p,info.type,info.aim?.end||slot.target));
      if(!t)ctx.globalAlpha=.83;
      if(head)mount(ctx,what,p,head,!this.motion,time,l.region);
      if(t?.type==='urchin'){
       const count=stats(t).stock;
       for(let j=0;j<count;j++)oval(p.x+(j-(count-1)/2)*4.9,p.y+9.2,2.3,2.35,j<t.stock?'#ffe8ac':ink,ink,.67)
      }
      if(t&&linked.includes(t.type)&&!g.bearing(i,t))mark(ctx,'!',p.x,p.y-10,9,true);
      if(t&&t.grade>1){
       const a=t.grade%2===0;
       at(p.x+18,p.y+9,1,()=>{
        if(a)poly([-6,0,0,-6,6,0,0,6],t.grade>=4?gold:'#07354c',cream,1.3);
        else oval(0,0,5.2,5.2,t.grade>=4?gold:'#07354c',cream,1.4);
        if(t.grade>=4)sparkle(ctx,0,0,2.95,ink)
       })
      }
      ctx.restore()
    }
  }
  // Selected labels sit above their towers, but never above swimmers.
  if(info?.type==='loom'&&!sel.loomDraft&&!info.t.loomV1)for(const m of loomContacts(l,info.aim,stats(info.t).strands)){
    const follow=m.kind==='follow';
    if(m.x!==m.bx||m.y!==m.by){
      const wire=[m.x,m.y,m.bx,m.by];
      poly(wire,null,ink,2.8,false);poly(wire,null,cream,1.2,false)
    }
    ctx.setLineDash(follow?[2.45,1.75]:[]);
    mark(ctx,m.label,m.bx,m.by,m.r,!follow);
    ctx.setLineDash([])
  }
  for(const [i,t]of s.towers.entries())if(t?.crest){
   const paths=keelOutlets(g,i,t),foot=this.slots[i].foot;
   t.crest.forEach(({cursor,next},j)=>{
    const q=paths[j],r=l.routes[q.lane],d=keelDelay(g,t);
    const art=latePicture(keelArt(t.grade));
    const remaining=Math.min(1,Math.max(0,(next-s.tick)/d)),{x,y}=keelMuzzle(foot,t.grade,j,art);
    if(!art)oval(x,y,4.5,3.7,remaining?'#223c4a':'#c3fff3','#162e3c',1.15);
    else if(!remaining&&cursor===null)at(x,y,1,()=>line('M-3 -3Q0 -1 2 -2','#c7fff1',1.2));
    // Lead follows the exact damage cursor. Only trailing foam varies.
     if(cursor!==null)keelWake(ctx,r,Math.max(q.start,cursor-(t.grade>=4?(t.grade%2?40:64):t.grade===2?50:36)),cursor,t.grade,this.contrast);
   })
  }
  const active=[];
  for(const e of s.enemies){
   const p=this.swim.sample(e.id,alpha);if(!p)continue;
   active.push([e,p])
  }
  // Keep normal swimmers in their existing order. Regional bosses sit
  // over overlapping bodies and ordinary status markers, but behind the
  // bell mask and underneath the health/readout layer.
  const bosses=active.filter(([e])=>isLateBoss(e.kind)).map(([e,p])=>{
   const cues=signals(g,e),hit=this.effects.find(f=>f.sourceId===e.id&&['skiffSlap','mantisPulse'].includes(f.kind));
   if(hit)cues[hit.kind==='skiffSlap'?'slap':'pulse']=hit.age/hit.ttl;
   return {e,p,cues}
  });
  const paint=(e,p,cues=null)=>body(ctx,e,p,this.age,this.motion,this.side[e.lane],this.contrast,this.zoom*this.dpr,l.reefTrial,cues);
  for(const [e,p]of active)if(!isLateBoss(e.kind))paint(e,p);
  const quiet=bosses.length?this.effects.filter(f=>['heal','pop'].includes(f.kind)&&
      bosses.some(q=>Math.abs(q.p.x-f.x)<34&&Math.abs(q.p.y-f.y)<29)):[];
  for(const e of quiet)gesture(ctx,e,l,this.motion,this.contrast);
  for(const {e,p,cues}of bosses)paint(e,p,cues);
  for(const {e,p,cues}of bosses)if(latePicture(e.kind))drawWeakNodes(ctx,e,p,cues,this.contrast);
  foreground(ctx,this.ports,g,active);
  for(const e of this.effects){
   if(quiet.includes(e))continue;
   if(e.kind==='leak'&&e.port)contact(ctx,e,this.motion,this.contrast);
   else if(e.kind==='shot'&&directShot(e.type))this.drawDirect(e,active);
   else gesture(ctx,e,l,this.motion,this.contrast)
  }
  // The last layer always belongs to enemy health and the occupied lane.
  for(const {e,p} of healthLayout(active,l,this.contrast))bar(ctx,e,p,this.contrast);
  // Late-wave escorts can overlap either entry. Paint a fixed opaque
  // gate label above bodies, particles and bars without moving the entry.
  const front=!!bosses.length||this.effects.some(e=>e.kind==='skiffSlap');
  for(const lane of g.wave.lanes)if(front||occupiedGate(l,lane,active))gateLetter(ctx,l,lane,true,true)
  if(this.debug)this.debug(ctx,l,active,this.slots)
 }
}
function pathArrow(ctx){brush(ctx).path('M-8 -5H-4V-15H4V-5H8L0 4Z',gold,ink,1.8)}
