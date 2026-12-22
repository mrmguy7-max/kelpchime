import {mediaFor} from './media.js';
import {beasts,types} from './catalog.js';
import {newBosses} from './bosses.js';
import {raster,epoch} from './ink.js';
import {lateKey} from './late-art.js';
const resource=url=>globalThis.KELP_PACK?.[url]||url;
export const guideURL=k=>resource('assets/guide/'+k+'.webp');
export const trackURL=source=>resource(typeof source==='number'?'assets/music'+source+'.mp3':source);
// Sample only at load time. A decoded image can still draw blank.
export function checkPaint(src){
 const c=document.createElement('canvas');
 c.width=c.height=16;
 const g=c.getContext('2d');
 g.drawImage(src,0,0,16,16);
 // A few surviving shots can light a black board. Atlases are sparse.
 const lit=g.getImageData(0,0,16,16).data.filter((n,i)=>i%4!==3&&n>24);
 if(lit.length<(src instanceof HTMLCanvasElement?180:1))throw Error()
}
async function decode(url){
 const image=new Image();
 // A new decode key still resolves to the same sealed offline file.
 image.src=epoch&&navigator.serviceWorker?.controller&&!globalThis.KELP_PACK?url+'?paint='+epoch:resource(url);
 await image.decode();
 checkPaint(image);
 return image
}
// A late decode can only populate its original set of surfaces.
let bank={};
export function resetArt(){bank={}}
export function artwork(){return bank.art}
export const latePicture=k=>bank.late?.get(k)?.image;
export function loadLate(k,b=bank){
 if(!lateKey(k))return Promise.resolve();
 const entries=b.late??=new Map();if(entries.has(k))return entries.get(k).pending;
 const task={};entries.set(k,task);
 task.pending=decode('assets/late/'+k+'.webp').then(image=>task.image={image,frame:[0,0,image.width,image.height]})
   .catch(()=>{entries.delete(k)});
 return task.pending
}
export function actors(b=bank){
 const works=globalThis.KELP_CRAFT,deck=!works&&globalThis.KELP_LACE===true;
 const files=works?.files||(!deck?[]:['ram','dart','lens'].map(k=>'assets/deck-'+k+'.webp'));
 return b.pending??=Promise.all([...['towers','school','wheel'].map(k=>'assets/'+k+'.webp'),...files].map(decode))
  .then(([tower,fish,wheel,...more])=>{
    const tile=(image,i,w,h)=>({image,frame:[i%5*w,Math.floor(i/5)*h,w,h]});
    const art={wheel,plates:new Map()};
    if(works)art.pieces=more;
    else if(deck)art.deck={ram:more[0],dart:more[1],lens:more[2]};
    types.forEach((k,i)=>art[k]=tile(tower,i,288,276));
    Object.keys(beasts).filter(k=>!Object.hasOwn(newBosses,k)).forEach((k,i)=>art[k]=tile(fish,i,184,168));
    return b.art=art
  }).catch(e=>{b.pending=null;throw e})
}
export function loadRam(level,b=bank){
 if(globalThis.KELP_CRAFT||level.reefTrial||!level.open.includes('ram'))return;
 return b.ram??=Promise.all([actors(b),...['drum','ram'].map(k=>decode('assets/seawork-'+k+'.webp'))])
  .then(([art,...sheets])=>{art.campaignRam=sheets}).catch(e=>{b.ram=null;throw e})
}
export function ground(level,b=bank){
 const src=(typeof level==='number'?mediaFor(level):level).scene?.painting;
 if(!src)return null;
 if(b.src!==src){
   b.src=src;
   b.picture=decode(src).catch(e=>{if(b.src===src)b.src=null;throw e})
 }
 return b.picture
}
// New atlas and housing objects have new keys at every mip level.
const mips=new WeakMap();
export function filtered(src,scale){
 if(scale>=.68)return src;
 let tiny=mips.get(src);
 if(!tiny){
   const w=src.frame[2]/2|0,h=src.frame[3]/2|0;
   const image=raster();
   image.width=w;image.height=h;
   const c=image.getContext('2d');
   c.imageSmoothingQuality='high';
   c.drawImage(src.image,...src.frame,0,0,w,h);
   mips.set(src,tiny={image,frame:[0,0,w,h]})
 }
 return scale<.31&&tiny.frame[2]>40?filtered(tiny,scale*2):tiny
}
