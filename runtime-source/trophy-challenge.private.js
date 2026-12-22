import {Game} from './game.js';
import {chapters} from './navigation.js';
import {progressResetKey} from './storage.js';
import {bonusKey,playerStorage,trophyProjection} from './trophy-projection.private.js';

const names={surge:'Surge Trial',tempest:'Tempest No Bell',lean:'Lean Budget Watch'};
const hints={
 surge:'Standard budget. Cover the route, then launch Wave 2.',
 tempest:'Bell disabled. Rely on tower placement and upgrades.',
 lean:'Wave 4 with 25% fewer opening shells. Cover the busiest stretch first.'
};
class Trial extends Game {
 get peals(){return this.noBell?0:super.peals}
 ring(){return !this.noBell&&super.ring()}
 start(){return this.s.wave<this.side.wave&&super.start()}
}
function eligible(kind,region,store){
 const progress=trophyProjection(store),coast=progress.chart.find(c=>c.key===region);
 return progress.available&&coast&&(kind==='lean'?progress.unlocks.lean:!!coast.access[kind]);
}
export function trophyTrial(key,emit,store=playerStorage()){
 if(typeof key!=='string')return;
 const [tag,kind,region,...excess]=key.split(':');
 if(tag!=='reward'||excess.length||!Object.hasOwn(names,kind)||!eligible(kind,region,store))return;
 // Keep the reviewed side score, budget and rules on the newest registered route.
 const id=chapters.find(c=>c.key===region).ids[0],noBell=kind==='tempest';
 const g=new Trial(id,emit,noBell?'tempest':'surge',{revision:1}),base=g.level.bank+2*g.level.stipend;
 g.noBell=noBell;
 g.side=Object.freeze({key,label:names[kind],name:g.level.name,wave:kind==='lean'?4:2,reward:true,hint:hints[kind],kind,region});
 g.s.wave=g.side.wave-1;g.s.money=kind==='lean'?Math.floor(.75*base):base;
 try{g.badgeEpoch=store.getItem(progressResetKey)}catch{}
 return g
}
// A settled real side wave earns only its own isolated, idempotent badge.
export function awardTrophyTrial(game,store=playerStorage()){
 if(!(game instanceof Trial))return;
 const {side,s}=game;
 if(s.mode!=='plan'||!s.life||s.wave!==side.wave||s.receipt?.wave!==side.wave||s.enemies.length)return;
 try{
  if(!eligible(side.kind,side.region,store)||game.badgeEpoch!==store.getItem(progressResetKey))return 'changed';
  const key=bonusKey(side.kind,side.region);
  if(store.getItem(key)==='1')return 'kept';
  store.setItem(key,'1');
  return store.getItem(key)==='1'?'earned':'unsaved';
 }catch{return 'unsaved'}
}
