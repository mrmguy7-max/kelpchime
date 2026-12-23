import {gear} from './catalog.js';

// Keel fires down real channel centerlines, not as radial damage.
// Geometry comes from the start-of-wave refit and cannot drift on reload.
export const KEEL_WAVE=11;
const gap={classic:30,surge:64,tempest:108};
const memo=new WeakMap(), forecast=new WeakMap(), choicesMemo=new WeakMap();
const sailing=g=>g.s.mode==='sail'||g.s.mode==='lost';
// Manual coordinates use the same rounded route midpoint as the actual solver.
export const keelMatches=(q,aim)=>!!q&&!!aim&&q.lane===aim.lane&&Math.abs(Math.round((q.start+q.end)/2)-aim.point)<=35;
export const keelOffered=(g,wave=g.s.wave)=>g.side?.sandbox||!g.side&&!g.level.fixture&&(g.s.free||wave>=KEEL_WAVE);
// A saved active crest keeps the original timing and damage until that wave finishes.
const currentCadence=(g,t)=>g.s.scoreRevision===3&&(!sailing(g)||t.keelCadenceV1===1);
export const keelDelay=(g,t)=>currentCadence(g,t)?(t.grade>=4?54:Math.round(gear.keel.levels[t.grade].delay*.85)):t.grade>=4?gap[g.s.difficulty]:gear.keel.levels[t.grade].delay;
export const keelPower=(g,t)=>currentCadence(g,t)?(t.grade>=4?600:Math.round(gear.keel.levels[t.grade].power*.85)):gear.keel.levels[t.grade].power;
// The same restriction guards actual purchases and explains a blocked pick.
export const keelRestriction=g=>g.s.towers.some(t=>t?.type==='keel')?'cap':g.s.mode!=='plan'?'wave':'';
export const keelReason={cap:'One Leviathan Keel per watch',wave:'Build Keel between waves'};
export const keelBuy=(g,i)=>keelOffered(g)&&!keelRestriction(g)&&!!keelOutlets(g,i,{grade:0}).length;

function shared(l,q,fringe){
 const main=l.routes[q.lane],grid=new Map(),key=(x,y)=>x+':'+y;
 for(let n=Math.ceil(q.start);n<q.end;n++){
  const p=main.samples[n],k=key(Math.round(p.x),Math.round(p.y));
  const stack=grid.get(k)||[];stack.push(n);grid.set(k,stack)
 }
 return l.routes.map((r,lane)=>{
  if(lane===q.lane)return null;
  const answer=new Map();let run=[];
  const flush=()=>{if(run.length>=42)for(const [from,to]of run)answer.set(from,to);run=[]};
  const d0=Math.max(Math.round(r.length*.47),fringe[lane]);
  for(let m=d0;m<r.length-14;m++){
   const p=r.samples[m],x=Math.round(p.x),y=Math.round(p.y);
   let best=null,dmin=Infinity;
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const n of grid.get(key(x+i,y+j))||[]){
    const v=main.samples[n],d=Math.hypot(v.x-p.x,v.y-p.y);
    if(d<dmin&&d<=2.4&&Math.cos(v.heading-p.heading)>.96){best=n;dmin=d}
   }
   if(best==null){flush();continue}
   if(run.length&&(best-run.at(-1)[1]>2||best-run.at(-1)[1]<0))flush();
   run.push([m,best])
  }
  flush();return answer
 });
}
export const keelPosition=(q,e)=>e.lane===q.lane?e.d:q.shared[e.lane]?.get(Math.round(e.d))??NaN;

export function keelOutlets(g,i,t){
 const {level:l,s}=g,p=l.pads[i];if(!p)return [];
 const slot=i+':'+t.grade,open=g.wave.lanes;
 const checkpoint=sailing(g)?s.checkpoint:null;
 let cache=memo.get(g);if(!cache)memo.set(g,cache=new Map());
 const found=cache.get(slot);
 if(checkpoint&&found?.checkpoint===checkpoint&&found.l===l)return found.out;
 const towers=checkpoint?checkpoint.towers:s.towers;
 const homes=holders(l,towers);
 const aim=checkpoint?checkpoint.towers[i]?.keelAim:t.keelAim;
 const autoV2=checkpoint?checkpoint.towers[i]?.keelAutoV2===1:true;
 const key=[s.wave,open.join(),autoV2,aim?.lane,aim?.point,...homes.map(h=>h.i+':'+h.r)].join('/');
 if(found?.l===l&&found.key===key){found.checkpoint=checkpoint;return found.out}
 const out=solve(l,p,t.grade,open,homes,aim,false,autoV2,g.wave.queue);
 cache.set(slot,{l,key,out,checkpoint});
 return out
}
function holders(l,towers){
 return towers.flatMap((t,i)=>{
  const a=t?.type==='kiln'&&gear.kiln.levels[t.grade];
  return a?.hold?[{i,p:l.pads[i],r:a.range}]:[]
 })
}
function solve(l,p,grade,open,homes,aim,enumerate=false,autoV2=false,queue=[]){
 const max=grade>=4,a=gear.keel.levels[grade];
 const near=(p,q,r)=>Math.hypot(p.x-q.x,p.y-q.y)<=r;
 const fringe=l.routes.map(r=>r.samples.findLastIndex(q=>homes.some(h=>near(h.p,q,h.r)))+17);
 const windows=[],alternatives=[];
 for(const [lane,r]of l.routes.entries()){
  if(!open.includes(lane))continue;
  const tail=r.length-12, first=Math.max(22,fringe[lane]);
  for(let d=first;d<tail;){
   while(d<tail&&!near(p,r.samples[d],a.range))d++;
   const lo=d;
   while(d<tail&&near(p,r.samples[d],a.range))d++;
   if(d-lo<68)continue;
   const end=d-.5;
   function make(start,last){
    const q={lane,start,end:last};
    q.shared=max?shared(l,q,fringe):[];
    q.lanes=[lane];
    for(const peer of open){
     if(peer===lane)continue;
     const cross=q.shared[peer];if(cross&&[...cross.keys()].some(d=>d%8===0))q.lanes.push(peer)
    }
    return q
   }
   const span=Math.min(a.span,end-lo),late=end-span;
   const lateQ=make(late,end);windows.push(lateQ);
   if(enumerate||aim||autoV2){
    const starts=late-lo>=100?[lo,(lo+late)/2,late]:late-lo>=45?[lo,late]:[late];
    for(const start of starts){
     const q=start===late?lateQ:make(start,start+span);
     alternatives.push(q)
    }
   }
  }
 }
 const point=q=>Math.round((q.start+q.end)/2);
 const key=q=>({lane:q.lane,point:point(q)});
 if(enumerate)return alternatives.sort((a,b)=>a.lane-b.lane||a.start-b.start).map(key);
 // Legacy checkpoints preserve the old downstream score exactly so an
 // in-flight crest never changes phase or starting point after update.
 const oldScore=q=>q.lanes.length*1000+(q.end-q.start)+160*(q.end/l.routes[q.lane].length);
 const traffic=l.routes.map((_,lane)=>Math.max(1,queue.filter(s=>s.lane===lane).length));
 // Expected contact opportunity: useful covered route length, weighted by
 // scheduled swimmers. Earlier coverage gets a modest tie-break, so surviving
 // swimmers can still be caught by defenses farther down the route.
 const scores=new Map();
 const opportunity=q=>{
  if(scores.has(q))return scores.get(q);
  const n=q.lanes.reduce((total,lane)=>{
   const primary=lane===q.lane,cross=q.shared[lane],length=primary?q.end-q.start:cross?.size||0;
   const keys=primary?null:[...cross.keys()];
   const middle=primary?(q.start+q.end)/2:keys.length?(keys[0]+keys.at(-1))/2:l.routes[lane].length;
   return total+traffic[lane]*length*(1+.16*(1-middle/l.routes[lane].length))
  },0);scores.set(q,n);return n
 };
 const score=autoV2?opportunity:oldScore;
 if(!autoV2)windows.sort((a,b)=>score(b)-score(a)||a.lane-b.lane);
 const auto=autoV2?[...alternatives].sort((a,b)=>score(b)-score(a)||a.lane-b.lane||a.start-b.start)[0]:windows[0];
 const manual=aim&&alternatives.filter(q=>q.lane===aim.lane).sort((a,b)=>Math.abs(point(a)-aim.point)-Math.abs(point(b)-aim.point))[0];
 // An inactive or shifted/blocked preferred stretch falls back to Auto for this wave;
 // retain the preference, rather than silently jumping to another gate.
 const selected=keelMatches(manual,aim);
 const first=selected?manual:auto,out=first?[first]:[];
 if(max&&first){
  const extra=q=>q.lanes.filter(lane=>!first.lanes.includes(lane)).length;
  const separate=selected||autoV2;
  const second=(separate?alternatives:windows).filter(q=>q!==first&&extra(q)&&(!separate||!q.lanes.some(n=>first.lanes.includes(n)))).sort((a,b)=>extra(b)-extra(a)||score(b)-score(a)||a.lane-b.lane)[0];
  if(second)out.push(second)
 }
 return out
}
// Store a stable route coordinate, not a volatile option number. Auto is absence of a choice.
export function validKeelAim(l,t){
 const a=t.keelAim;
 if(t.keelAutoV2!==undefined&&(t.type!=='keel'||t.keelAutoV2!==1))return false;
 if(t.keelCadenceV1!==undefined&&(t.type!=='keel'||t.keelCadenceV1!==1))return false;
 return a===undefined||t.type==='keel'&&a&&Object.keys(a).length===2&&Number.isInteger(a.lane)&&a.lane>=0&&a.lane<l.routes.length&&Number.isInteger(a.point)&&a.point>=22&&a.point<l.routes[a.lane].length-12
}
export function keelChoices(g,i,t){
 const {level:l,s}=g,p=l.pads[i];if(!p)return [];
 const homes=holders(l,s.towers),key=[i,t.grade,s.wave,g.wave.lanes.join(),...homes.map(h=>h.i+':'+h.r)].join('/');
 const old=choicesMemo.get(g);if(old?.l===l&&old.key===key)return old.options;
 const options=solve(l,p,t.grade,g.wave.lanes,homes,undefined,true);choicesMemo.set(g,{l,key,options});return options
}
export function keelChoiceIndex(g,i,t){
 if(!t.keelAim)return -1;
 const opts=keelChoices(g,i,t),a=t.keelAim;
 let best=-1,dist=36;
 opts.forEach((q,j)=>{const d=Math.abs(q.point-a.point);if(q.lane===a.lane&&d<dist){best=j;dist=d}});
 return best
}
export function cycleKeel(g,i){
 const t=g.s.towers[i];if(g.s.mode!=='plan'||!g.active||t?.type!=='keel')return false;
 const list=keelChoices(g,i,t);if(list.length===1&&g.level.routes.length===1&&!t.keelAim)return false;
 if(!list.length){if(!t.keelAim)return false;delete t.keelAim;return true}
 // Start with a genuinely different stretch if possible. The currently
 // automatic one remains a deliberate manual choice at the end of the cycle.
 const auto=keelOutlets(g,i,{...t,keelAim:undefined})[0];
 const ai=list.findIndex(q=>auto&&q.lane===auto.lane&&Math.abs(q.point-(auto.start+auto.end)/2)<=.5);
 const order=ai<0?list:[...list.slice(ai+1),...list.slice(0,ai+1)];
 const current=keelChoiceIndex(g,i,t),at=order.indexOf(list[current]);
 if(t.keelAim&&(at<0||at===order.length-1))delete t.keelAim;else t.keelAim={...order[at+1]};
 return true
}
// Read-only forecasts use the same solver, not the frozen in-combat cache.
const gates=q=>[...q.lanes].sort().join('');
const labels=paths=>paths.map(q=>[...q.lanes].sort().map(i=>'ABC'[i]).join('+')).join(' / ');
export function pressureQuote(g,i,branch){
 const {s,level:l}=g,t=s.towers[i],k=s.towers.findIndex(t=>t?.type==='keel');
 if(t?.type!=='kiln'||k<0||branch!==1||![1,3].includes(t.grade)||!['plan','sail'].includes(s.mode))return;
 const keel=s.towers[k],wave=s.wave+(s.mode==='sail'?1:0),open=l.waves[wave]?.lanes;
 if(!open)return;
 const grade=t.grade+2,homes=holders(l,s.towers),stamp=[s.runId,s.mode,wave,t.uid,t.grade,k,keel.uid,keel.grade,keel.keelAim?.lane,keel.keelAim?.point,
  ...homes.map(({i,r})=>i+':'+r)].join('/');
 const old=forecast.get(g);
 if(old?.l===l&&old.stamp===stamp)return old.quote;
 const base=homes.filter(h=>h.i!==i),p=l.pads[k],g0=keel.grade;
 const queue=l.waves[wave].queue;
 const a=solve(l,p,g0,open,homes,keel.keelAim,false,true,queue),b=solve(l,p,g0,open,[...base,{p:l.pads[i],r:gear.kiln.levels[grade].range}],keel.keelAim,false,true,queue);
 const chosen=paths=>paths.some(q=>keelMatches(q,keel.keelAim));
 const lostChoice=chosen(a)&&!chosen(b);
 const before=labels(a)+(lostChoice?' (selected stretch)':''),after=labels(b)+(lostChoice&&b.length?' (Auto stretch)':''),covered=new Set(b.flatMap(q=>q.lanes));
 const loss=lostChoice||b.length<a.length||a.some(q=>q.lanes.some(n=>!covered.has(n)));
 const quote=loss?{stamp,branch,wave:wave+1,before,after,zero:!b.length,...(lostChoice?{lostChoice}:{}),live:s.mode==='sail',
  price:g.upgradeCost(t),
  safe:t.grade===1&&a.map(gates).join()===solve(l,p,g0,open,base,keel.keelAim,false,true,queue).map(gates).join(),
  name:t.grade===1?'Reservoir':'High tide'}:undefined;
 forecast.set(g,{l,stamp,quote});
 return quote
}
export function keelPressureBlock(g,i){
 if(!keelOffered(g)||keelRestriction(g)||!g.level.pads[i]||keelOutlets(g,i,{grade:0}).length)return '';
 const {level:l,s}=g,p=l.pads[i],open=g.wave.lanes,homes=holders(l,s.towers);
 if(!homes.length||!solve(l,p,0,open,[]).length)return '';
 const sites=homes.filter(h=>solve(l,p,0,open,homes.filter(x=>x!==h)).length).map(h=>h.i+1);
 return sites.length===1?'Brine Kiln at site '+sites[0]+' blocks this wave’s outlet.':'Kiln pressure blocks this wave’s outlet.'
}
export function fireKeel(g,t,i,units,strike){
 const a=gear.keel.levels[t.grade], power={power:keelPower(g,t)},recharge=keelDelay(g,t),tick=g.s.tick;
 const windows=keelOutlets(g,i,t), phases=t.crest??=windows.map(()=>({next:0,cursor:null,seen:[]}));
 const seenOnTick=new Set();
 for(const [j,q]of windows.entries()){
  const phase=phases[j];
  if(phase.cursor===null&&tick<phase.next)continue;
  const people=[];
  for(const e of units){
   if(e.hp<=0||g.left(e)<=0||seenOnTick.has(e.id))continue;
   const d=keelPosition(q,e);
   if(d>=q.start&&d<q.end)people.push({e,d})
  }
  if(phase.cursor===null){
   if(!people.some(p=>p.d<q.end-20))continue;
   phase.cursor=q.start;phase.next=tick+recharge;
   g.emit({kind:'crest',index:i,outlet:j})
  }
  const next=Math.min(q.end,phase.cursor+25),lo=Math.max(q.start,phase.cursor-9),hi=Math.min(q.end,next+9);
  const contacts=people.filter(({e,d})=>d>=lo&&d<=hi&&!phase.seen.includes(e.id)).sort((x,y)=>y.d-x.d||x.e.id-y.e.id);
  for(const {e}of contacts){
   if(phase.seen.length>=a.cap)break;
   phase.seen.push(e.id);seenOnTick.add(e.id);strike(e,power)
  }
  phase.cursor=next;
  if(next===q.end||phase.seen.length>=a.cap){phase.cursor=null;phase.seen=[]}
 }
}
export function validKeelPhase(g,t,i){
 const paths=keelOutlets(g,i,t),s=g.s,delay=keelDelay(g,t),cap=gear.keel.levels[t.grade].cap;
 return Array.isArray(t.crest)&&t.crest.length===paths.length&&t.crest.every((p,i)=>{
  const q=paths[i],started=p?.next-delay;
  return p&&Number.isInteger(p.next)&&p.next>=0&&p.next<=s.tick+delay&&
   Array.isArray(p.seen)&&p.seen.length<cap&&new Set(p.seen).size===p.seen.length&&
   p.seen.every(n=>Number.isInteger(n)&&n>=1&&n<=s.serial)&&
   (p.cursor===null?!p.seen.length:Number.isInteger((p.cursor-q.start)/25)&&
     p.cursor>q.start&&p.cursor<q.end&&started>=1&&p.cursor===q.start+25*(s.tick-started+1))
 })
}
