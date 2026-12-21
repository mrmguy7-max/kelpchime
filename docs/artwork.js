import {mediaFor} from './media.js';
import {beasts,types} from './catalog.js';
// Only three small playing atlases decode on initial load. Scene paintings
// decode per chart and Field Guide pages only when requested.
const resource=url=>globalThis.KELP_PACK?.[url]||url;
export const guideURL=k=>resource('assets/guide/'+k+'.webp');
export const trackURL=source=>resource(typeof source==='number'?'assets/music'+source+'.mp3':source);
function decode(url){
 const image=new Image();
 image.decoding='async';
 return new Promise((ok,bad)=>{
  image.onload=()=>ok(image);image.onerror=()=>bad(Error('Could not read '+url));
  image.src=resource(url)
 })
}
let pending,ready;
export function artwork(){
 return ready
}
export function actors(){
 if(pending)return pending;
 const works=globalThis.KELP_CRAFT;
 const names=['towers','school','wheel',...(!works&&globalThis.KELP_LACE===true?['deck-ram','deck-dart','deck-lens']:[])];
 const pieces=works?.files.map(path=>decode(path).then(async img=>{await img.decode();return img}))||[];
 return pending=Promise.all([...names.map(k=>decode('assets/'+k+'.webp')),...pieces])
  .then(([tower,fish,wheel,...more])=>{
    const tile=(image,i,w,h)=>({image,frame:[i%5*w,Math.floor(i/5)*h,w,h]});
    const art={wheel};
    if(works)art.pieces=more;
    else if(more.length)art.deck={ram:more[0],dart:more[1],lens:more[2]};
    types.forEach((k,i)=>art[k]=tile(tower,i,288,276));
    Object.keys(beasts).forEach((k,i)=>art[k]=tile(fish,i,184,168));
    return ready=art;
  }).catch(e=>{pending=null;throw e})
}
// The two Ram-specific sheets only decode on maps offering this tower.
let mounted;
export function loadRam(level){
 if(globalThis.KELP_CRAFT||level.reefTrial||!level.open.includes('ram'))return;
 return mounted??=Promise.all([actors(),...['drum','ram'].map(
  k=>decode('assets/seawork-'+k+'.webp').then(async img=>{await img.decode();return img})
 )]).then(([art,...sheets])=>{art.campaignRam=sheets}).catch(e=>{mounted=null;throw e})
}
let area,picture;
export function ground(level){
 const scene=typeof level==='number'?mediaFor(level).scene:level.scene;
 const source=scene?.painting;
 if(!source)return Promise.resolve(null);
 if(area!==source||!picture){
   area=source;
   picture=decode(source).catch(e=>{if(area===source)picture=null;throw e})
 }
 return picture
}
// Pre-filter small actors as a pyramid instead of repeatedly sampling a
// 184px painting into a 14px sprite. Authoring-scale images stay untouched.
// Each downsample has its own tile so a neighbor cannot bleed at the border.
const mips=new WeakMap();
export function filtered(src,scale){
 if(scale>=.68)return src;
 let tiny=mips.get(src);
 if(!tiny){
   const w=src.frame[2]/2|0,h=src.frame[3]/2|0;
   const image=document.createElement('canvas');
   image.width=w;image.height=h;
   const c=image.getContext('2d');
   c.imageSmoothingQuality='high';
   c.drawImage(src.image,...src.frame,0,0,w,h);
   mips.set(src,tiny={image,frame:[0,0,w,h]})
 }
 return scale<.31&&tiny.frame[2]>40?filtered(tiny,scale*2):tiny
}
