import {gear} from './catalog.js';

// Keel fires down real channel centerlines, not as radial damage.
// Geometry comes from the start-of-wave refit and cannot drift on reload.
export const KEEL_WAVE=11;
const gap={classic:30,surge:64,tempest:108};
const memo=new WeakMap();
const sailing=g=>g.s.mode==='sail'||g.s.mode==='lost';
export const keelOffered=(g,wave=g.s.wave)=>!g.side&&!g.level.fixture&&(g.s.free||wave>=KEEL_WAVE);
export const keelDelay=(g,t)=>t.grade>=4?gap[g.s.difficulty]:gear.keel.levels[t.grade].delay;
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
 const max=t.grade>=4,a=gear.keel.levels[t.grade],slot=i+':'+t.grade,open=g.wave.lanes;
 const checkpoint=sailing(g)?s.checkpoint:null;
 let cache=memo.get(g);if(!cache)memo.set(g,cache=new Map());
 const found=cache.get(slot);
 if(checkpoint&&found?.checkpoint===checkpoint&&found.l===l)return found.out;
 const towers=checkpoint?checkpoint.towers:s.towers;
 const homes=[];
 towers.forEach((t,j)=>{
  const b=t?.type==='kiln'&&gear.kiln.levels[t.grade];
  if(b?.hold)homes.push({i:j,p:l.pads[j],r:b.range})
 });
 const key=[s.wave,open.join(),...homes.map(h=>h.i+':'+h.r)].join('/');
 if(found?.l===l&&found.key===key){found.checkpoint=checkpoint;return found.out}
 const near=(p,q,r)=>Math.hypot(p.x-q.x,p.y-q.y)<=r;
 const fringe=l.routes.map(r=>r.samples.findLastIndex(q=>homes.some(h=>near(h.p,q,h.r)))+17);
 const windows=[];
 for(const [lane,r]of l.routes.entries()){
  if(!open.includes(lane))continue;
  const tail=r.length-12, first=Math.max(22,fringe[lane]);
  for(let d=first;d<tail;){
   while(d<tail&&!near(p,r.samples[d],a.range))d++;
   const lo=d;
   while(d<tail&&near(p,r.samples[d],a.range))d++;
   if(d-lo<68)continue;
   const end=d-.5,q={lane,start:Math.max(lo,end-a.span),end};
   q.shared=max?shared(l,q,fringe):[];
   q.lanes=[lane];
   for(const peer of open){
    if(peer===lane)continue;
    const cross=q.shared[peer];if(cross&&[...cross.keys()].some(d=>d%8===0))q.lanes.push(peer)
   }
   windows.push(q)
  }
 }
 const score=q=>q.lanes.length*1000+(q.end-q.start)+160*(q.end/l.routes[q.lane].length);
 windows.sort((a,b)=>score(b)-score(a)||a.lane-b.lane);
 const first=windows[0],out=first?[first]:[];
 if(max&&first){
  const extra=q=>q.lanes.filter(lane=>!first.lanes.includes(lane)).length;
  const second=windows.filter(q=>q!==first&&extra(q)).sort((a,b)=>extra(b)-extra(a)||score(b)-score(a)||a.lane-b.lane)[0];
  if(second)out.push(second)
 }
 cache.set(slot,{l,key,out,checkpoint});
 return out
}
export function fireKeel(g,t,i,units,strike){
 const a=gear.keel.levels[t.grade], power={power:a.power},recharge=keelDelay(g,t),tick=g.s.tick;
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
