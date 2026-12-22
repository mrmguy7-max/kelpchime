import {Game,rank,invested} from '../docs/game.js';
import {gear,types} from '../docs/catalog.js';
import {levelFor} from '../docs/levels.js';
import {distance} from '../docs/routes.js';
import {reach} from '../docs/tactics.js';
export const symbol={d:'dart',b:'bomb',k:'kelp',p:'lens',a:'arc',e:'ember',y:'buoy',c:'chorus',h:'hook',u:'urchin',s:'shoal',t:'loom',q:'kiln',r:'ram',w:'well'};
const coverMemo=new Map();
export function coverage(id,key,i,rank=1,layout){
  const n=JSON.stringify([id,key,i,rank,layout===undefined?'current':layout]);if(coverMemo.has(n))return coverMemo.get(n);
  const l=levelFor(id,'classic',1,false,1,layout),p=l.pads[i],a=gear[key].levels[rank],r=reach(l,a);
  let hits=l.routes.map(route=>route.samples.filter(q=>distance(p,q)<r).length);
  if(key==='loom'){
    const g=new Game(id,undefined,'classic',{layout});let best=g.options(i,{type:key,grade:0})[0];hits=l.routes.map((_,j)=>best?.crossings.filter(q=>q.lane===j).length*165||0)
  }
  if(l.gold.includes(i))hits=hits.map(n=>n*1.27);
  coverMemo.set(n,hits);return hits;
}
function select(id,code,pads,used,lean,spin,specialization,layout){
  const l=levelFor(id,'classic',1,false,1,layout),key=symbol[code[0]],fixed=Number(code.slice(1))-1;
  if(Number.isFinite(fixed)&&fixed>=0)return fixed;
  const score=i=>{
    const hits=coverage(id,key,i,0,layout),up=coverage(id,key,i,1,layout),master=coverage(id,key,i,specialization?5:4,layout);
    return hits.reduce((s,r,j)=>{
      const f=(1+lean/(1+used[j]/135))*(1+(l.waves[0].lanes.includes(j)&&used[j]===0 ? .12 : 0));
      return s+(r*.44+up[j]*.39+master[j]*.17)*f;
    },0)*(1+Math.cos((spin+1)*17*(i+11))*Math.min(.23,spin*.021));
  };
  return pads.reduce((b,j)=>b===-1||score(j)>score(b)?j:b,-1);
}
export function plan(id,sequence,opening=2,lean=2,spin=0,limit=99,layout) {
  const l=levelFor(id,'classic',1,false,1,layout),all=l.pads.map((_,i)=>i),slots=[],used=l.routes.map(()=>0);
  const entries=sequence.split(' ').filter(x=>l.open.includes(symbol[x[0].toLowerCase()]));
  if(!entries.length)return [];
  for(let n=0;n<Math.min(limit,l.pads.length);n++){
    const token=entries[n%entries.length],k=token[0],sym=k.toLowerCase(),type=symbol[sym];
    const pos=select(id,sym+token.slice(1),all,used,lean,spin,k!==sym,layout);
    if(!all.includes(pos))break;
    all.splice(all.indexOf(pos),1);
    const amount=coverage(id,type,pos,1,layout);amount.forEach((v,j)=>used[j]+=v);
    slots.push([pos,type,k===sym?0:1]);
  }
  const queue=[];
  function buy(j){if(slots[j])queue.push(['build',slots[j][0],slots[j][1]])}
  function up(j,n=0){if(slots[j])queue.push(['upgrade',slots[j][0],n===1?slots[j][2]:n===2?undefined:0])}
  if(opening===0)for(let j=0;j<slots.length;j++){buy(j);up(j);up(j,1);up(j,2)}
  else{
    for(let j=0;j<opening;j++)buy(j);
    for(let j=0;j<opening;j++)up(j);
    for(let j=0;j<opening;j++){up(j,1);if(j===0)up(j,2)}
    for(let j=1;j<opening;j++)up(j,2);
    for(let j=opening;j<slots.length;j++){buy(j);up(j);up(j,1);up(j,2)}
  }
  return queue;
}
export function run(id,mode,queue,{bell=false,restore=false,trace=false,free=false,seed=1,revision=1,layout}={}){
  let g=new Game(id,undefined,mode,{free,seed,revision,layout}),s=g.s;
  let master=0,total=0,highest=0,blocked='',out=[],orders=queue.slice(),maxShots=0;
  while(s.mode==='plan'){
    let w=s.wave,acts=[],rings=[];
    while(orders.length) {
      const [fn,i,k]=orders[0];
      if(!g[fn](i,k)){blocked=[fn,i,k].join(':');break}
      acts.push(orders.shift());if(fn==='upgrade'&&!master&&rank(s.towers[i])===4)master=w+1;
    }
    const cash=s.money;
    if(!g.start())throw Error('cannot launch');
    while(s.mode==='sail'){
      if(bell&&s.bell&&s.enemies.length&&s.enemies.some(e=>g.left(e)<(e.kind==='w'?150:62))){
        if(g.ring())rings.push(s.tick)
      }
      g.step();
      if(restore&&s.tick>0&&s.tick%187===0&&s.mode==='sail'){
        let restored=Game.restore(s);if(!restored)throw Error('invalid restore '+id+' '+w+' '+s.tick);
        g=restored;s=g.s;g.paused=false
      }
      total++;highest=Math.max(highest,s.enemies.length);maxShots=Math.max(maxShots,s.flights.length);
      if(s.tick>7500)throw Error('timeout '+id+' '+w);
    }
    out.push({w:w+1,cash,acts,rings,hp:s.life,leaks:s.leaks.join(''),receipt:s.receipt});
  }
  return {id,mode,win:s.mode==='won',n:s.wave+1,hp:s.life,cash:s.money,stops:s.kills,master,highest,maxShots,total,spent:s.towers.filter(Boolean).reduce((n,t)=>n+invested(t),0),order:out,blocked,defense:s.towers.map(t=>t?t.type[0]+t.grade:'..').join(' '),...(trace?{game:g}:{})}
}
export function notation(r){return r.order.map(w=>w.acts.map(([fn,i,k])=>(fn==='build'?Object.keys(symbol).find(s=>symbol[s]===k):k===undefined?'z':k===1?'y':'+')+(i+1)).join(' ')).join('|')}
