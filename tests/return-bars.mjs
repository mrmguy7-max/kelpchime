// Use the real path masks on canvas and a wounded swimmer with a known bar.
// The camera, position and life only belong to this isolated rendering fixture.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone} from './ui.mjs';

const server=await serve(0,process.env.KELP_WEB),browser=await launch();
try{
 const c=await contextFor(browser,phone,true),t=await watchPage(c,server.url,'return-bars');
 await t.offlineReady();await c.setOffline(true);await t.p.reload();await t.ready();
 const results=await t.p.evaluate(async()=>{
   const {levels}=await import('./levels.js'),{gatesFor,liftPorts,foreground}=await import('./ports.js');
   const {sampleChannel}=await import('./swim.js'),{healthLayout,bar}=await import('./wake.js');
   const level=levels[22],results=[];
   for(const [width,height] of [[390,545],[320,322],[510,390]])for(const contrast of [false,true]){
     const scale=Math.min(width/420,height/450),dx=(width-420*scale)/2,dy=(height-450*scale)/2;
     const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
     const ctx=canvas.getContext('2d',{willReadFrequently:true});
     ctx.setTransform(scale,0,0,scale,dx,dy);
     ctx.fillStyle='#061730';ctx.fillRect(-200,-200,820,850);
     const gates=gatesFor(level);liftPorts(canvas,gates);
     for(const lane of [0,1]){
       const route=level.routes[lane],mask=gates.find(x=>x.lanes.includes(lane));
       // Independently rasterized back wall. These two labels are far enough
       // inside or outside the mouth to avoid partial edge coverage.
       const src=mask.face.getContext('2d').getImageData(0,0,mask.face.width,mask.face.height);
       let hidden=0,orphan=0,approach=0,lost=0,clips=0,returned=0;
       for(const remaining of [96,80,72,68,62,45,38,30,25,20,15,10,6,3,1,0,74]){
         const d=route.length-remaining,q=sampleChannel(route,d);
         const p={x:q.x,y:q.y,d},e={id:1,lane,kind:'f',d,hp:5,max:10};
         const actors=[[e,p]],nx=Math.floor(dx+p.x*scale)-mask.left,ny=Math.floor(dy+p.y*scale)-mask.top;
         const inside=nx>=0&&ny>=0&&nx<src.width&&ny<src.height;
         const alpha=inside?src.data[(ny*src.width+nx)*4+3]:0;
         foreground(ctx,gates,{level},actors);
         const tracks=healthLayout(actors,level,contrast);
         for(const entry of tracks)bar(ctx,entry.e,entry.p,contrast);
         if(remaining<=24&&alpha>=240){hidden++;if(tracks.length)orphan++}
         if(remaining>=68&&alpha<=8){approach++;if(!tracks.length)lost++}
         if(tracks.some(({x,n})=>x-n/2<0||x+n/2>420))clips++;
         if(remaining===74)returned=tracks.length;
       }
       results.push({lane,width,height,contrast,hidden,orphan,approach,lost,clips,returned})
     }
   }
   return results
 });
 for(const q of results){
   assert.ok(q.hidden>=4&&q.approach>=3,JSON.stringify(q));
   assert.equal(q.lost,0);assert.equal(q.returned,1);
   if(process.env.KELP_PREVIOUS){assert.ok(q.orphan===q.hidden&&q.clips>0)}
   else {assert.equal(q.orphan,0);assert.equal(q.clips,0)}
 }
 console.log(JSON.stringify(results));t.noErrors();await c.close()
}finally{await browser.close();server.server.close()}
