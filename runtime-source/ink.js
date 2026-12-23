// Small drawing primitives shared by the screen print, chart and board.
export const ink='#082e3a', cream='#fff1c5', gold='#ffc04e', red='#f1643f';
export const tau=Math.PI*2;
export function rng(seed) {
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
// Canvas state lives on its drawing context. Reuse the helpers as well as
// the small, repeated pen shapes, even in a very crowded wave.
const brushes=new WeakMap(),outlines=new Map();
function outline(d){
  if(typeof d!=='string')return d;
  if(d.length>124||d.includes('.'))return new Path2D(d);
  let p=outlines.get(d);
  if(p)return p;
  if(outlines.size>=256)outlines.delete(outlines.keys().next().value);
  p=new Path2D(d);outlines.set(d,p);return p;
}
export function brush(ctx) {
  if(ctx.lineJoin!=='round')ctx.lineJoin='round';
  if(ctx.lineCap!=='round')ctx.lineCap='round';
  const ready=brushes.get(ctx);if(ready)return ready;
  function fill(p,color,outline,width=1.6) {
    if(color) {ctx.fillStyle=color;ctx.fill(p)}
    if(outline) {ctx.strokeStyle=outline;ctx.lineWidth=width;ctx.stroke(p)}
    return p;
  }
  function path(d,c,o,w) {return fill(outline(d),c,o,w)}
  function oval(x,y,rx,ry,c,o,w,ang=0) {
    const p=new Path2D();
    p.ellipse(x,y,rx,ry,ang,0,tau);return fill(p,c,o,w);
  }
  function line(d,c,w) {return path(d,null,c,w)}
  function poly(points,c,o,w,closed=true) {
    const p=new Path2D();
    for(let i=0;i<points.length;i+=2) i?p.lineTo(points[i],points[i+1]):p.moveTo(points[0],points[1]);
    if(closed) p.closePath();
    return fill(p,c,o,w);
  }
  function rect(x,y,w,h,c,r=0,o,sw=1.5) {
    const p=new Path2D();
    if(r&&p.roundRect)p.roundRect(x,y,w,h,r);else p.rect(x,y,w,h);
    return fill(p,c,o,sw);
  }
  function grad(x,y,a,b,...colors) {
    const g=ctx.createLinearGradient(x,y,a,b);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function glow(x,y,r,colors) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return oval(x,y,r,r,g);
  }
  function at(x,y,scale,fn,rotation=0,sy=scale) {
    ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(scale,sy);fn();ctx.restore();
  }
  const tools={path,oval,line,poly,rect,grad,glow,at};
  brushes.set(ctx,tools);return tools;
}
let flecks;
export let epoch=0;
export function raster(){
 const c=document.createElement('canvas'),id=epoch;
 c.addEventListener('contextlost',()=>{if(epoch===id)raster.lost?.()});
 return c
}
export function resetRasters(){flecks=null;epoch++}
// Small procedural alpha textures, generated once per palette/shape and epoch.
// Coherent multiscale noise gives foam and energy a painterly surface at
// normal phone scale. No per-frame pixel operations, network or asset files.
const fxCache=new Map();let fxEpoch=-1;
const limit01=v=>Math.max(0,Math.min(1,v));
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j,a=s*s*(3-2*s),b=t*t*(3-2*t);
 const h=(p,q)=>{let n=Math.imul(p,374761393)+Math.imul(q,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
 return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b
}
const clouds=(x,y)=>noise(x*2.3+18,y*2.3+31)*.5+noise(x*7+13,y*7+7)*.29+noise(x*21,y*21)*.15+noise(x*53,y*53)*.06;
const palettesFX={fire:[184,46,16,255,143,33,255,250,201],water:[9,88,135,43,209,226,239,255,252],gold:[111,80,43,255,183,78,255,254,218],kelp:[19,119,94,114,220,106,218,255,219],red:[111,27,76,240,82,151,255,224,237],ice:[18,69,172,81,194,255,246,255,255],violet:[76,34,129,179,127,241,251,239,255],smoke:[38,29,47,143,112,108,220,182,150]};
function textureFX(shape,color){
 if(fxEpoch!==epoch){fxCache.clear();fxEpoch=epoch}
 const key=shape+':'+color;if(fxCache.has(key))return fxCache.get(key);
 const N=112,c=raster();c.width=c.height=N;const g=c.getContext('2d'),im=g.createImageData(N,N),pal=palettesFX[color];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const X=(x+.5)/N*2-1,Y=(y+.5)/N*2-1,r=Math.hypot(X,Y),a=Math.atan2(Y,X),n=clouds(X,Y),grain2=clouds(X+6.3,Y-13.7),ridge=Math.abs(Math.sin((n*4.6+grain2*2.8+X*3)*Math.PI)),edge=limit01((1-r)*6);let mask=0,l=0;
  if(shape==='burst'){
   const d=r/(.82+.22*Math.sin(a*5+.8)+.10*Math.sin(a*11)),hot=limit01((.86-d)*2.2),t=limit01((.98-d)*5);
   mask=t*(.30+.70*n)*edge;l=limit01(hot*(.65+n*.85)+ridge*.24);
  }else if(shape==='ring'){
   const warped=r+.07*Math.sin(a*8+n*2)+.09*(n-.5),d=Math.abs(warped-.71+.07*Math.sin(a*3));
   const wall=limit01(1-d*6.5),fleck=limit01((ridge-.50)*2.3);mask=wall*(.16+.60*fleck+.26*n)*edge;l=limit01(.34+ridge*.55+n*.22);
  }else if(shape==='plume'){
   const cx=Math.sin((X+.2)*4)*.18,wide=.13+.43*(1-X)*.5,d=Math.abs(Y-cx)/(wide+.11*n);
   mask=limit01(1-d)*limit01((1-Math.abs(X))*4)*(.3+.7*n);l=limit01(.32+ridge*.37+n*.5+X*.20);
  }else if(shape==='crest'){
   const lip=.44-.46*Y*Y+.09*Math.sin(Y*12+n*3),dx=lip-X,w=.37+.24*Math.abs(Y),d=Math.abs(dx-.16)/w;
   mask=limit01(1-d)*limit01((.92-Math.abs(Y))*7)*(.34+.66*n);l=limit01(.23+limit01(1-Math.abs(dx)*5)*.67+ridge*.25);
  }else if(shape==='swirl'){
   const step=Math.sin(a*2.5-r*7.3+.28*Math.sin(r*12)),d=Math.abs(step),band=limit01((.68-d)*2.2),seam=limit01((.12-Math.abs(d-.54))*8);
   mask=(band*(.18+.20*n)+seam*.66)*edge*limit01((r-.13)*4);l=limit01(.22+n*.25+seam*.52);
  }else if(shape==='smoke'){
   const b=limit01((1.04-r+(n-.6)*.5)*2.3);mask=b*(.20+.72*n)*edge;l=limit01(n*.65+ridge*.22);
  }else{
   const d=Math.abs(Y-.11*Math.sin(X*14+n*4)),core=limit01(1-d*7),halo=limit01(1-d*2.6);mask=(core*.72+halo*.28)*limit01((1-Math.abs(X))*6);l=limit01(core*.74+n*.34);
  }
  const d=l*2,k=Math.min(1,Math.floor(d)),u=d-k,i=(y*N+x)*4;
  for(let j=0;j<3;j++)im.data[i+j]=pal[k*3+j]*(1-u)+pal[(k+1)*3+j]*u;
  im.data[i+3]=mask*255;
 }
 g.putImageData(im,0,0);fxCache.set(key,c);return c
}
// Radius is a visual half extent; caller must pass the existing actual
// hit/route envelope and choose the same latched points as the old painter.
export function paintFX(ctx,shape,color,x,y,rx,ry=rx,angle=0,alpha=1){
 if(typeof document==='undefined'||!(rx>0&&ry>0&&alpha>0))return;
 const img=textureFX(shape,color);ctx.save();ctx.globalAlpha*=limit01(alpha);ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(img,-rx,-ry,rx*2,ry*2);ctx.restore()
}
let warmEpoch=-1;
export function warmFX(){
 if(typeof document==='undefined'||warmEpoch===epoch)return;warmEpoch=epoch;
 const token=epoch,list=['ring:water','burst:fire','burst:gold','ring:gold','swirl:kelp','ring:kelp','swirl:red','ring:red','burst:water','beam:ice','beam:gold','beam:violet','burst:ice','burst:violet','beam:fire','plume:fire','crest:water','crest:gold','plume:water','smoke:smoke','smoke:gold','beam:water','crest:red','ring:violet','swirl:violet','burst:red','beam:kelp','ring:fire','burst:kelp'];
 const next=()=>{if(token!==epoch||!list.length)return;const [s,c]=list.shift().split(':');textureFX(s,c);if(list.length)defer()};
 const defer=()=>typeof requestIdleCallback==='function'?requestIdleCallback(next):setTimeout(next,80);defer()
}
export function grain(ctx,w,h,alpha=.085) {
  if(!flecks) {
    flecks=raster();flecks.width=flecks.height=153;
    const f=flecks.getContext('2d'),b=f.createImageData(153,153),rnd=rng(941);
    for(let i=0;i<b.data.length;i+=4) {
      const v=rnd()>.5?255:0;
      b.data[i]=b.data[i+1]=b.data[i+2]=v;b.data[i+3]=rnd()**2*255;
    }
    f.putImageData(b,0,0);
  }
  ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=ctx.createPattern(flecks,'repeat');
  ctx.fillRect(0,0,w,h);ctx.restore();
}
export function sparkle(ctx,x,y,r,c) {
  const {poly}=brush(ctx),a=.23*r;
  poly([x,y-r*1.25,x+a,y-a,x+r,y,x+a,y+a,x,y+r*1.25,x-a,y+a,x-r,y,x-a,y-a],c);
}
export function pine(ctx,x,y,h,c,light) {
  const {at,poly}=brush(ctx);
  at(x,y,h/100,()=>{
    poly([-4,0,-2,-66,1,-100,4,0],c);
    for(let i=0;i<5;i++) {
      const tip=-100+i*13,top=tip+34,w=12+i*4;
      poly([0,tip,-w*.68,top-8,-w,top,-w*.6,top-2,-w*.73,top+1,0,top-3,w*.46,top+1,w*.38,top-4,w,top-1,w*.69,top-10],c);
      if(light)poly([0,tip,0,top-15,-w*.45,top-4,-w*.4,top-9,-w,top],light);
    }
  });
}
