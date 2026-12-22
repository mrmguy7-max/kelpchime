import {KEY} from './storage.js';
import {levels} from './levels.js';
import {chapters,inherited,legacyPass,preceding} from './navigation.js';

export const modes=Object.freeze(['classic','surge','tempest']);
const read=(o,k)=>o&&typeof o==='object'&&Object.hasOwn(o,k)?o[k]:undefined;
const stars=v=>Number.isInteger(v)&&v>=0&&v<=3?v:0;
function rank(chart,id,mode){
 if(levels[id].fixture)return 0;
 const original=stars(read(read(chart,'stars'),id));
 const extended=mode==='classic'?0:stars(read(read(read(chart,'extended'),'stars'),id));
 return Math.max(original,extended)
}
function status(chart,id,mode){
 const count=rank(chart,id,mode),older=inherited(id,legacyPass(chart)),prior=preceding(id);
 const open=prior===null||rank(chart,prior,mode)>0;
 return {stars:count,state:count===3?'Perfect':count>0?'Cleared':older?'Unlocked by older progress':open?'Unlocked, not cleared':'Not cleared'}
}
export function trophyProjection(store){
 let keeper=null,available=!!store;
 try{
  const text=store?.getItem(KEY);
  if(text!==null&&text!==undefined){keeper=JSON.parse(text);if(keeper?.schema!==3){available=false;keeper=null}}
 }catch{available=false}
 const charts=read(keeper,'charts'),chart=chapters.map(c=>{
  const rows=c.ids.map(id=>({id,name:levels[id].name,ordinal:levels[id].ordinal,
    modes:Object.fromEntries(modes.map(m=>[m,status(read(charts,m),id,m)]))}));
  const totals=Object.fromEntries(modes.map(m=>[m,rows.reduce((n,r)=>n+r.modes[m].stars,0)]));
  const badges=Object.fromEntries(modes.map(m=>[m,available&&rows.length===6&&rows.every(r=>r.modes[m].stars>0)]));
  return {name:c.name,key:c.key,rows,totals,badges}
 });
 const abyss=chart.at(-1),goal=3*abyss.rows.length,tempest=abyss.totals.tempest;
 return {available,chart,goal,tempest,crown:available&&abyss.rows.length===6&&abyss.rows.every(r=>r.modes.tempest.stars===3)}
}
