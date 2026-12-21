// Compare two legal defenses that differ at precisely one rank III fork.
// Each uses the same posting order and budget. Every wave is manual.
// Exclude harmless link pulses, empty surges and the patrol's trip home.
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {plan} from './bench.mjs';
import assert from 'node:assert/strict';

export function evaluate([id,mode,sequence,opening,post],omit=''){
 const site=post-1,queue=plan(id,sequence,opening);
 const key=queue.find(a=>a[0]==='build'&&a[1]===site)?.[2];
 if(!key)return null;
 if(omit==='post'){
  for(let i=queue.length-1;i>=0;i--)if(queue[i][1]===site)queue.splice(i,1)
 }else if(omit==='crown'){
  const ix=queue.findIndex(a=>a[0]==='upgrade'&&a[1]===site&&a[2]==null);
  if(ix<0)return null;
  queue.splice(ix,1)
 }
 let first=0,grade,work=0,last=0,peak=0;
 const spending=[];
 const waves=new Set(),pops=[];
 const g=new Game(id,e=>{
  if(e.kind==='pop')pops.push([g.s.wave+1,g.s.tick,e.what]);
  if(!first)return;
  const active=key==='buoy'?e.kind==='shot'&&e.relay===site:
   e.index===site&&e.grade>=4&&(
      key==='ram'?e.kind==='surge'&&e.changes.length:
      key==='bomb'?e.kind==='impact'&&e.affected.length:
      e.kind==='shot'&&!e.home
   );
  if(active){
   work++;waves.add(g.s.wave+1);last=g.s.wave+1;
  }
 },mode);
 const s=g.s;
 while(s.mode==='plan'){
  let purchases=0;
  while(queue.length){
    const [op,i,arg]=queue[0];
    if(!g[op](i,arg))break;
    queue.shift();purchases++;
    if(i===site&&!first&&s.towers[i]?.grade>=4){first=s.wave+1;grade=s.towers[i].grade}
  }
  spending.push([s.money,purchases]);
  if(!g.start())return null;
  while(s.mode==='sail'){
    g.step();
    assert.ok(s.tick<7200);
    peak=Math.max(peak,s.enemies.length)
  }
 }
 return {key,post,win:s.mode==='won',full:s.life===g.maxLife,life:s.life,stops:s.kills,end:s.wave+1,first,grade,
    crown:grade!==undefined?gear[key].crowns[grade-4]:null,work,activeWaves:waves.size,last,peak,
    spending,pops,uses:s.uses}
}

export function twin(row){
 const [id,mode,s,opening,post]=row;
 const switched=s.split(' ').map((token)=>+token.slice(1)===post?token.toUpperCase():token).join(' ');
 const base=s.split(' ').map((token)=>+token.slice(1)===post?token.toLowerCase():token).join(' ');
 if(switched===base)return null;
 const a=[id,mode,base,opening,post],b=[id,mode,switched,opening,post];
 const qa=plan(id,base,opening),qb=plan(id,switched,opening);
 if(qa.length!==qb.length||qa.filter((q,i)=>q[0]!==qb[i][0]||q[1]!==qb[i][1]||q[2]!==qb[i][2]).length!==1)return null;
 const valid=x=>x?.win&&x.full&&x.work>=10&&x.activeWaves>=4&&x.end-x.first>=4;
 const left=evaluate(a);if(!valid(left))return null;
 const right=evaluate(b);if(!valid(right))return null;
 if(JSON.stringify(left.spending)!==JSON.stringify(right.spending))return null;
 // Compare post-mastery timelines separately. Differences confined to
 // the earlier specialty transition cannot satisfy this condition.
 if(left.first!==right.first||left.pops.length!==right.pops.length)return null;
 const at=left.pops.findIndex(([wave,tick,kind],i)=>{
   const [other,step,who]=right.pops[i];
   return wave>=left.first&&other===wave&&(tick!==step||kind!==who)
 });
 if(at<0)return null;
 if(left.grade!==4||right.grade!==5||left.key!==right.key)return null;
 const strip=({pops,spending,...rest})=>rest;
 const removed=strip(evaluate(a,'post'));
 const rankIII=[strip(evaluate(a,'crown')),strip(evaluate(b,'crown'))];
 assert.equal(removed.key,left.key);
 return {row:a,left:strip(left),right:strip(right),
   firstDifference:{stop:at+1,left:left.pops[at],right:right.pops[at]},post:removed,rankIII}
}
