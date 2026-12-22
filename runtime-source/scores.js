import {HZ,beasts} from './catalog.js';
import {chapters} from './navigation.js';
import {newBosses,finalBoss} from './bosses.js';
import {COAST_SCORE} from './coast-scores.js';
export {COAST_SCORE} from './coast-scores.js';

export const LONG_SCORE=2;
export function scoreAllowed(mode,score){
 return score===1||score===COAST_SCORE||score===LONG_SCORE&&(mode==='surge'||mode==='tempest');
}
export const normalScore=()=>COAST_SCORE;

// Deliberate, readable formations. Campaign promotions do not depend
// on the seed of any earlier optional encore or the latest winning run.
const B=[
 ['fsd','ck','jmp','fsc','ch','grp'],
 ['fSc','jk','mfx','csp','oxh','phx'],
 ['rcf','ojm','csu','jrm','hox','prj'],
 ['jrc','mom','xfr','hcs','oro','pcj'],
];
const C=[
 ['cSr','fjk','mop','cxu','rjh','psx'],
 ['fmr','cjx','rot','huf','opr','jsm'],
 ['orm','jSr','uPx','ojr','hxj','rmc'],
 ['ojx','rSc','hmp','oxu','Prf','cmj'],
];
// Voice = [kind, count, interval seconds]. Capability is from existing roster.
const voices={f:['f',6,.71],r:['r',5,1.16],s:['s',12,.39],S:['s',17,.3],c:['c',6,1.41],j:['j',5,1.52],m:['m',3,2.54],o:['o',3,2.38],h:['h',1,0],k:['c',5,1.31],p:['o',4,2.47],u:['b',10,.67],d:['b',8,.63],g:['c',7,1.1],x:['f',9,.52],t:['r',5,.8],P:['o',5,1.81]};
// A promoted Old Hull must not inherit Soundless's recharge instructions.
const withoutSoundless=w=>w.queue.some(q=>q.kind==='w')?{
 ...w,cue:beasts.h.info,alert:beasts.h.name+' · Boss',
 queue:w.queue.map(q=>q.kind==='w'?{...q,kind:'h'}:q)
}:w;
function arc(l,phase,seed=1,free=false,promote) {
 const band=l.chapter,n=L=>L.routes.length;
 const bank=phase===1?B[band]:C[band];
 const last=l.waves.at(-1).scale;
 if(!phase) {
  return promote((1013904223^Math.imul(l.id+31,2654435761))>>>0).map((w,i)=>({
   ...withoutSoundless(w),name:['Beyond the break','The undertow','A second current','Close company','Changing tide','The far mark'][i],

   scale:+(w.scale*(l.routes.length>1&&l.routes.every(r=>r.length<610)?.88:1)).toFixed(4),
  }));
 }
 return bank.map((ch,i)=>{
  const queue=[], tactics=['Speed and containment','Plates press the line','Separate healers from the pack','Threats from both headings','A heavy lead and a fast chase','Hold the last turn'];
  const packed=i%2===0?.66:1.2;
  const salt=free?(seed>>>((i*5)%30))%17:0;
  let firstLane=n(l)>1?((l.id+i+Math.floor(salt/10))%n(l)):0;
  // Preserve Ferry Switch's alternate active lane each wave and short lanes elsewhere.
  const laneOrder=l.routes.map((r,lane)=>({len:r.length,lane})).sort((a,b)=>b.len-a.len);
  for(const [v,k] of [...ch].entries()) {
   const [kind,base,gap]=voices[k]; if(!beasts[kind])throw Error('panel: '+kind);
   const lane=l.id===4?((i+(phase===2?1:0))%2):n(l)===1?0:kind==='h'?laneOrder[0].lane:[firstLane,(firstLane+1)%n(l),(firstLane+n(l)-1)%n(l)][v];
   const slack=Math.min(4.6,(laneOrder[0].len-l.routes[lane].length)/170);
   const amount=base+(n(l)>1&&l.routes[lane].length<510&&base>4?-1:0)+(phase===2&&kind!=='h'&&base>2?1:0);
   const start=v*(n(l)===1?2.87:1.32)+slack+(n(l)>1?salt*.045:0);
   for(let j=0;j<amount;j++)queue.push({kind,lane,tick:Math.round((start+j*gap*packed)*HZ)});
  }
  queue.sort((a,b)=>a.tick-b.tick);
  return {name:free?['Farther out','Second tide','Skirmish line','Rolling water','Deep wake','Far horizon'][i]:tactics[i],cue:tactics[i],queue,lanes:[...new Set(queue.map(q=>q.lane))].sort(),scale:+(last*(phase===1?1.04+i*.031:1.09+i*.034)).toFixed(4)}
 });
}
export function longerScore(l,mode,seed,promote,free){
 const A=arc(l,0,1,false,promote), B=arc(l,1);
 if(free)return mode==='surge'?B:arc(l,2,seed,true);
 // The new chapter boss is a single final encounter, not extra bloat or a duplicate w.
 const original=l.waves.map((w,i)=> l.id===17&&i===l.waves.length-1?{
  ...withoutSoundless(w),name:'The Silent Crossing'
 }:w);
 if(l.id===chapters[l.chapter].ids.at(-1)) {
  const end=(mode==='surge'?A:B).at(-1),kind=finalBoss[l.chapter];
  const lane=kind==='skiffB'?0:l.routes.map((r,i)=>[r.length,i]).sort((a,b)=>b[0]-a[0])[0][1];
  // Replace the largest existing body in the showcase rather than piling on.
  const index=end.queue.findIndex(q=>q.kind==='h'||q.kind==='o');
  if(index>=0)end.queue.splice(index,1);
  end.queue.push({kind,lane,tick:Math.round(HZ*1.65)});
  end.queue.sort((a,b)=>a.tick-b.tick);
  end.lanes=[...new Set(end.queue.map(q=>q.lane))].sort();
  end.name=newBosses[kind].name;
  end.cue=newBosses[kind].info;
  end.alert=end.name+' · Boss';
  if(kind==='skiffB'){if(l.routes.length!==2)throw Error('Skiff finale requires two real gates');end.lanes=[0,1]}
 }
 return [...original,...A,...(mode==='tempest'?B:[])];
}
