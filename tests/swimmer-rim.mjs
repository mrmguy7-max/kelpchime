import assert from 'node:assert/strict';
import {options,watchPage} from './ui.mjs';
export async function verifySwimmerRim(browser,url){
 const c=await browser.newContext(options({width:390,height:757}));
 try{
 const t=await watchPage(c,url,'native-swimmer-rim');
 const proof=await t.p.evaluate(async()=>{
  const {body}=await import('./wake.js'),{actors}=await import('./artwork.js');await actors();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=240;
  const g=canvas.getContext('2d',{willReadFrequently:true});g.scale(3,3);
  const kinds=['b','f','s','r'],center={x:40,y:40,angle:0};
  const draw=(kind,chill,side,time,motion=true)=>{
   g.clearRect(0,0,80,80);
   body(g,{kind,d:100,id:3,age:12,chill},center,time,motion,side,false,3,true);
   return g.getImageData(0,0,240,240).data
  };
  const rows=kinds.map(kind=>{
   const base=draw(kind,false,1,0,false),cold=draw(kind,true,1,0,false);
   let above=0,below=0,lit=0;
   for(let i=0;i<cold.length;i+=4){
    if(base[i+3]>10)lit++;
    if(cold[i+1]>190&&cold[i+2]>150&&cold[i]<140&&
       (cold[i+1]>base[i+1]+15||cold[i+3]>base[i+3]+15)){
      if(Math.floor(i/4/240)<119)above++;else below++
    }
   }
   const articulated=[draw(kind,false,1,.1),draw(kind,false,-1,.4)];
   return {kind,above,below,lit,motionVisible:articulated.every(bits=>bits.some((v,i)=>i%4===3&&v>100))}
  });
  // Count unique cached canvas sources: the finite atlas/mip surfaces may be
  // created on first use, but repeated articulated strokes cannot allocate
  // additional rim canvases. This is a native Canvas2D observation.
  const orig=CanvasRenderingContext2D.prototype.drawImage,seen=new WeakSet();let count=0;
  CanvasRenderingContext2D.prototype.drawImage=function(src,...args){
   if(src instanceof HTMLCanvasElement&&!seen.has(src)){seen.add(src);count++}
   return Reflect.apply(orig,this,[src,...args])
  };
  const loops=()=>{for(let i=0;i<60;i++)for(const kind of kinds)draw(kind,false,i%2===0?1:-1,i*.07)};
  try{loops();const first=count;loops();return {rows,first,extra:count-first}}
  finally{CanvasRenderingContext2D.prototype.drawImage=orig}
 });
 for(const r of proof.rows){assert(r.lit>100&&r.motionVisible,r.kind+' missing swimmer');assert(r.below>10&&r.below>r.above*3,r.kind+' half ripple '+JSON.stringify(r))}
 assert.equal(proof.extra,0,'rim must not allocate additional canvas surfaces during repeated strokes');
 t.noErrors();console.log('Swimmer rim: four articulated species, both facings, cool lower ripple and cache reuse',JSON.stringify(proof));
 }finally{await c.close()}
}
