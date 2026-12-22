import {playerStorage,trophyProjection} from './trophy-projection.private.js';
export const appearanceKey='kelpchime.v3.appearance.bell';
const options={original:null,'abyss-crown':'crown','keeper-bell':'mastery'};
function allowed(store,kind){
 if(!Object.hasOwn(options,kind))return false;
 if(kind==='original')return true;
 const p=trophyProjection(store);
 return kind==='abyss-crown'?p.crown:p.mastery.earned
}
export function bellChoice(store){
 try{const kind=store?.getItem(appearanceKey);return allowed(store,kind)?kind:'original'}
 catch{return 'original'}
}
export function chooseBell(store,kind){
 if(!store||!allowed(store,kind))return false;
 try{store.setItem(appearanceKey,kind);return store.getItem(appearanceKey)===kind}
 catch{return false}
}
export const currentBell=()=>bellChoice(playerStorage());
export const ownedCrown=()=>currentBell()==='abyss-crown';
export function crownInlay(ctx,ports,contrast=false){
 for(const port of ports){
  const piece=port.pieces[1];
  if(!piece)continue;
  const {x,y,sx,sy}=port;
  ctx.save();ctx.clip(piece);ctx.translate(x,y);ctx.scale(sx,sy);
  ctx.fillStyle=contrast?'#543694b8':'#6039a9a5';
  ctx.fillRect(-23,-32,46,40);
  ctx.fillStyle=contrast?'#fff6df':'#ffdba2';
  ctx.fill(new Path2D('M-9 -12L-7 -18L-3 -14L0 -21L3 -14L7 -18L9 -12L8 -10H-8Z'));
  ctx.fillStyle='#dbb9ff';
  ctx.fill(new Path2D('M0 -9L2 -6L0 -3L-2 -6Z'));
  ctx.restore()
 }
}
const keeperColors=['#f4cb76','#86e6ce','#92d3ff','#d0a8eb'];
function keeperPath(ctx,x,y,r){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
}
export function keeperInlay(ctx,ports,contrast=false,time=null){
 for(const port of ports){
  const piece=port.pieces[1];
  if(!piece)continue;
  const {x,y,sx,sy}=port;
  ctx.save();ctx.clip(piece);ctx.translate(x,y);ctx.scale(sx,sy);
  if(time===null){
   ctx.fillStyle=contrast?'#08646eda':'#146368bc';ctx.fillRect(-23,-32,46,40);
   ctx.lineWidth=1.2;ctx.strokeStyle=contrast?'#fff7da':'#f6db9b';
   keeperPath(ctx,0,-15,7);ctx.stroke();
   for(const [i,[px,py]] of [[0,-22],[7,-15],[0,-8],[-7,-15]].entries()){
    ctx.fillStyle=keeperColors[i];keeperPath(ctx,px,py,1.7);ctx.fill()
   }
   ctx.fillStyle='#d6f5df';ctx.beginPath();
   ctx.moveTo(-3,-13);ctx.quadraticCurveTo(-2,-15,-2,-17);ctx.quadraticCurveTo(0,-20,2,-17);
   ctx.quadraticCurveTo(2,-15,3,-13);ctx.closePath();ctx.fill();
   keeperPath(ctx,0,-11.5,.85);ctx.fill();
  }else{
   const cycle=time/2.6,where=(cycle%1+1)%1;
   ctx.globalAlpha*=.24+.28*Math.sin(Math.PI*where)**2;
   ctx.strokeStyle=keeperColors[Math.floor(where*4)];ctx.lineWidth=1.05;
   ctx.beginPath();ctx.arc(0,-15,8,where*Math.PI*2,where*Math.PI*2+1.18);ctx.stroke()
  }
  ctx.restore()
 }
}
