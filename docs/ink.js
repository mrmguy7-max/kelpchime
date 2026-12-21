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
