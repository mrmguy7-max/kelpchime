import {bossHit} from './bosses.js';
import {gear,beasts,partners,linked,directed,HZ} from './catalog.js';
import {at,distance} from './routes.js';
import {fireKeel} from './keel.js';
import {quoteLoom,currentWireShots} from './loom-experiment.js';

const stat=t=>gear[t.type].levels[t.grade];
const sq=x=>x*x;
const near=(a,b)=>sq(a.x-b.x)+sq(a.y-b.y);
const xy=p=>({x:p.x,y:p.y});
const statsCache=new WeakMap();
const diff=(p,q)=>({x:q.x-p.x,y:q.y-p.y});
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const along=(p,q,r)=>{const len=Math.max(.01,distance(p,q));return {x:p.x+(q.x-p.x)*r/len,y:p.y+(q.y-p.y)*r/len}};
const normal=(p,q)=>{let d=diff(p,q),n=Math.hypot(d.x,d.y)||1;return {x:d.x/n,y:d.y/n}};
export const reach=(level,a)=>a.range*(level.id===8?1.21:1);
export const maxShove=kind=>beasts[kind].boss?46:96;

export const loomFollowDistance=(route,d)=>d+28<route.length?d+28:null;
export function displace(e,amount) {
  const step=Math.min(e.d,Math.max(0,maxShove(e.kind)-e.pushed),Math.max(0,amount));
  e.pushed+=step;e.d-=step;
  return step;
}
export function interrupt(e,ticks){
  if(e.stun>0||e.recovery>0||!ticks)return false;
  e.stun=Math.ceil(ticks);e.recovery=e.stun+(beasts[e.kind].boss?74:26);e.dash=0;
  return true;
}


export function accrue(e){
  e.high=Math.max(e.high,e.d);
  if(!e.traces?.length)return;
  for(const m of e.traces){
    const fresh=Math.max(0,e.high-m.end);
    m.end=Math.max(m.end,e.high);m.debt+=fresh*m.rate/100;
    const dealt=Math.floor(m.debt+.0000001);if(e.hp>0&&dealt>=e.hp)e.defeatedBy=m.by;e.hp-=dealt;m.debt=Math.max(0,m.debt-dealt);m.left--;
  }
  e.traces=e.traces.filter(m=>m.left>0);
}
function seam(level,a,b) {
  const ab=diff(a,b),out=[];
  level.routes.forEach((route,lane)=>{
    let prev=-1e4;
    for(let i=1;i<=route.length;i++){
      const c=route.samples[i-1],d=route.samples[i];
      const cd=diff(c,d),ac=diff(a,c),det=cross(ab,cd);
      if(Math.abs(det)<1e-7)continue;
      const t=cross(ac,cd)/det,u=cross(ac,ab)/det;
      if(t>.015&&t<.985&&u>=-.000001&&u<=1.000001&&i-prev>16){
        out.push({lane,d:i-1+u,...xy(d)});prev=i;
      }
    }
  });
  return out;
}
function anchors(level,index,t) {
  let mem=statsCache.get(level);
  if(!mem){mem=new Map();statsCache.set(level,mem)}
  const key=[index,t.type,t.grade].join('/');
  if(mem.has(key))return mem.get(key);
  const p=level.pads[index],a=stat(t),r=reach(level,a),opts=[];
  if(t.type==='loom'){
    level.pads.forEach((q,j)=>{
      if(j===index||near(p,q)>r*r)return;
      const cut=seam(level,p,q);
      if(cut.length)opts.push({key:j,label:'Post '+(j+1),end:xy(q),crossings:cut});
    });
    opts.sort((a,b)=>b.crossings.length-a.crossings.length||a.key-b.key);
  }else if(t.type==='ram'||t.type==='urchin'){
    level.routes.forEach((route,lane)=>{
      const valid=[];
      for(let d=0;d<route.length;d++){
        const j=near(p,route.samples[d]);if(j>r*r)continue;
        if(d&&j>near(p,route.samples[d-1]))continue;
        if(d<route.length&&j>near(p,route.samples[d+1]))continue;
        valid.push({d,dist:j});
      }
      const chosen=[];
      for(const q of valid.sort((x,y)=>x.dist-y.dist)){
        if(chosen.length>=3||chosen.some(d=>Math.abs(q.d-d)<74))continue;
        const d=Math.max(15,Math.min(route.length-15,q.d));chosen.push(d);
        opts.push({key:lane*10000+d,label:'Gate '+'ABC'[lane]+(chosen.length>1?' · '+chosen.length:''),lane,d,end:xy(at(route,d))});
      }
    });
    opts.sort((a,b)=>near(a.end,p)-near(b.end,p)||a.key-b.key);
  }
  mem.set(key,opts);
  return opts;
}




const archivedLevels=new WeakMap();
function inheritedBed(level,i,t){
  if(!level.reefTrial||t.type!=='urchin'||!t.uid||!t.traps||t.link==null)return [];
  if(!archivedLevels.has(level))archivedLevels.set(level,{...level,reefTrial:false,routes:level.previousRoutes});
  const original=anchors(archivedLevels.get(level),i,t).find(q=>q.key===t.link);
  if(!original)return [];
  return [{...original,label:'Saved '+original.label,end:xy(at(level.routes[original.lane],original.d))}]
}


const offered=new WeakMap();
function loomChoices(level,i,t,entries){
  if(offered.has(entries))return offered.get(entries);
  const origin=level.pads[i],broad=stat(t).strands===2;
  const profiles=entries.map(q=>({q,length:distance(origin,q.end),cuts:q.crossings,
    follows:broad?q.crossings.filter(c=>loomFollowDistance(level.routes[c.lane],c.d)!==null):[]}));
  function covers(a,b){
    let j=0;
    for(const c of a){
      while(b[j]&&(b[j].lane<c.lane||b[j].lane===c.lane&&b[j].d<c.d-8))j++;
      if(!b[j]||b[j].lane!==c.lane||b[j++].d>c.d+8)return false;
    }
    return true
  }
  const kept=profiles.sort((a,b)=>a.length-b.length||a.q.key-b.q.key).reduce((list,p)=>{
    if(!list.some(x=>x.length<=Math.min(p.length-36,p.length*.8)&&covers(p.cuts,x.cuts)&&covers(p.follows,x.follows)))list.push(p);
    return list
  },[]);
  const result=entries.filter(q=>kept.some(p=>p.q===q));
  offered.set(entries,result);
  return result
}
export function options(game,i,t) {
  if(!t||!game.level.pads[i])return [];
  if(directed.includes(t.type)){
    const entries=anchors(game.level,i,t);
    if(t.type==='loom')return loomChoices(game.level,i,t,entries);
    return entries.length?entries:inheritedBed(game.level,i,t)
  }
  if(!linked.includes(t.type))return [];
  const origin=game.level.pads[i],r=reach(game.level,stat(t));
  return game.s.towers.flatMap((partner,j)=>{
    const end=game.level.pads[j];
    if(!partner||!partners.includes(partner.type)||distance(origin,end)>r)return [];
    return [{key:j,label:gear[partner.type].name+' '+(j+1),end}];
  }).sort((a,b)=>near(origin,a.end)-near(origin,b.end)||a.key-b.key);
}


export function savedLink(g,i,t){
  if(!g.level.pads[i]||t.link==null)return;
  const list=t.type==='loom'?anchors(g.level,i,t):options(g,i,t);
  return list.find(x=>x.key===t.link)
}
export function compass(degrees){
  return Number.isFinite(degrees)&&degrees>=0&&degrees<=360?Math.round(degrees*10)%3600/10:null
}


export function carriageLead(g,i,t) {
 if(!t||(t.type!=='dart'&&t.type!=='lens'&&t.type!=='ember')||t.cooldown>7||g.relays?.get(i))return;
 const r=sq(reach(g.level,stat(t))),site=g.level.pads[i];
 const list=[];
 for(const e of g.s.enemies) {
   if(e.hp<=0)continue;
   const route=g.level.routes[e.lane];

   const d=predict(g,e,t.cooldown||(g.level.reefTrial?1:3));
   if(d>=route.length)continue;
   const meet=at(route,d);
   if(near(meet,site)<=r)list.push({id:e.id,lane:e.lane,max:e.max,kind:e.kind,d,meet})
 }
 const hit=priorities(g,t,list)[0];
 return hit?.meet
}
function predict(g,e,ticks){
 let d=e.d,dash=e.dash;
 const type=beasts[e.kind];
 for(let k=1;k<=ticks;k++){
   if(e.stun>=k)continue;
   if(e.kind==='r'&&(e.age+k)%90===55&&e.chill<=k)dash=15;
   const pace=1-(e.chill>k?e.slow:0)*(type.boss?.48:1);
   d+=(g.swimmerSpeed?.(e.kind)??type.speed)*pace*(dash?2.25:1)/HZ;
   if(dash)dash--
 }
 return d
}


export function interception(g,index,t) {
 const p=g.level.pads[index],radius=reach(g.level,stat(t));
 let best,score=Infinity;
 for(const e of g.s.enemies){
  if(e.hp<=0||near(p,g.point(e))>radius*radius)continue;
  const type=beasts[e.kind],r=g.level.routes[e.lane];


  const paceAhead=(g.swimmerSpeed?.(e.kind)??type.speed)/HZ;
  if(e.d<Math.min(27,stat(t).shove)&&near(at(r,e.d+paceAhead*12),p)<=sq(radius))continue;
  const d=predict(g,e,10);
  if(d>=r.length)continue;
  const meet=xy(at(r,d));
  if(near(meet,p)>sq(radius))continue;


  const rank=g.left(e)+(type.boss||e.pushed>=maxShove(e.kind)?2000:0);
  if(rank<score||(rank===score&&e.id<best.id)){best={id:e.id,meet};score=rank}
 }
 return best
}


export function autoRam(g,t){
  return t?.type==='ram'&&(g.level.reefTrial||t.tracking!=null&&t.tracking===t.link||
    (!t.uid&&t.link==null&&t.azimuth==null));
}
export function bearing(g,i,t=g.s.towers[i]){
  if(autoRam(g,t)){
    const stroke=t.uid&&g.s.flights.find(f=>f.type==='ram'&&f.uid===t.uid);
    if(stroke)return {end:stroke.meet||stroke.end,label:'Surging'};
    return options(g,i,t)[0]
  }
  if(t?.type==='ram'&&compass(t.azimuth)!=null){
    const r=reach(g.level,stat(t)),p=g.level.pads[i],a=(t.azimuth-90)*Math.PI/180;
    return {key:'bearing',label:t.azimuth+'°',end:{x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)}}
  }
  const opts=options(g,i,t);
  return (t?.type==='loom'&&t.uid?savedLink(g,i,t):opts.find(x=>x.key===t?.link))||opts[0];
}
export function mount(g,i,t,prefer){
  let opts=options(g,i,t),loom;
  if(t.type==='loom'&&prefer?.anchors){
    if(g.s.mode!=='plan'||!(loom=quoteLoom(g,i,t.grade,prefer.anchors)))return false;
    prefer=undefined;
  }
  if(directed.includes(t.type)&&!loom&&!opts.length)return false;
  if(prefer!=null&&!opts.some(p=>p.key===prefer))return false;
  if(loom)t.loomV1=loom.data;
  const automatic=t.type==='ram'&&g.level.reefTrial;
  if(automatic&&prefer!=null)return false;
  t.link=automatic?null:prefer??opts[0]?.key??null;
  if(t.type==='ram'&&!automatic&&prefer==null)t.tracking=t.link;
  t.uid=++g.s.uid;
  if(t.type==='urchin')resetTraps(g,i,t,g.s.mode==='plan');
  t.charge=g.s.mode==='plan'&&t.type==='kiln'?stat(t).tank:0;t.window=0;t.patrol=null;
  return true;
}
export function updateLinks(g){
  g.s.towers.forEach((t,i)=>{
    if(!t||!linked.includes(t.type))return;
    const opts=options(g,i,t);
    if(!opts.some(p=>p.key===t.link)) {t.link=opts[0]?.key??null;t.window=0}
  });
}
export function turn(g,i,preference){
  const t=g.s.towers[i];if(!g.active||!t||!Number.isInteger(i))return false;
  const opts=options(g,i,t);
  if(t.type==='ram'&&g.level.reefTrial)return false;
  if(t.type==='ram'&&preference&&typeof preference==='object'){
    if(preference.tracking===true){
      if(t.tracking||preference.degrees!=null)return false;
      delete t.azimuth;t.tracking=t.link;
      return true
    }
    const degrees=compass(preference.degrees);
    if(degrees===null||degrees===t.azimuth)return false;
    delete t.tracking;t.azimuth=degrees;
    return true;
  }
  const n=t.tracking?-1:opts.findIndex(x=>x.key===t.link);
  if(t.loomV1)return false;
  if(!opts.length||opts.length<2&&t.azimuth==null&&!t.tracking&&(t.type!=='loom'||n>=0))return false;
  const to=preference===undefined?opts[(n+1)%opts.length]:opts.find(x=>x.key===preference);
  if(!to||to.key===t.link&&t.azimuth==null&&!t.tracking)return false;
  delete t.tracking;delete t.azimuth;
  t.link=to.key;t.window=0;
  if(t.type==='urchin')resetTraps(g,i,t,g.s.mode==='plan');
  return true;
}
function resetTraps(g,i,t,full) {
  const a=stat(t),q=bearing(g,i,t);
  if(!q)return;
  const route=g.level.routes[q.lane];
  t.traps=Array.from({length:a.spots},(_,j)=>({
    d:Math.max(6,Math.min(route.length-8,q.d+21*(j-(a.spots-1)/2))),lane:q.lane,armed:full
  }));
  t.stock=full?a.stock:0;t.reload=reload(g,i,a.delay);t.deploy=0;
}
export function resetGear(g,t,i){
  if(t.type==='keel')delete t.crest;
  t.window=0;t.patrol=null;t.charge=t.type==='kiln'?stat(t).tank:0;
  if(t.type==='urchin')resetTraps(g,i,t,true);
}
export function refit(g,i){
  const t=g.s.towers[i];
  if(t.type==='urchin')resetTraps(g,i,t,g.s.mode==='plan');
  if(t.type==='kiln'&&g.s.mode==='plan')t.charge=stat(t).tank;
  if(g.level.reefTrial&&t.type==='ram'){t.link=null;return}
  if(directed.includes(t.type)&&!savedLink(g,i,t)){
    t.link=options(g,i,t)[0]?.key??null;
    if(t.tracking!=null)t.tracking=t.link;
  }
}
function event(g,t,i,targets,extra={}){
  const a=stat(t);
  g.emit({kind:'shot',type:t.type,index:i,uid:t.uid,grade:t.grade,range:a.radius||reach(g.level,a),
    targets:targets.map(e=>e.kind?{...xy(g.point(e)),id:e.id}:xy(e)),...extra});
}
export function strike(e,a,power=a.power,secondary=false,weak=1) {
  if(!e||e.hp<=0)return;
  const b=beasts[e.kind],armor=a.pierce||e.strip?0:b.armor||0;
  const weight=b.boss?a.bossBonus||a.heavy||1:b.armor?a.heavy||1:1;
  e.hp-=Math.max(1,Math.round(Math.max(1,power-armor)*weight*(1+e.vulnerable/100)*weak));
  if(a.stun&&!secondary)interrupt(e,b.boss?Math.ceil(a.stun/3):a.stun);
  if(a.burn&&a.burn>=e.heat){e.heat=a.burn;e.burn=60;e.pulse ||= 10}
  if(a.strip)e.strip=Math.max(e.strip,a.strip===true?60:a.strip);
  if(a.interrupt)e.dash=0;
  if(a.slow){
    if(e.slow<=a.slow){e.chill=a.slow<.35?21:43;e.slow=a.slow}
    e.dash=0;
    if(a.mark&&a.mark>=e.vulnerable){e.mark=43;e.vulnerable=a.mark}
  }
}
function ownedStrike(uid,e,a,power=a.power,secondary=false,weak=1){
  if(!e||e.hp<=0)return;
  const burn=a.burn&&a.burn>=e.heat;
  strike(e,a,power,secondary,weak);
  if(e.hp<=0)e.defeatedBy=uid;
  if(burn)e.burnBy=uid;
}
const reload=(g,i,n)=>Math.max(1,Math.round(n*g.reloadScale(i)));

export function prepare(g){
  g.relays=new Map();
  g.s.towers.forEach((t,i)=>{
    if(!t||!linked.includes(t.type))return;
    if(t.cooldown)t.cooldown--;
    if(t.window)t.window--;
    const j=t.link,other=g.s.towers[j];
    if(!other||!partners.includes(other.type)||t.type!=='buoy')return;
    const a=stat(t),site=g.level.pads[i],radius=reach(g.level,stat(other))*(a.reach||1);
    if(!t.cooldown&&g.s.enemies.some(e=>e.hp>0&&near(g.point(e),site)<=sq(radius))) {
      t.cooldown=reload(g,i,a.delay);t.window=a.window;event(g,t,i,[g.level.pads[j]],{partner:j});
    }
    if(t.window&&(!g.relays.has(j)||g.relays.get(j).boost<a.boost))
      g.relays.set(j,{index:i,site,boost:a.boost,reach:a.reach||1});
  });
}
function echo(g,t,i,first,power){
  if(!partners.includes(t.type))return;
  for(let j=0;j<g.s.towers.length;j++){
    const c=g.s.towers[j];if(!c||c.type!=='chorus'||c.link!==i||c.cooldown)continue;
    const a=stat(c),site=g.level.pads[j],p=g.point(first);
    const hits=g.s.enemies.filter(e=>e!==first&&e.hp>0&&(near(g.point(e),site)<=sq(reach(g.level,a))||near(g.point(e),p)<sq(88)));
    if(!hits.length)continue;
    hits.sort((a,b)=>g.left(a)-g.left(b)||a.id-b.id);hits.length=Math.min(hits.length,a.copies||1);
    c.cooldown=reload(g,j,a.delay);
    for(const e of hits)ownedStrike(c.uid,e,{strip:a.strip,pierce:true},Math.round(a.power+power*a.echo));
    event(g,c,j,hits,{partner:i});

    break;
  }
}
const stripeBack=-3,stripeTip=6;
function lineHits(g,a,b,width) {
  const length=distance(a,b),u=normal(a,b);
  return g.s.enemies.filter(e=>{
    if(e.hp<=0)return false;
    const v=diff(a,g.point(e)),d=dot(v,u);
    return d>=stripeBack&&d<=length+stripeTip&&Math.abs(cross(v,u))<=width;
  });
}
const ramGuide=new WeakMap();
function crossesStripe(a,b,limit,w){
  let lo=0,hi=1;
  for(const [p,q,min,max] of [[a.x,b.x,stripeBack,limit],[a.y,b.y,-w,w]]){
    if(p===q){if(p<min||p>max)return false;continue}
    const d=(min-p)/(q-p),e=(max-p)/(q-p);
    lo=Math.max(lo,Math.min(d,e));hi=Math.min(hi,Math.max(d,e));
    if(lo>hi)return false;
  }
  return true
}
// Actual finite strike stripe, intersected with every authored path segment.
// A forecast changes activity, not which gates are geometrically reachable.
export function ramTrailMask(g,i,t=g.s.towers[i]){
  if(t?.type!=='ram'||autoRam(g,t))return null;
  const aim=bearing(g,i,t);if(!aim)return null;
  const l=g.level,p=l.pads[i],a=stat(t),b=along(p,aim.end,reach(l,a));
  const key=i+':'+t.grade+':'+b.x+':'+b.y,old=ramGuide.get(l);
  if(old?.key===key)return old.mask;
  const u=normal(p,b),max=distance(p,b)+stripeTip,w=a.width,seen=q=>{
    const d=diff(p,q),x=dot(d,u),y=cross(d,u);
    return {x,y,out:(x<stripeBack?1:x>max?2:0)|(y< -w?4:y>w?8:0)}
  };
  let mask=0;
  for(const [i,r] of l.routes.entries()){
    let prior;
    for(const q of r.samples){
      const at=seen(q);
      if(!at.out||prior&&!(at.out&prior.out)&&crossesStripe(prior,at,max,w)){mask|=1<<i;break}
      prior=at;
    }
  }
  ramGuide.set(l,{key,mask});return mask
}
function fireTrap(g,t,i,a){
  if(t.stock<a.stock&&--t.reload<=0){t.stock++;t.reload=reload(g,i,a.delay)}
  if(t.deploy>0)t.deploy--;
  let triggered=false;
  for(const mine of t.traps) {
    if(!mine.armed&&!t.deploy&&t.stock){
      t.stock--;mine.armed=true;t.deploy=5;
    }
    if(!mine.armed)continue;
    const e=g.s.enemies.find(e=>e.hp>0&&e.lane===mine.lane&&Math.abs(e.d-mine.d)<10);
    if(e){ownedStrike(t.uid,e,a);mine.armed=false;event(g,t,i,[e],{detonate:true});triggered=true}
  }
  return triggered;
}
function trip(g,t,i,a){
  if(t.loomV1){
    const fired=currentWireShots(g,i,t);
    if(!fired?.victims.length)return;
    const targets=[],wire=[];
    for(const v of fired.victims){
      const e=g.s.enemies.find(q=>q.id===v.id);
      if(e){ownedStrike(t.uid,e,a,v.wire===1?a.power:Math.round(a.power*.8));targets.push(e);wire.push(v.wire)}
    }
    if(targets.length)event(g,t,i,targets,{end:fired.quote.points[0],ends:fired.quote.points,wire});
    return;
  }
  const target=bearing(g,i,t);if(!target)return;
  const hits=[],follow=[];
  for(const cut of target.crossings){
    for(const e of g.s.enemies){
      if(e.lane!==cut.lane||e.hp<=0||e.lastHigh>=cut.d||e.high<cut.d)continue;


      if(hits.includes(e))continue;
      hits.push(e);ownedStrike(t.uid,e,a);
    }
  }
  if(a.strands===2) {
    for(const e of g.s.enemies){
      if(e.hp<=0||hits.includes(e))continue;
      const extra=target.crossings.some(c=>{
        if(c.lane!==e.lane)return false;
        const d=loomFollowDistance(g.level.routes[c.lane],c.d);
        return d!==null&&e.lastHigh<d&&e.high>=d
      });
      if(extra){hits.push(e);follow.push(e.id);ownedStrike(t.uid,e,a,Math.round(a.power*.8))}
    }
  }
  if(hits.length)event(g,t,i,hits,{end:target.end,...(follow.length?{follow}:{})});
}
function patrol(g,t,i,a){
  const school=t.patrol;if(!school)return false;
  if(--school.wait>0)return true;
  if(!school.left){t.patrol=null;t.cooldown=reload(g,i,a.delay);return true}
  const base=school.base;
  const candidates=g.s.enemies.filter(e=>e.hp>0&&near(base,g.point(e))<=sq(reach(g.level,a)+25));
  candidates.sort((x,y)=>Number(school.seen.includes(x.id))-Number(school.seen.includes(y.id))||
    near(school.pos,g.point(x))-near(school.pos,g.point(y))||x.id-y.id);
  if(!candidates.length){school.left=0;school.wait=8;event(g,t,i,[base],{home:true,from:school.pos,duration:8});return true}
  const next=candidates[0],pos=xy(g.point(next)),hit=school.seen.includes(next.id);
  ownedStrike(t.uid,next,a,Math.round(a.power*(hit?.34:1)));
  const origin=school.pos;school.seen.push(next.id);school.pos=pos;school.left--;
  event(g,t,i,[next],{from:origin,homeAfter:!school.left?xy(base):null,duration:school.left?a.gap:12});
  school.wait=school.left?a.gap:12;return true;
}
function hitEcho(g,f,hit) {
  const owner=g.s.towers[f.index];
  if(!hit.length||!owner||owner.uid!==f.uid)return;
  echo(g,owner,f.index,hit.find(e=>e.id===f.victim)||hit[0],f.power)
}


export function settle(g){
  const s=g.s,remaining=[];
  for(const f of s.flights) {
    if(f.due>s.tick){remaining.push(f);continue}
    const a=gear[f.type].levels[f.grade];
    let hit=[];
    if(f.type==='bomb'){
      hit=s.enemies.filter(e=>e.hp>0&&near(g.point(e),f.end)<=sq(a.radius));
      for(const e of hit){const secondary=!!a.splash&&e.id!==f.victim;ownedStrike(f.uid,e,a,secondary?a.splash:f.power,secondary)}
      g.emit({kind:'impact',type:f.type,index:f.index,grade:f.grade,...f.end,range:a.radius,affected:hit.map(e=>e.id)});
      hitEcho(g,f,hit);
    }else if(f.type==='hook'){
      const r=f.back?a.width:a.width*.84;
      hit=lineHits(g,f.start,f.end,r);
      for(const e of hit)ownedStrike(f.uid,e,f.back?a:{...a,slow:0},Math.round(f.power*(f.back?.67:1)));
      if(!f.echoed&&hit.length)hitEcho(g,f,hit);
      if(!f.back){remaining.push({...f,due:s.tick+a.trip,back:true,echoed:hit.length>0})}
    }else if(f.type==='ram'){
      hit=lineHits(g,f.start,f.end,a.width);
      const changes=[];
      for(const e of hit){
        const info=beasts[e.kind],pos=xy(g.point(e)),d=e.d;
        const n=displace(e,info.boss?0:info.armor?Math.round(a.shove*.32):a.shove);
        ownedStrike(f.uid,e,a);
        if(n>0)changes.push({id:e.id,lane:e.lane,d,after:e.d,at:pos,to:xy(g.point(e))});
      }
      g.emit({kind:'surge',index:f.index,uid:f.uid,type:f.type,grade:f.grade,start:f.start,end:f.end,
        ...(f.meet?{meet:f.meet,victim:f.victim}:{}),
        targets:hit.map(e=>({...xy(g.point(e)),id:e.id})),changes});
    }
  }
  s.flights=remaining;
}
function flight(g,t,i,delay,start,end,extra={}){


  if(g.s.flights.length>=64)return false;


  const buoy=extra.relay!=null?g.s.towers[extra.relay]:null;
  const socket=buoy?{relayGrade:buoy.grade,relayUid:buoy.uid}:{};
  g.s.flights.push({type:t.type,index:i,grade:t.grade,uid:t.uid,due:g.s.tick+delay,
    start:xy(start),end:xy(end),...extra,...socket});
  return true
}
export function priorityOf(t){
  return t.aim==='First'&&partners.includes(t.type)&&(t.aimExtra==='Last'||t.aimExtra==='Weak')?t.aimExtra:t.aim
}
function priorities(g,t,inRange){
  const priority=priorityOf(t);
  return inRange.sort((e,f)=>{
    if(priority==='Hunt'&&(e.kind==='m')!==(f.kind==='m'))return e.kind==='m'?-1:1;
    if(priority==='Strong'&&e.max!==f.max)return f.max-e.max;
    if(priority==='Weak'&&e.hp!==f.hp)return e.hp-f.hp;
    const distance=g.left(e)-g.left(f);
    return (priority==='Last'?-distance:distance)||e.id-f.id
  });
}
export function fire(t,index,units) {
  const g=this,a=stat(t),p=g.level.pads[index],key=t.type;
  if(linked.includes(key))return;
  if(key==='keel')return fireKeel(g,t,index,units,(e,a)=>ownedStrike(t.uid,e,a));
  if(key==='urchin')return fireTrap(g,t,index,a);
  if(key==='loom')return trip(g,t,index,a);
  if(key==='kiln')t.charge=Math.min(a.tank,t.charge+1);
  if(key==='shoal'&&patrol(g,t,index,a))return;
  if(t.cooldown&&--t.cooldown)return;
  const relay=g.relays?.get(index),radius=reach(g.level,a);
  if(key==='ram'){
    if(autoRam(g,t)){
      const pick=interception(g,index,t);if(!pick)return;
      const end=along(p,pick.meet,radius);
      if(!flight(g,t,index,10,p,end,{meet:pick.meet,victim:pick.id}))return;
      t.cooldown=reload(g,index,a.delay);
      event(g,t,index,[pick.meet],{charge:true,until:g.s.tick+10,aim:pick.id});
      return
    }
    const aim=bearing(g,index,t);if(!aim)return;
    const end=along(p,aim.end,radius);
    const targets=lineHits(g,p,end,a.width);
    if(!targets.length)return;
    if(!flight(g,t,index,10,p,end))return;
    t.cooldown=reload(g,index,a.delay);
    event(g,t,index,[end],{charge:true,until:g.s.tick+10});
    return
  }
  const inRange=units.filter(e=>e.hp>0&&(near(g.point(e),p)<=sq(radius)||
    relay&&near(g.point(e),relay.site)<=sq(radius*relay.reach)));
  if(!inRange.length)return;
  if(key==='well'){


    for(let n=inRange.length-1;n>=0;n--)if(inRange[n].traces.some(m=>m.by===t.uid||m.site===index))inRange.splice(n,1);
    if(!inRange.length)return
  }
  if(key==='kiln'&&a.hold&&inRange.length<a.hold&&t.charge<a.tank)return;
  priorities(g,t,inRange);
  const first=inRange[0],center=g.point(first);
  const projection=!!(relay&&near(center,relay.site)<=sq(radius*relay.reach));
  const origin=projection?relay.site:p;
  const info={from:xy(origin),relay:projection?relay.index:null,aim:first.id};
  const power=Math.round(a.power*(projection?relay.boost:1));
  t.cooldown=reload(g,index,a.delay);
  const targets=inRange.slice(0,a.shots||a.marks||1);
  switch(key) {
    case 'bomb':{
      const duration=19;
      const pace=first.stun?0:(g.swimmerSpeed?.(first.kind)??beasts[first.kind].speed)*(1-first.slow)*(first.dash?1.6:1);
      const end=at(g.level.routes[first.lane],first.d+pace*duration/HZ);
      if(flight(g,t,index,duration,origin,end,{victim:first.id,power,relay:info.relay}))event(g,t,index,[end],{...info,duration});
      break;
    }
    case 'hook': {
      const end=along(origin,center,radius*(projection?relay.reach:1));
      if(flight(g,t,index,a.trip,origin,end,{back:false,power,relay:info.relay}))event(g,t,index,[end],{...info,duration:2*a.trip});
      break;
    }
    case 'shoal':{
      t.patrol={base:xy(origin),pos:xy(center),left:a.visits-1,wait:a.gap,seen:[first.id]};
      ownedStrike(t.uid,first,a,power);event(g,t,index,[first],{...info,duration:a.gap});break;
    }
    case 'well':{
      for(const e of targets)e.traces.push({by:t.uid,site:index,end:e.high,rate:power*(beasts[e.kind].boss?a.bossBonus||1:1),left:a.span,debt:0});
      event(g,t,index,targets,info);break;
    }
    case 'kiln':{
      const pressure=t.charge/a.tank;
      const attack=pressure<1&&a.hold?{...a,pierce:false,stun:0}:a;
      for(const e of inRange)ownedStrike(t.uid,e,attack,Math.floor(power*(.45+a.bonus*pressure*pressure)));
      t.charge=0;
      event(g,t,index,inRange.slice(0,4),{...info,pressure});break;
    }
    default:{
      while(a.links&&targets.length<a.links) {
        const from=g.point(targets.at(-1));
        let next,nearest=sq(a.jump);
        for(const e of units) {
          if(e.hp<=0||targets.includes(e))continue;
          const d=near(g.point(e),from);
          if(d<nearest||(d===nearest&&!next)){next=e;nearest=d}
        }
        if(!next)break;
        targets.push(next);
      }
      const hits=key==='kelp'?inRange:a.radius?units.filter(e=>e.hp>0&&near(g.point(e),center)<=sq(a.radius)):targets;
      for(const e of hits)ownedStrike(t.uid,e,a,power,false,g.s.scoreRevision>1&&['dart','lens','ember'].includes(key)?bossHit(g,e,origin):1);
      event(g,t,index,targets,info);
    }
  }
  if(key!=='bomb'&&key!=='hook')echo(g,t,index,first,power);
}
