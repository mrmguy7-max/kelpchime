import {portFor} from './ports.js';
import {edgeForObjectives} from './map-registration.js';
// Browsing is display state only; the campaign save and clock never read it.
const savedKey='kelpchime.drawer.view',seenKey='kelpchime.drawer.keel';
const portrait=matchMedia('(orientation:portrait)');
export const wideTowerView=()=>matchMedia('(min-width:900px) and (min-aspect-ratio:11/10)').matches;
const id=g=>!g.side&&g.s.runId?[g.s.difficulty,g.s.scoreRevision||1,g.s.id,+g.s.free,g.s.runId].join('/'):null;
function history(){
 try{return JSON.parse(sessionStorage.getItem(savedKey))||{}}catch{return {}}
}
function seenKeel(){
 try{const v=JSON.parse(localStorage.getItem(seenKey));return Array.isArray(v)?v:[]}catch{return []}
}
export function readDrawer(g){
 const key=id(g),item=key&&history()[key];
 return {key,show:wideTowerView(),pending:false,type:g.open.includes(item?.type)?item.type:null,
   seen:!!item?.seen||!!key&&seenKeel().includes(key),
   anchor:Number.isFinite(item?.anchor)?Math.max(0,Math.min(16,item.anchor)):0}
}
export function acknowledgeKeel(tray){
 if(tray.seen)return;
 tray.seen=true;
 if(tray.key)try{localStorage.setItem(seenKey,JSON.stringify([...seenKeel().slice(-511),tray.key]))}catch{}
}
export function saveDrawer(tray,picker){
 if(!tray?.key)return;
 const list=history(),anchor=picker?.anchor()??tray.anchor;
 delete list[tray.key];list[tray.key]={type:tray.type,anchor,seen:tray.seen};
 try{sessionStorage.setItem(savedKey,JSON.stringify(Object.fromEntries(Object.entries(list).slice(-12))))}catch{}
}
// Fit only the whole playable rectangle. The separate decorative backdrop
// fills the surplus, independent of whether the roster or a workshop is open.
export function stageScenery(stage,l){
 const h=stage.clientHeight,w=stage.clientWidth,ceil=l.id===23?452:420;
 const fit=portrait.matches&&w&&h;
 const inset=parseFloat(getComputedStyle(stage).getPropertyValue('--b'))||0;
 const compact=w<=420&&document.documentElement.clientHeight<=680;
 stage.classList.toggle('portraitBoard',!!(fit&&l.portrait));
 if(fit&&l.portrait){
   stage.classList.remove('mapFirst','coveWater');
   stage.classList.add('lowObjectives');
   stage.style.removeProperty('--map-end');
   stage.style.setProperty('--coast-inset',inset+'px');
   stage.dataset.region=l.region;
   return
 }
 stage.style.removeProperty('--coast-inset');
 const clear=Math.min(h*.42,(compact?148:245)+inset);
 const height=l.height||450;
 let edge=fit?Math.min(h-clear,w*height/ceil):0;
 // Include the painted sill, not just the collision point: the same
 // low-objective treatment works for both native and newly taller maps.
 const bellBottom=fit?Math.max(...l.routes.map((_,i)=>{
   const b=portFor(l,i);
   return b.y+({wharf:22,float:24,reef:16,forge:29}[b.family]||0)*b.sy;
 })):0;
 // Measure the painted endpoint against the tallest anticipated
 // ordinary roster, not against a hardcoded map height or the live tray.
 const projected=bellBottom*edge/height;
 const lowObjectives=fit&&projected>h-Math.max(clear,(compact?158:280)+inset)-8;
 if(fit&&(l.transform||lowObjectives)){
   edge=edgeForObjectives(edge,height,{overlayTop:h-Math.max(clear,(compact?158:lowObjectives?249:280)+inset),
     bellBottom,deepestPad:Math.max(...l.pads.map(p=>p.y))});
 }
 if(fit){
   stage.classList.add('mapFirst');
   stage.classList.toggle('lowObjectives',lowObjectives);
   stage.style.setProperty('--map-end',Math.max(1,Math.floor(edge))+'px');
   stage.dataset.region=l.region;stage.classList.toggle('coveWater',l.layout==='twin-cove-v2'||!!l.transform)
 }else {
   stage.classList.remove('mapFirst','coveWater','lowObjectives');
   stage.style.removeProperty('--map-end');delete stage.dataset.region
 }
}
