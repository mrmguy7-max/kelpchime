import {brush,grain,rng,ink,cream,gold} from './ink.js';
import {sea,island,palettes} from './terrain.js';
import {levels} from './levels.js';
import {icon,ratingStars,number} from './icons.js';

export function plot(container,cvs,book,selected) {
  const w=container.clientWidth,h=container.clientHeight;
  if(!w||!h)return;
  const pins=container.querySelector('#pins');
  const dpr=Math.min(2.5,window.devicePixelRatio||1);
  const key=[w,h,dpr,selected,book.stars.join(''),...book.runs.keys()].join(':');
  if(cvs.dataset.paint===key)return;
  cvs.dataset.paint=key;
  cvs.width=Math.round(w*dpr);cvs.height=Math.round(h*dpr);
  const ctx=cvs.getContext('2d'),r=rng(631);
  const {line,at,poly,oval,rect}=brush(ctx);
  ctx.scale(dpr,dpr);
  const cols=w>h||h<323?6:3,rows=levels.length/cols;
  const cw=Math.min(233,w/cols),rh=Math.min(182,(h-20)/rows);
  const scale=Math.min(1.68,cw/94,rh/98);
  const path=[],seaColor=['#166b77','#25587b','#202f58','#292744'];
  sea(ctx,0,0,w,h,0);
  const layer=ctx.createLinearGradient(0,h,0,0);
  seaColor.forEach((s,i)=>layer.addColorStop(i/(seaColor.length-1),s+'be'));rect(0,0,w,h,layer);
  const corners=(w-cw*cols)/2;
  for(let i=0;i<levels.length;i++) {
    const row=Math.floor(i/cols);
    const col=row%2?cols-1-i%cols:i%cols;
    const x=corners+cw*(col+.5+Math.cos(i*5)*(cw<65?.023:.084));
    const y=(h+rh*rows)/2-rh*(row+.5+(rh<70?.021:.074)*Math.sin(1.6*i));
    path.push({x,y});
  }
  for(let i=0;i<w*h/11800;i++) {
    const x=r()*w,y=r()*h;
    if(path.some(p=>Math.hypot(p.x-x,p.y-y)<74*scale))continue;
    island(ctx,x,y,(.19+r()*.24)*scale,Math.min(3,Math.floor((1-y/h)*4)),220+i*10);
  }
  for(let i=1;i<path.length;i++) {
    const {x,y}=path[i-1],a=path[i],color=i<=book.unlocked?'#ffdb78':'#81becc';
    const route=`M${x} ${y}Q${(x+a.x)/2+(a.y-y)*.16} ${(y+a.y)/2-(a.x-x)*.16} ${a.x} ${a.y}`;
    line(route,'#002b4266',6);
    ctx.setLineDash([4,7]);line(route,color,3);ctx.setLineDash([]);
  }
  path.forEach(({x,y},i)=>{
    const region=levels[i].region;
    ctx.save();if(i>book.unlocked)ctx.globalAlpha=.67;
    island(ctx,x,y+9*scale,scale,region,515*i+229,true);ctx.restore();
    if(i===selected){
      oval(x,y,37*scale,37*scale,null,gold,2.3);
      poly([x-7*scale,y-43*scale,x+7*scale,y-43*scale,x,y-35*scale],gold);
    }
  });
  grain(ctx,w,h);
  pins.innerHTML=path.map(({x,y},i)=>{
    const locked=i>book.unlocked,best=book.stars[i],waiting=book.runs.has(i);
    const label=number(i+1)+' '+levels[i].name+(locked?', locked':waiting?', in progress':', '+best+' stars');
    return `<button data-do="island" data-id="${i}" class="pin ${locked?'locked':''}" aria-pressed="${selected===i}" aria-label="${label}" style="left:${x}px;top:${y}px;--r:${Math.max(31,Math.min(55,scale*40))}px"><strong>${locked?icon('lock'):number(i+1)}</strong>${best?ratingStars(best):''}${waiting?'<b></b>':''}</button>`;
  }).join('');
}
