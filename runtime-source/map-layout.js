// Registered geometry editions. Preserve each released game on its old rows.
import {twinId,twinCove} from './twin-cove.js';
import {registration,routeFor} from './map-registration.js';
import {portraitLayout,portraitMaps} from './portrait-coast.js';

export const tallLayout='four-seas-tall-v1';
const waterBands={
 0:[[193,254,46],[313,329,7]],
 1:[[165,180,8],[366,418,29]],
 2:[[15,72,34],[248,321,15]],
 4:[[351,399,61]],
 5:[[244,276,23],[316,350,22]],
 6:[[136,195,56]],
 7:[[251,321,63]],
 9:[[49,87,9],[139,178,12],[265,302,10],[346,385,16]],
 10:[[22,59,11],[117,159,10],[207,255,22]],
 11:[[174,213,14],[266,294,10],[371,402,14]],
 12:[[72,109,12],[171,224,15],[281,320,19]],
 13:[[32,64,14],[190,234,18]],
 14:[[130,202,20],[251,323,22],[365,373,4]],
 15:[[132,190,14],[249,297,22]],
 16:[[128,202,20],[248,318,22]],
 17:[[132,199,13],[256,322,17],[366,373,4]],
 18:[[144,194,24],[233,244,5],[280,291,5],[378,390,6]],
 19:[[137,159,17],[304,333,38]],
 20:[[332,387,55]],
 21:[[155,208,29],[304,332,16]],
 22:[[140,185,26],[322,336,8]],
};
const releasedLayout=id=>id===twinId?twinCove:Object.hasOwn(waterBands,id)?tallLayout:id===23?2:undefined;
export const newLayout=id=>Object.hasOwn(portraitMaps,id)?portraitLayout:releasedLayout(id)===2?undefined:releasedLayout(id);
export const storedLayouts=id=>{
 const prior=releasedLayout(id),current=newLayout(id);
 return [...(id===23?[2]:prior?[null,prior]:[null]),...(current===portraitLayout?[current]:[])]
};
export const hasLayout=id=>newLayout(id)!==undefined;
export const trackFor=(id,layout)=>layout===portraitLayout&&layout===newLayout(id)?'coast':
 layout===releasedLayout(id)&&typeof layout==='string'?id===twinId?'cove':'tall':null;
export const layoutSuffix=(id,layout)=>({coast:'.coast1',cove:'.cove2',tall:'.map1'}[trackFor(id,layout)]||'');
export const courseNameFor=layout=>layout===portraitLayout?'':layout===twinCove?'Extended cove':layout===tallLayout?'Extended route':'Original route';
export const courseButton=layout=>'data-course="'+(layout===portraitLayout?'coast':layout===twinCove?'cove':layout===tallLayout?'tall':'original')+'"';
export const courseFromButton=value=>value==='coast'?portraitLayout:value==='cove'?twinCove:value==='tall'?tallLayout:value==='original'?null:undefined;
export function reshape(original){
 const bands=waterBands[original.id];
 if(!bands)return original;
 const origin=original.height||450;
 let added=0;
 const breaks=[[0,0]];
 for(const [a,b,d]of bands){
    breaks.push([a,a+added],[b,b+added+d]);added+=d;
 }
 breaks.push([origin,origin+added]);
 const transform=registration(origin,origin+added,breaks,[],original.region<2?'ease':'line');
 return {...original,layout:tallLayout,original,transform,height:transform.newHeight,
   pads:original.pads.map(transform.point),routes:original.routes.map(r=>routeFor(r,transform))};
}
