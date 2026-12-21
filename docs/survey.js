// A deliberately diagrammatic nautical survey for independent tests
// while paintings are being made. Draw only the actual pads, channels,
// gates and distinct goals. Never pair an unrelated painting to a course.
import {WIDTH,HEIGHT} from './routes.js';
import {palettes,sea} from './terrain.js';
import {brush,tau,grain} from './ink.js';

export function survey(level){
 const w=WIDTH,h=level.height||HEIGHT;
 const layer=document.createElement('canvas');
 layer.width=w*2;layer.height=h*2;
 const ctx=layer.getContext('2d'),p=palettes[level.region]||palettes[0];
 ctx.scale(2,2);ctx.lineCap='round';ctx.lineJoin='round';
 const {line,oval,at,path}=brush(ctx);
 sea(ctx,0,0,w,h,level.region,level.id+1);
 const grid=new Path2D();
 for(let i=0;i<h;i+=30){grid.moveTo(0,i);grid.lineTo(w,i)}
 for(let i=0;i<w;i+=30){grid.moveTo(i,0);grid.lineTo(i,h)}
 line(grid,'#d5ffef18',.8);
 const lanes=level.routes.map(r=>{
    const d=new Path2D();
    for(let i=0;i<r.samples.length;i+=2)d.lineTo(r.samples[i].x,r.samples[i].y);
    d.lineTo(r.samples.at(-1).x,r.samples.at(-1).y);return d
 });
 for(const [tone,width]of [[p.light+'50',46],[p.shallow,41],[p.lane,36],['#022b4144',25]]){
   for(const d of lanes)line(d,tone,width)
 }
 for(const pad of level.pads){
   at(pad.x,pad.y,1,()=>{
     oval(0,6,29,21,'#00192574');
     oval(0,1,27,20,'#193e4a','#5f3026',3.7);
     oval(0,-2,26,20,'#936143','#f1cd91',1.25);
     oval(0,-2,22,16,'#4a4037','#633d27',2);
     for(let j=0;j<4;j++){
       const a=.8+tau*j/4;
       oval(Math.cos(a)*23,-2+Math.sin(a)*17,1.35,1.16,'#ffe3ae')
     }
   })
 }
 const bells=new Set();
 for(const route of level.routes){
   const p=route.knots.at(-1),k=p.x+'/'+p.y;
   if(bells.has(k))continue;
   bells.add(k);
   // A channel may end exactly at a canvas edge. Keep the whole bell
   // legible and connect its pier to the unchanged simulation endpoint.
   const x=Math.max(25,Math.min(w-25,p.x)),y=Math.max(33,Math.min(h-21,p.y));
   if(x!==p.x||y!==p.y){
     const pier='M'+p.x+' '+p.y+'L'+x+' '+y;
     line(pier,'#183249',13);line(pier,'#daa969',8);line(pier,'#794a33',4)
   }
   at(x,y-4,1,()=>{
     oval(0,6,21,11,'#082b37','#ffcf89',2.2);
     line('M-16 5V-12Q0 -35 16 -12V5','#152b37',5.7);
     line('M-16 5V-12Q0 -35 16 -12V5','#dc9d58',3);
     oval(0,4,4.7,4.7,'#ffe482','#482d22',1.7);
     path('M-11 2Q-7 -2 -7 -9Q-7 -17 0 -17Q7 -17 7 -9Q7 -2 11 2Z','#edb25c','#4f321e',2);
     line('M-4 -6Q-4 -12 -1 -13','#fff4ac',2);
     line('M-10 1H10','#ffe8a2',2)
   })
 }
 grain(ctx,w,h,.04);return layer
}
