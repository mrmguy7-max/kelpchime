import {KEY,rankedStars} from './storage.js';
import {levels} from './levels.js';
import {chapters,inherited,legacyPass,preceding} from './navigation.js';

export const modes=Object.freeze(['classic','surge','tempest']);
export const bonusPrefix='kelpchime.v3.side.bonus.v1.';
export const bonusKey=(kind,region)=>bonusPrefix+kind+'.'+region;
export const unlockMode=Object.freeze({practice:'classic',rescue:'surge',lean:'tempest'});
export const unlockTitle=Object.freeze({practice:'Practice',rescue:'Rescue Watch',lean:'Lean Budget Watch'});
export const tierName=mode=>mode[0].toUpperCase()+mode.slice(1);
const qualifying=minimum=>modes.slice(modes.indexOf(minimum));
export const qualifyingText=minimum=>{
 const names=qualifying(minimum).map(tierName);
 return names.length===1?names[0]:names.slice(0,-1).join(', ')+' or '+names.at(-1)
};
export const playerStorage=()=>{try{return localStorage}catch{return null}};
const read=(o,k)=>o&&typeof o==='object'&&Object.hasOwn(o,k)?o[k]:undefined;
const rank=(chart,id,mode)=>levels[id].fixture?0:rankedStars(chart,id,mode);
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
  const cleared=Object.fromEntries(modes.map(m=>[m,rows.filter(r=>r.modes[m].stars>0).length]));
  const badges=Object.fromEntries(modes.map(m=>[m,available&&rows.length===6&&cleared[m]===6]));
  const completed={};
  if(available)for(const mode of ['surge','tempest','lean']){
   try{completed[mode]=store.getItem(bonusKey(mode,c.key))==='1'}
   catch{completed[mode]=false}
  }
  // Eligibility can cascade. Medals and stars only describe the actual tier played.
  const access={surge:badges.surge?'surge':badges.tempest?'tempest':null,tempest:badges.tempest?'tempest':null};
  return {name:c.name,key:c.key,rows,totals,badges,access,cleared,completed}
 });
 const abyss=chart.at(-1),goal=3*abyss.rows.length,tempest=abyss.totals.tempest,islands=chart.reduce((n,c)=>n+c.rows.length,0);
 const counts=Object.fromEntries(modes.map(mode=>[mode,chart.reduce((n,c)=>n+c.cleared[mode],0)]));
 const requirements=Object.fromEntries(Object.entries(unlockMode).map(([key,mode])=>{
  const tiers=qualifying(mode),closest=tiers.reduce((best,tier)=>counts[tier]>counts[best]?tier:best,mode);
  const by=available&&islands===24?tiers.find(tier=>counts[tier]===islands):undefined;
  return [key,{closest,count:counts[closest],by}]
 }));
 const unlocks=Object.fromEntries(Object.entries(requirements).map(([key,progress])=>[key,!!progress.by]));
 // Same ranked records as the star chart. No legacy-access, side, or
 // custom-result fields participate, and no second achievement ledger exists.
 const stars=chart.reduce((sum,region)=>sum+modes.reduce((n,mode)=>n+region.totals[mode],0),0);
 const mastery={stars,goal:216,earned:available&&islands===24&&stars===216};
 return {available,chart,goal,tempest,islands,counts,unlocks,requirements,mastery,crown:available&&abyss.rows.length===6&&abyss.rows.every(r=>r.modes.tempest.stars===3)}
}
export function unlockedThisWin(before,after) {
 const messages=[];
 for(const [key,title] of Object.entries(unlockTitle))if(after.unlocks[key]&&!before.unlocks[key])messages.push(title+' unlocked.');
 for(const [i,c] of after.chart.entries())for(const mode of modes){
  const prior=before.chart[i];
  if(c.badges[mode]&&!prior.badges[mode])messages.push(c.name+' '+tierName(mode)+' badge earned.');
  if(c.access[mode]&&!prior.access[mode])messages.push((mode==='surge'?'Surge Trial':'Tempest No Bell')+' unlocked for '+c.name+'.');
 }
 if(after.crown&&!before.crown)messages.push('Abyss Crown earned. Choose the Crown Bell in Trophies.');
 if(after.mastery.earned&&!before.mastery.earned)
  messages.push('Keeper of the Four Seas earned. Keeper Bell and Master’s Watch unlocked in Trophies.');
 return messages.join(' ');
}
export const playerTrophies=()=>trophyProjection(playerStorage());
