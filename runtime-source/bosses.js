// Profile mechanics are keyed by species, never by the visual boss flag.
import {distance} from './routes.js';

export const finalBoss=['crownB','skiffB','mantisB','unmooredB'];
export const newBosses={
 crownB:{name:'Breakwater Crown',hp:910,speed:32,armor:7,reward:12,harm:4,size:24,boss:true,info:'The shell cracks twice. Each crack sends hatchlings down the same channel.'},
 skiffB:{name:'Skiff',hp:1100,speed:33,armor:7,reward:12,harm:4,size:24,boss:true,info:'Watch for the warm signal. Its next arm slap opens the other gate for three escorts.'},
 mantisB:{name:'Choir Mantis',hp:1400,speed:33,armor:8,reward:12,harm:5,size:24,boss:true,info:'Its fan pulses briefly speed up nearby escorts. Separate the group before the next pulse.'},
 unmooredB:{name:'The Unmoored',hp:1830,speed:30,armor:10,reward:12,harm:6,size:25,boss:true,info:'The bright weak point turns through three positions. Harpoon, Prism and Ember do extra damage when facing it. Two warnings precede a surge down its channel.'}
};

const PULSE=45,RADIUS=106,SLOT=72,TELL=21,LUNGE_WAIT=31,LUNGE=45;
const escort=['f','m','c'];
const isNew=k=>Object.hasOwn(newBosses,k);
const isBoss=k=>isNew(k)||k==='h'||k==='w';
const slotAt=age=>Math.floor(Math.max(0,age)/SLOT)%3;

function tell(g,e,kind,extra={}){
 const {x,y}=g.point(e);
 g.emit({kind,source:e.kind,sourceId:e.id,at:g.s.tick,x,y,...extra});
}
export function findEscortGate(routes,active,source){
 return active.find(j=>Number.isInteger(j)&&j!==source&&routes[j]?.length>0)??null;
}
function signal(g,e){
 const p=e.skiffPlan;
 if(p){
  if(p.due<=g.s.tick){
   if(p.gate!==e.lane&&g.level.routes[p.gate]&&g.wave.lanes.includes(p.gate)){
    if(!p.i)tell(g,e,'skiffSlap',{gate:p.gate,phase:e.phase});
    g.spawn(escort[p.i],p.gate);
   }
   p.i++;p.due+=12;if(p.i===escort.length)delete e.skiffPlan;
  }
  return
 }
 if(e.phase>=2||e.high/g.level.routes[e.lane].length<[.24,.62][e.phase])return;
 const gate=findEscortGate(g.level.routes,g.wave.lanes,e.lane);
 e.phase++;
 if(gate===null)return;
 e.skiffPlan={gate,due:g.s.tick+39,i:0};
 tell(g,e,'skiffSignal',{gate,due:e.skiffPlan.due,phase:e.phase});
}
function mantis(g,e){
 if(e.age<72||(e.age-72)%138!==0)return;
 const p=g.point(e),recipients=[];
 for(const v of g.s.enemies){
   if(v.hp<=0||isBoss(v.kind)||distance(p,g.point(v))>RADIUS)continue;
   v.mantisUntil=Math.max(v.mantisUntil||0,g.s.tick+PULSE);recipients.push(v.id)
 }
 tell(g,e,'mantisPulse',{recipients,radius:RADIUS,until:g.s.tick+PULSE});
}
export function weakPoint(g,e,n=slotAt(Math.max(0,e.age-1))){
 const p=g.point(e),dir=p.heading+n*2*Math.PI/3;
 return {p,dir,x:p.x+21*Math.cos(dir),y:p.y+21*Math.sin(dir),slot:n};
}
function unmoored(g,e){
 // The renderer and direct-hit checks use the same channel pose.
 if(e.age%SLOT===0){
  const {slot,x,y}=weakPoint(g,e,slotAt(e.age));
  tell(g,e,'weakPoint',{slot,weakX:x,weakY:y,nextIn:SLOT})
 }
 if((e.age+TELL)%SLOT===0){
  const {slot,x,y}=weakPoint(g,e,slotAt(e.age+TELL));
  tell(g,e,'weakPointTell',{slot,weakX:x,weakY:y,nextIn:TELL})
 }
 if(e.phase<2&&e.high/g.level.routes[e.lane].length>=[.31,.63][e.phase]){
  e.phase++;
  const from=g.s.tick+LUNGE_WAIT;
  e.unmooredMotion={from,until:from+LUNGE};
  tell(g,e,'undertowTell',{start:from,until:from+LUNGE,gate:e.lane,phase:e.phase})
 }
 if(e.unmooredMotion?.from===g.s.tick)tell(g,e,'undertowLunge',{gate:e.lane,phase:e.phase});
 if(e.unmooredMotion?.until===g.s.tick)delete e.unmooredMotion
}
const tracks={skiffB:signal,mantisB:mantis,unmooredB:unmoored};
export function bossTick(g){
 for(const e of g.s.enemies.slice()){
  if(e.mantisUntil!==undefined&&e.mantisUntil<=g.s.tick)delete e.mantisUntil;
  if(e.hp>0)tracks[e.kind]?.(g,e)
 }
}
export function bossMotion(g,e) {
 const t=g.s.tick-1,m=e.unmooredMotion;
 return m&&m.from<=t&&t<m.until?1.29:t<(e.mantisUntil??0)?1.18:1;
}
export function bossHit(g,e,source){
 if(e.kind!=='unmooredB'||e.hp<=0)return 1;
 const {p,dir}=weakPoint(g,e),d=distance(p,source);
 if(d<1e-6)return 1;
 return ((source.x-p.x)*Math.cos(dir)+(source.y-p.y)*Math.sin(dir))/d>=Math.cos(54*Math.PI/180)?1.38:1;
}
export function bossResolve(g,e) {
 if(!isNew(e.kind))return false;
 if(e.kind==='crownB'){
  while(e.phase<2&&e.hp<=e.max*(2-e.phase)/3){
   e.phase++;
   for(let i=0;i<3;i++)g.spawn('s',e.lane,e.d-18-15*i);
   tell(g,e,'crownCrack',{gate:e.lane,phase:e.phase,hatchlings:3})
  }
 }
 return true;
}
const bounded=(v,lo,hi)=>Number.isInteger(v)&&lo<=v&&v<=hi;
export function validBossState(e,s,l,w){
 const p=e.skiffPlan,m=e.unmooredMotion,d=e.mantisUntil;
 if(!(s.scoreRevision>1))return !isNew(e.kind)&&p===undefined&&m===undefined&&d===undefined;
 if(d!==undefined&&(isBoss(e.kind)||!bounded(d,s.tick,s.tick+PULSE)))return false;
 if(p!==undefined&&(!p||e.kind!=='skiffB'||!e.phase||!bounded(p.i,0,2)||
    !bounded(p.due,s.tick,s.tick+39)||p.gate===e.lane||!l.routes[p.gate]||!w.lanes.includes(p.gate)))return false;
 if(m!==undefined&&(!m||e.kind!=='unmooredB'||!e.phase||
    !bounded(m.from,s.tick-LUNGE,s.tick+LUNGE_WAIT)||!bounded(m.until,s.tick,s.tick+LUNGE_WAIT+LUNGE)||m.until-m.from!==LUNGE))return false;
 if(e.kind==='mantisB'&&e.phase)return false;
 return true
}
