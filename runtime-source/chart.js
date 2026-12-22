import {brush,grain,rng,cream,gold,tau} from './ink.js';
import {sea,island,palettes} from './terrain.js';
import {levels} from './levels.js';
import {icon,ratingStars,number} from './icons.js';
import {chapters,stop} from './navigation.js';

// Six actual buttons live on a continuous current. The same path reverses
// across rows to keep the walk short even in compact landscape.
export function berths(w,h){
  const cols=h>w*.96?2:w>620&&h<187?6:3,rows=6/cols;
  const cw=Math.min(236,w/cols),rh=Math.min(198,h/rows);
  const scale=Math.min(1.66,cw/122,rh/114);
  const dx=(w-cw*cols)/2,dy=(h-rh*rows)/2;
  const path=Array.from({length:6},(_,i)=>{
    const row=Math.floor(i/cols),col=row%2?cols-1-i%cols:i%cols;
    const x=dx+cw*(col+.5)+[3,-4,5,-4,6,-5][i]*scale;
    const y=h-dy-rh*(row+.5)+[6,-5,4,-4,3,-5][i]*scale;
    return {x,y}
  });
  return {path,scale}
}

function vessel(ctx,x,y,u,slot){
 const {at,poly,oval,line,path,rect}=brush(ctx);
 const rope='#d49b5e',ink='#092837';
 at(x,y,u,()=>{
  for(const side of [-1,1])for(const n of [0,7]){
    const q=side*(35+n);
    line('M'+q+' -19q'+side*11+' 18 '+side*5+' 30','#77dce4a1',1.7)
  }
  oval(0,8,47,26,'#08234268');
  if(slot<3){
    path('M-42 -3Q-21 26 21 24L46 0L29 -19L-31 -19Z','#6e392b',ink,2);
    path('M-42 -3Q-17 15 24 12L46 0L29 -21L-31 -21Z','#bf8446','#ffd496',2);
    for(let i=-30;i<35;i+=10)line('M'+i+' -17v21','#785337',1);
    for(const a of [-24,18])at(a,-10,.95,()=>{
     line('M0 12V-39',ink,3.6);line('M0 10V-39',rope,1.8);
     path('M0 -35L13 -30L0 -26Z','#ff825a');
     path('M-3 -29Q-22 -15 -15 1L-2 -1Z','#ffe4b8',ink,1);
     path('M3 -25L16 -3L3 -1Z','#fff7d7',ink,1);
    })
  }else{
    for(const side of [-1,1])at(side*28,0,1,()=>{
      rect(-9,-13,18,36,'#994b34',6,ink,2);rect(-10,-19,20,33,'#bd6e37',7,rope);
      line('M-10 -10H10M-10 7H10','#fff1bf',4);
      oval(0,-15,8,5,'#392e23',cream,1.4);
      if(side>0){line('M0 -16V-45',ink,3);path('M0 -44L16 -38L0 -33Z','#f87958','#ffe7b0',1)}
    });
    rect(-24,-17,48,34,'#975b33',7,rope);
  }
 },slot%2?.08:-.095)
}

function spires(ctx,x,y,u,deep,seed){
 const {at,oval,poly,line,path,glow}=brush(ctx),random=rng(seed);
 at(x,y,u,()=>{
  oval(0,11,50,24,deep?'#130d36a0':'#02143792');
  oval(0,6,43,24,deep?'#382557':'#143c6c',deep?'#ae8dfc':'#6da5ef',1.4);
  for(let i=0;i<9;i++){
   const a=i*tau/9;
   const x=35*Math.cos(a),y=14*Math.sin(a),size=.71+random()*.42;
   at(x,y,size,()=>{
     if(deep){
        line('M0 3Q6 -10 0 -20','#72a1b7',2);
        const c=i%2?'#ffc775':'#73efe5';
        glow(0,-20,11,[c+'bb',c+'33',c+'00']);
        oval(0,-20,3.3,4,c,'#fff2cd',.96)
     }else if(i%2){
        poly([-10,2,-7,-17,1,-26,8,-16,9,1],i%3?'#65dcd2':'#9372df','#172456',1.24);
        poly([-7,-17,1,-26,0,0],'#b4faf0');
        poly([0,1,1,-26,8,-16],'#427bbc')
     }else{
        const d='M0 2Q-3 -15 4 -30M1 -11L10 -17L11 -23M0 -15L-7 -20L-8 -28M-7 -20L-14 -23M3 -24L9 -30';
        line(d,'#482747',5.7);line(d,i%3?'#ff858a':'#ec69c1',3.4);line(d,'#ffd9a9',1)
     }
   },Math.cos(a)*.36)
  }
 })
}

export function plot(container,cvs,book,selected) {
  const w=container.clientWidth,h=container.clientHeight;
  if(!w||!h)return;
  const chapter=stop(selected).chapter,course=chapters[chapter],ids=course.ids;
  const pins=container.querySelector('#pins');
  const dpr=Math.min(2.5,window.devicePixelRatio||1);
  const key=[w,h,dpr,selected,book.difficulty,book.stars.join(''),...book.runs.keys(),'free',...book.freeRuns.keys()].join(':');
  if(cvs.dataset.paint===key)return;
  cvs.dataset.paint=key;
  cvs.width=Math.round(w*dpr);cvs.height=Math.round(h*dpr);
  const ctx=cvs.getContext('2d'),r=rng(631+chapter*103);
  const {line,poly,oval,rect,grad,glow}=brush(ctx);
  ctx.scale(dpr,dpr);ctx.lineCap='round';ctx.lineJoin='round';
  const {path,scale}=berths(w,h);
  const region=levels[ids[0]].region,tone=palettes[region];
  sea(ctx,0,0,w,h,region,chapter+771);
  const colors=[['#ffc85348','#07304155'],['#98f6ff4a','#12395c99'],['#81f8ff40','#1b1359a8'],['#8277ee61','#1b0a39de']][region];
  rect(0,0,w,h,grad(0,0,0,h,...colors));
  const rays=new Path2D();
  for(let i=0;i<6;i++){
    const x=(i+.5)*w/6;
    rays.moveTo(x,-2);rays.lineTo(x+w*.041,-2);rays.lineTo(x-w*.33,h);rays.lineTo(x-w*.47,h)
  }
  ctx.fillStyle=grad(0,0,0,h,'#eaffff12','#ffffff00');ctx.fill(rays);
  for(let i=0;i<w*h/2500;i++){
    const x=r()*w,y=r()*h;
    if(path.some(p=>Math.hypot(p.x-x,p.y-y)<67*scale))continue;
    if(region===0&&i%4===0)island(ctx,x,y,(.12+r()*.22)*scale,0,220+i*10);
    else if(region===1||region===0){
      const dx=4+r()*21;
      line('M'+x+' '+y+'q'+dx+' -5 '+dx*2+' 0','#cdfcfb69',1.55)
    }else{
      oval(x,y,.8+r()*1.2,.8+r()*1.2,tone.foam+'76');
      if(i%6===0)glow(x,y,9,[tone.light+'55',tone.light+'00'])
    }
  }
  for(let i=1;i<path.length;i++) {
    const {x,y}=path[i-1],a=path[i],color=book.canPlay(ids[i])?'#ffdb78':'#9cd2d9';
    const route='M'+x+' '+y+'Q'+((x+a.x)/2+(a.y-y)*.2)+' '+((y+a.y)/2-(a.x-x)*.2)+' '+a.x+' '+a.y;
    line(route,'#03213779',6);
    ctx.setLineDash([3.5,6.5]);line(route,color,2.7);ctx.setLineDash([]);
  }
  path.forEach(({x,y},i)=>{
    const id=ids[i];
    ctx.save();if(!book.canPlay(id))ctx.globalAlpha=.75;
    if(region===0)island(ctx,x,y+11*scale,scale,0,515*id+229,true);
    else if(region===1)vessel(ctx,x,y+2*scale,scale,i);
    else spires(ctx,x,y+7*scale,scale,region===3,515*id+229);
    ctx.restore();
    if(id===selected){
      oval(x,y,49*scale,49*scale,null,'#062d4b90',4.7);
      oval(x,y,49*scale,49*scale,null,gold,2.1);
      poly([x-6*scale,y-54*scale,x+6*scale,y-54*scale,x,y-45*scale],gold);
    }
  });
  grain(ctx,w,h,.038);
  const focused=pins.contains(document.activeElement)?document.activeElement.dataset.id:null;
  pins.innerHTML=path.map(({x,y},slot)=>{
    const id=ids[slot],l=levels[id];
    const locked=!book.canPlay(id),best=book.stars[id],waiting=book.runs.has(id),extra=book.freeRuns.has(id);
    const label=number(l.ordinal)+' '+l.name+(locked?', locked':', '+best+' stars')+(waiting?(book.watchPending(id)?', watch in this session only':', watch saved'):'')+(extra?(book.watchPending(id,true)?', Freeplay in this session only':', Freeplay saved'):'')+(l.fixture?', private test':'');
    return '<button data-do="island" data-id="'+id+'" class="pin '+(locked?'locked':'')+'" aria-pressed="'+(selected===id)+'" aria-label="'+label+'" style="left:'+x+'px;top:'+y+'px;--r:'+Math.max(32,Math.min(52,scale*37))+'px"><strong>'+number(l.ordinal)+'</strong>'+
      (locked?'<i>'+icon('lock')+'</i>':best?ratingStars(best):'')+(waiting||extra?'<b></b>':'')+'</button>';
  }).join('');
  if(focused!=null)pins.querySelector('[data-id="'+focused+'"]')?.focus({preventScroll:true})
}
