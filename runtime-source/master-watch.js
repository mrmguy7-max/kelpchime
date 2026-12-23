import {levels,levelFor} from './levels.js';
import {Game} from './game.js';
import {normalScore} from './scores.js';
import {modes,playerStorage,trophyProjection} from './trophy-projection.private.js';

export const masterTitle='Master’s Watch';
export const siteEffects=Object.freeze({map:'Map default',neutral:'Neutral',fast:'Fast site',slow:'Slow site'});
export function masterMap(id,mode){
 const l=Number.isInteger(id)?levels[id]:null;
 return l&&!l.fixture&&l.layout&&modes.includes(mode)?levelFor(id,mode,normalScore(mode),false,1,l.layout,true):null
}
export const siteRevision=l=>l.pads.map(p=>p.x+':'+p.y).join(';');
const validEffects=effects=>Array.isArray(effects)&&effects.length<=24&&effects.every((item,i)=>
 Array.isArray(item)&&item.length===2&&Number.isInteger(item[0])&&item[0]>=0&&item[0]<24&&
 (i===0||effects[i-1][0]<item[0])&&(item[1]==='neutral'||item[1]==='fast'||item[1]==='slow'));
export function masterConfig(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||input.version!==1)return null;
 const {id,mode,waves,effects=[]}=input,l=masterMap(id,mode);
 if(!l||!Number.isInteger(waves)||waves<1||waves>l.waves.length||!validEffects(effects)||effects.some(e=>e[0]>=l.pads.length))return null;
 const layout=l.layout,score=normalScore(mode),sites=siteRevision(l);
 for(const [k,v] of [['layout',layout],['score',score],['sites',sites]])if(Object.hasOwn(input,k)&&input[k]!==v)return null;
 return Object.freeze({version:1,id,mode,waves,layout,score,sites,effects:Object.freeze(effects.map(e=>Object.freeze([...e])))})
}
// A stale saved configuration never starts automatically. Review makes a new
// draft and never writes over the older slot. A new map layout cannot infer
// physical pad identity; keep overrides only when all exact sites still match.
export function reviewMaster(input){
 if(!input||input.version!==1)return null;
 const {id,mode,waves,layout,sites,effects}=input,l=masterMap(id,mode);
 if(!l||!Number.isInteger(waves)||waves<1||waves>1000||typeof layout!=='string'||layout.length>40||
    typeof sites!=='string'||sites.length>640||!Array.isArray(effects)||effects.length>24||
    !Number.isInteger(input.score)||input.score<1||input.score>99)return null;
 const same=layout===l.layout&&sites===siteRevision(l),newLength=Math.min(waves,l.waves.length);
 const retained=same&&validEffects(effects)&&effects.every(e=>e[0]<l.pads.length);
 const config=masterConfig({version:1,id,mode,waves:newLength,effects:retained?effects:[]});
 return {config,reason:(!same?'The island’s sites changed. Review this draft with map defaults. ':
   !retained?'A saved site effect isn’t supported. Review this draft with map defaults. ':
   'The island’s wave score changed. Review before launching. ')+(waves!==newLength?'This course now allows '+newLength+' waves. ':'')+
   'Your saved setup stays unchanged until you replace it.'}
}
class MastersGame extends Game{
 start(){return this.s.wave<this.side.wave&&super.start()}
 reloadScale(i){return this.slowSites?.has(i)?1.25:super.reloadScale(i)}
 get gold(){
  const original=super.gold,effects=this.side?.config.effects;
  if(!effects?.length)return original;
  if(this.authoredGold!==original){
   const sites=new Set(original);
   for(const [i,effect] of effects)effect==='fast'?sites.add(i):sites.delete(i);
   this.authoredGold=original;this.customGold=Object.freeze([...sites].sort((a,b)=>a-b));
  }
  return this.customGold
 }
}
export function masterWatch(input,emit,store=playerStorage()){
 if(!trophyProjection(store).mastery.earned)return;
 const cfg=masterConfig(input);
 if(!cfg)return;
 const g=new MastersGame(cfg.id,emit,cfg.mode,{revision:cfg.score,layout:cfg.layout,localRoster:true});
 const detail=kind=>cfg.effects.filter(e=>e[1]===kind).map(([i])=>i+1).join(', ');
 g.slowSites=new Set(cfg.effects.filter(e=>e[1]==='slow').map(e=>e[0]));
 const fast=detail('fast'),neutral=detail('neutral'),slow=detail('slow');
 g.side=Object.freeze({key:'masters',master:true,label:masterTitle,name:g.level.name,wave:cfg.waves,
  hint:(cfg.effects.length?'Your site changes: ':'')+(fast?'Fast sites: '+fast+'. ':'')+(neutral?'Neutral sites: '+neutral+'. ':'')+(slow?'Slow sites: '+slow+'. +25% reload time. ':'')+
   (cfg.effects.length?'Other sites keep map defaults. ':'Map defaults on all sites. ')+
   'Unranked. No changes to campaign saves.',config:cfg});
 return g
}
