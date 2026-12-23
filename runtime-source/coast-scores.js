import {HZ,beasts} from './catalog.js';
import {chapters} from './navigation.js';
import {finalBoss,newBosses} from './bosses.js';
import {shoreSurface} from './score3-shore-surface.js';
import {reefAbyss} from './score3-reef-abyss.js';

export const COAST_SCORE=3;
export const pressurePilot=(id,mode,revision,free)=>revision===COAST_SCORE&&mode==="tempest"&&!free&&[0,1,4,18].includes(id);
// Shared Keel stats are balanced through these exact ranked Tempest finales.
export const pressurePilotV2=(id,mode,revision,free)=>revision===COAST_SCORE&&mode==='tempest'&&!free&&[0,1,2,3,4,5,6,7,18,19,20,21].includes(id);
export const coastLength=(chapter,mode)=>12+6*chapter+10*['classic','surge','tempest'].indexOf(mode);
const data={...shoreSurface,...reefAbyss};
const encoreNames=['First echo','Crossing tide','Wide wake','Shifting current','Close company','Far horizon'];
const round=n=>+n.toFixed(4);
const finite=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const text=n=>typeof n==='string'&&n.trim()===n&&n.length>0&&n.length<=180&&!/[<>]/.test(n);
const shuffleDelay=(seed,id,i,lane)=>((Math.imul(seed^Math.imul(id+1,1664525)^(i<<6)^lane,1103515245)+12345)>>>16)%10;

// Scheduling and pay are the only new inputs. The callers supply the exact
// registered board, and the prior stock score supplies the old health curve.
export function coastWaves(l,stock,mode,free,seed,movement,pressureV1=true,pressureV2=false){
 const tier=['classic','surge','tempest'].indexOf(mode),spec=data[l.id]?.[tier];
 if(!spec)return null;
 const count=coastLength(l.chapter,mode),old=stock.waves.length,source=free?spec.free:spec.campaign;
 const fail=(i,why)=>{throw Error('Score3 '+l.id+' '+mode+(free?' Freeplay':'')+' wave '+(i+1)+': '+why)};
 if(spec.campaign.length!==count||spec.free.length!==6)fail(-1,'wrong phase lengths');
 const previous=stock.waves.at(-1).scale;
 const ramp=i=>i<old?stock.waves[i].scale:previous*(1+.11*(i+1-old)/Math.max(1,count-old));
 const end=spec.campaign.at(-1).scale??ramp(count-1);
 return source.map((value,i)=>{
  let row=typeof value==='string'?{notation:value}:value;
  if(!pressureV1&&row){const {pressure,echoTicks,reinforcements,tailSwap,pressureName,pressureCue,...legacy}=row;row=legacy}
  if(!row||!!row.notation===!!row.voices)fail(i,'expected exactly one notation or voice list');
  const {notation,voices,pace=1,pay,name,cue,pressure=1,echoTicks=0,reinforcements=[],tailSwap,pressureName,pressureCue}=row;
  let scale=round(round(row.scale??(free?end*(.95+.036*i):ramp(i)))*pressure);
  if(!finite(scale,.45,previous*1.5)||!finite(pace,.8,1.2)||name!==undefined&&!text(name)||cue!==undefined&&!text(cue))fail(i,'invalid scale, timing or copy');
  if(pay!==undefined&&(!Number.isInteger(pay)||!finite(pay,0,145)||l.contract&&pay!==l.stipend))fail(i,'invalid clear pay');
  let w,queue;
  if(notation){
   if(!/^[A-Za-z.\/-]+$/.test(notation))fail(i,'invalid school notation');
   w=movement(l,notation,i,source.length,scale,free,0,free?6:Math.min(old,count));
   queue=w.queue.map(q=>({...q,tick:Math.round(q.tick*pace)}));
  }else{
   if(!Array.isArray(voices)||!voices.length||voices.length>28)fail(i,'invalid voice rows');
   queue=[];
   for(const [kind,lane,n,at,gap=0] of voices){
    if(!Object.hasOwn(beasts,kind)||!Number.isInteger(lane)||!l.routes[lane]||!Number.isInteger(n)||!finite(n,1,40)||!finite(at,0,90)||!finite(gap,0,16))fail(i,'invalid species, gate or voice timing');
    for(let j=0;j<n;j++)queue.push({kind,lane,tick:Math.round((at+j*gap)*HZ*pace)});
   }
  }
  if(!finite(pressure,1,1.12)||!Number.isInteger(echoTicks)||!finite(echoTicks,0,300)||!Array.isArray(reinforcements)||reinforcements.length>4||
    (free||tier!==2)&&(pressure!==1||echoTicks||reinforcements.length||tailSwap!==undefined))fail(i,'invalid late pressure');
  if(echoTicks)queue.push(...queue.map(q=>({...q,tick:q.tick+echoTicks})));
  if(tailSwap!==undefined){
   if(!Array.isArray(tailSwap)||tailSwap.length!==4)fail(i,'invalid tail swap');
   const [from,to,lane,n]=tailSwap;
   if(!Object.hasOwn(beasts,from)||!Object.hasOwn(beasts,to)||beasts[from].boss||beasts[to].boss||from===to||!Number.isInteger(lane)||!l.routes[lane]||!Number.isInteger(n)||!finite(n,1,8))fail(i,'invalid tail swap');
   const targets=queue.filter(q=>q.kind===from&&q.lane===lane).slice(-n);
   if(targets.length!==n)fail(i,'not enough tail swimmers');
   for(const q of targets)q.kind=to
  }
  for(const [kind,lane,n,at,gap] of reinforcements){
    if(!Object.hasOwn(beasts,kind)||beasts[kind].boss||!l.routes[lane]||!Number.isInteger(n)||!finite(n,1,8)||!Number.isInteger(at)||!finite(at,0,1800)||!Number.isInteger(gap)||!finite(gap,0,300))fail(i,'invalid escorted reinforcement');
    for(let j=0;j<n;j++)queue.push({kind,lane,tick:at+j*gap});
  }
  if(queue.length<3||queue.length>128||queue.some(q=>q.tick>3600||q.tick<0))fail(i,'wave exceeds playable bounds');
  for(const q of queue)q.tick+=(l.entryDelay?.[q.lane]||0)+(free?shuffleDelay(seed,l.id,i,q.lane):0);
  queue.sort((a,b)=>a.tick-b.tick);
  const pursuit=pressureV2&&i===source.length-1;
  if(pursuit){
   const reward=q=>q.reduce((n,x)=>n+beasts[x.kind].reward,0),before=reward(queue);
   const split=new Set(queue.filter(q=>['o','r','c','m'].includes(q.kind)).slice(-6));
   if(split.size!==6)fail(i,'final pursuit must replace six swimmers');
   queue=queue.flatMap(q=>split.has(q)?[{...q,kind:'f'},{...q,kind:q.kind==='o'?'f':'s',tick:q.tick+3}]:[q]);
   for(const q of queue)q.tick=Math.round(q.tick*.85);
   queue.sort((a,b)=>a.tick-b.tick);
   if(l.id===4){for(let j=0;j<24;j+=2)queue[j].lane=0;scale=round(scale*1.30)}
   if(reward(queue)!==before||queue.length>128)fail(i,'final pursuit changed total bounty or bounds');
  }
  const lanes=[...new Set(queue.map(q=>q.lane))].sort(),boss=queue.filter(q=>beasts[q.kind].boss);
  const expected=!free&&tier>0&&i===count-1&&l.id===chapters[l.chapter].ids.at(-1)?finalBoss[l.chapter]:null;
  if(expected?boss.length!==1||boss[0].kind!==expected:boss.length>0)fail(i,'boss outside its higher-tier region finale');
  if(expected==='skiffB'&&(lanes.length!==2||boss[0].lane!==0))fail(i,'Skiff requires both physical gates and starts at Gate A');
  return {name:expected?newBosses[expected].name:pressureName??name??(free?encoreNames[i]:w?.name??'Changing currents'),
   cue:pursuit?(l.id===4?'Both gates open. Faster swimmers chase the main school; cover both routes.':expected?newBosses[expected].info+' Faster escorts approach.':'A faster final pursuit. Keep a second line of defense.'):(pressureCue??cue??(expected?newBosses[expected].info:w?.cue??l.tip)),queue,lanes,scale,
   ...(pursuit?{swimmerSpeed:1.20}:{}),
   ...(expected?{alert:newBosses[expected].name+' · Boss'}:{}),...(pay===undefined?{}:{pay})};
 });
}
