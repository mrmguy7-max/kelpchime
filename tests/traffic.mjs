// Observe the game renderer at its native clock, never drive game state.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
export async function observe(p){
 await p.evaluate(async()=>{
   const {SwimLayer}=await import('./swim.js');
   const native=SwimLayer.prototype.sample;
   window.swimmerTrace=[];window.take=false;
   let frame=0;const count=()=>{frame++;requestAnimationFrame(count)};requestAnimationFrame(count);
   SwimLayer.prototype.sample=function(id,alpha){
     const r=Reflect.apply(native,this,[id,alpha]);
     if(!r||!window.take)return r;
     const {lane}=this.history.get(id);
     const {x,y,d,baseX,baseY}=r;
     window.swimmerTrace.push({frame,id,lane,x,y,d,baseX,baseY,at:performance.now()});
     return r
   }
 })
}
export async function record(c,p,id,suffix=''){
 if(!process.env.KELP_CAPTURE)return async()=>null;
 const dir='test-results/'+(id>=22?'reef':'surface')+'-'+id+suffix;mkdirSync(dir,{recursive:true});
 const cd=await c.newCDPSession(p),marks=[];
 cd.on('Page.screencastFrame',e=>{
    const path=String(marks.length).padStart(4,'0')+'.jpg';
    marks.push({path,t:e.metadata.timestamp});cd.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
    writeFileSync(dir+'/'+path,Buffer.from(e.data,'base64'))
 });
 await cd.send('Page.startScreencast',{format:'jpeg',quality:93,maxWidth:390,maxHeight:844,everyNthFrame:1});
 return async()=>{
   await cd.send('Page.stopScreencast');await cd.detach();
   const span=marks.at(-1).t-marks[0].t;
   assert.ok(marks.length>60&&span>3);
   writeFileSync(dir+'/times.json',JSON.stringify(marks,null,2)+'\n');
   const lines=marks.map((m,i)=>"file '"+m.path+"'\noption framerate 1000\nduration "+Math.max(.001,(marks[i+1]?.t??m.t+.032)-m.t));
   writeFileSync(dir+'/shot.ffconcat','ffconcat version 1.0\n'+lines.join('\n')+'\n');
   return {frames:marks.length,span}
 }
}
