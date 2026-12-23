// Privately staged engine option. No app navigation, WriteBook, or current release change.
import {quoteAnchorPointers,plannedWireVictims} from './anchor-engine-bridge.js';
const quotes=new WeakMap();
const modeVersion=1;
const stamp=(l,a)=>a?.id===l.id&&a.layout===(l.layout??null)&&a.painting===l.scene?.painting&&Number.isSafeInteger(a.maskVersion)?
  [l.id,l.layout??'stock',l.scene.painting,a.maskVersion].join(':'):null;
const same=(a,b)=>a?.length===b?.length&&a.every((v,i)=>v.x===b[i].x&&v.y===b[i].y);
export function quoteLoom(game,pad,grade,points){
 const a=game.loomExperiment,id=stamp(game.level,a);
 if(!id)return null;
 const quote=quoteAnchorPointers(game,{pad,grade,points,edition:a,allowMooring:a.allowMooring===true});
 if(quote.code!=='legal')return null;
 return {data:{v:modeVersion,edition:id,points:quote.points},quote};
}
export function validateLoom(game,pad,t){
 const cfg=t.loomV1;
 if(t.type!=='loom'||cfg?.v!==modeVersion||cfg.edition!==stamp(game.level,game.loomExperiment))return false;
 const prepared=quoteLoom(game,pad,t.grade,cfg.points);
 if(!prepared||!same(cfg.points,prepared.data.points))return false;
 return true;
}
export function currentLoomQuote(game,pad,t){
 let q=quotes.get(t);
 if(q?.snapshot!==t.loomV1||q?.level!==game.level||q?.grade!==t.grade){
  const setup=quoteLoom(game,pad,t.grade,t.loomV1.points);
  if(!setup)return null;
  q={snapshot:t.loomV1,level:game.level,grade:t.grade,quote:setup.quote};
  quotes.set(t,q)
 }
 return q.quote;
}
export function currentWireShots(game,pad,t){
 const q=currentLoomQuote(game,pad,t);
 return q?{victims:plannedWireVictims(q,game.s.enemies),quote:q}:null;
}
// A separate explicit version envelope; never give the unchanged production
// Book a state shape a previous worker could silently play as an integer post.
export function exportLoomExperiment(game){
 const edition=stamp(game.level,game.loomExperiment);
 if(!edition||!game.s.towers.some(t=>t?.loomV1)&&!game.s.checkpoint?.towers.some(t=>t?.loomV1))return null;
 return {kind:'kelpchime-loom-experimental-watch',version:modeVersion,edition,state:JSON.parse(JSON.stringify(game.s))};
}
export function openLoomExperiment(Game,value,atlas,emit){
 if(value?.kind!=='kelpchime-loom-experimental-watch'||value.version!==modeVersion||typeof value.edition!=='string')return null;
 const game=Game.restore(value.state,emit,value.state?.difficulty,atlas);
 return game&&stamp(game.level,game.loomExperiment)===value.edition?game:null;
}
