import {levelFor,levels} from './levels.js';
import {hasLayout} from './map-layout.js';
import {scoreAllowed} from './scores.js';
import {pressurePilot,pressurePilotV2} from './coast-scores.js';
import {bossTick,bossMotion,bossResolve,validBossState} from './bosses.js';
import {at} from './routes.js';
import {compass,displace,interrupt,accrue,fire,settle,prepare,mount,refit,turn,updateLinks,options,bearing,savedLink,resetGear,maxShove,priorityOf} from './tactics.js';
import {partners,linked,directed,passive,gear,beasts,difficulties,LIFE,HZ} from './catalog.js';

import {quoteLoom,validateLoom} from './loom-experiment.js';
import {keelOffered,keelBuy,validKeelPhase,validKeelAim,cycleKeel} from './keel.js';

export const aims = ['First','Strong','Hunt'];
export const aimCycle = [...aims,'Last','Weak'];
export {priorityOf};
const sq = n=>n*n;
const distance2 = (a,b)=>sq(a.x-b.x)+sq(a.y-b.y);
const plan = mode=>mode==='plan'||mode==='sail';
const copy = value=>JSON.parse(JSON.stringify(value));
const validNum = (n,min=0,max=1e8)=>Number.isFinite(n)&&n>=min&&n<=max;
const validInt = (n,min,max)=>Number.isInteger(n)&&validNum(n,min,max);
const stopAt = value=>Math.max(0,value);
const safeKey = (dict,key)=>typeof key==='string'&&Object.hasOwn(dict,key);


export const rank = t=>t.grade<2?t.grade+1:t.grade<4?3:4;
export const branchOf = t=>t.grade%2;
export const stats = t=>gear[t.type].levels[t.grade];
export const invested = t=>gear[t.type].cost+gear[t.type].price.slice(0,rank(t)-1).reduce((a,b)=>a+b,0);
export const titleOf = t=>t.grade>1?gear[t.type][t.grade>=4?'crowns':'branches'][branchOf(t)]:gear[t.type].name;
export const letter = index=>'ABC'[index];
export const stars = (life,full=LIFE)=>life>=full?3:life>=3?2:life>0?1:0;
const damage=(e,n)=>Math.round(n*(1+e.vulnerable/100));

function rewind(s,refit){
  Object.assign(s,s.checkpoint,{checkpoint:null,rewound:refit,tick:0,mode:'plan',next:0,bell:0,bounty:0,enemies:[],leaks:[],flights:[]});
  for(const t of s.towers)if(t?.type==='keel')delete t.keelCadenceV1;
}



function changeCourse(game,level){
  const {s}=game,old=game.level;
  if(s.mode==='sail'||s.mode==='lost'){
    if(game.wave.queue.filter(q=>q.tick<s.tick).length!==s.next)return null;
    rewind(s,s.mode==='lost');
    s.recharted=true;
  }
  game.level=level;
  for(const [i,t] of s.towers.entries()){
    if(t?.type!=='urchin')continue;
    const before=options({level:old},i,t).find(p=>p.key===t.link);
    const possible=options(game,i,t);


    const same=possible.filter(q=>q.lane===before.lane);
    const nearest=[...(same.length?same:possible)].sort((a,b)=>
      distance2(a.end,before.end)-distance2(b.end,before.end)||a.key-b.key)[0];
    if(!nearest)return null;
    t.link=nearest.key;
    resetGear(game,t,i)
  }
  s.layout=level.layout;

  return Game.restore(s,game.emit,s.difficulty)
}

export class Game {
  constructor(id=0,emit=()=>{},difficulty='classic',{seed=1,free=false,revision=1,layout=levels[id]?.layout,localRoster=false,loomAtlas=null,pressureV1=pressurePilot(id,difficulty,revision,free),pressureV2=pressurePilotV2(id,difficulty,revision,free)&&(!pressurePilot(id,difficulty,revision,free)||pressureV1)}={}) {
    if(!safeKey(difficulties,difficulty))throw new RangeError('Unknown difficulty');
    this.level=levelFor(id,difficulty,revision,free,seed,layout,localRoster,pressureV1,pressureV2);
    if(!this.level)throw new RangeError('Unknown course');
    this.loomExperiment=loomAtlas;
    this.rules=difficulties[difficulty];
    this.emit=emit;
    this.s={
      id,difficulty,seed:seed>>>0,free:!!free,runId:'',uid:0,flights:[],mode:'plan', life:this.maxLife, money:this.level.bank, wave:0,
      tick:0, next:0, serial:0, bell:0, kills:0, uses:0, leaks:[],
      towers:this.level.pads.map(()=>null), enemies:[], checkpoint:null, rewound:false, bounty:0, receipt:null
    };
    if(revision>1)this.s.scoreRevision=revision;
    if(pressureV1&&pressurePilot(id,difficulty,revision,free))this.s.pressureV1=1;
    if(pressureV2&&pressurePilotV2(id,difficulty,revision,free))this.s.pressureV2=1;
    if(this.level.reefTrial)this.s.reefCourse=1;
    if(this.level.fixture)this.s.fixture=this.level.fixture;
    if(this.level.layout)this.s.layout=this.level.layout;
    this.paused=false;
  }
  get wave() {return this.level.waves[this.s.wave]}
  swimmerSpeed(kind){const b=beasts[kind];return b.speed*(b.boss?1:this.wave.swimmerSpeed??1)}
  clearPay(i=this.s.wave) {return this.level.waves[i]?.pay??this.level.stipend}
  get open() {return keelOffered(this)?[...this.level.open,'keel']:this.level.open}
  get maxLife() {return this.level.hearts||LIFE}
  get gold() {return this.level.lights?.[this.s.wave]||this.level.gold}
  reloadScale(i) {return this.gold.includes(i)?.8:1}
  get peals() {return this.level.peals||1}
  interest(reserve) {return this.level.interest?Math.min(40,Math.floor(reserve/5)):0}
  health(kind,wave=this.wave) {
    const multiplier=kind==='w'?1:this.level.strength*(wave.scale||1);
    return Math.round(Math.round(beasts[kind].hp*multiplier)*this.rules.hp/100);
  }
  get freeRefit() {return this.s.mode==='plan'&&!!(this.level.refit||this.s.rewound)}
  get active() {return !this.paused&&plan(this.s.mode)}
  point(e) {return at(this.level.routes[e.lane],e.d)}
  options(i,t=this.s.towers[i]) {return options(this,i,t)}
  bearing(i,t=this.s.towers[i]) {return bearing(this,i,t)}
  turn(i,key) {return this.s.towers[i]?.type==='keel'?cycleKeel(this,i):turn(this,i,key)}
  buildCost(type) {return this.side?.sandbox?0:gear[type].cost}
  upgradeCost(t) {return this.side?.sandbox?0:gear[t.type].price[rank(t)-1]}
  build(index,type,preference) {
    const s=this.s;
    if(!this.active||!Number.isInteger(index)||s.towers[index]!==null||
        !this.open.includes(type)||s.money<this.buildCost(type)||type==='keel'&&!keelBuy(this,index)) return false;
    const cost=this.buildCost(type);
    const t={type,grade:0,cooldown:0,aim:['lens','ember','well'].includes(type)?'Strong':'First',
      credit:this.rules.planCredit&&s.mode==='plan'?cost:0};
    if(!mount(this,index,t,preference))return false;
    s.towers[index]=t;s.money-=cost;updateLinks(this);
    this.emit({kind:'build',index});
    return true;
  }
  upgrade(index,branch,anchors) {
    const s=this.s,t=s.towers[index];
    if(!this.active||!t||!Number.isInteger(index)||rank(t)>=4||t.type==='keel'&&s.mode!=='plan')return false;
    if(branch===undefined)branch=rank(t)===3?branchOf(t):0;
    if(![0,1].includes(branch)||(!t.grade&&branch)||(rank(t)===3&&branch!==branchOf(t)))return false;
    const nextGrade=rank(t)===3?4+branch:t.grade+1+branch;
    let loom;
    if(anchors!==undefined||t.loomV1){
      if(t.type!=='loom'||s.mode!=='plan'||!(loom=quoteLoom(this,index,nextGrade,anchors??t.loomV1.points)))return false;
    }
    const price=this.upgradeCost(t);
    if(s.money<price) return false;
    s.money-=price;
    if(this.rules.planCredit&&s.mode==='plan') t.credit+=price;
    t.grade=nextGrade;
    if(loom)t.loomV1=loom.data;
    refit(this,index);updateLinks(this);
    this.emit({kind:'upgrade',index});
    return true;
  }
  setLoomAnchors(index,anchors) {
    const t=this.s.towers[index];
    if(!this.active||this.s.mode!=='plan'||t?.type!=='loom')return false;
    const loom=quoteLoom(this,index,t.grade,anchors);
    if(!loom)return false;
    t.loomV1=loom.data;return true;
  }
  refund(index) {
    const t=this.s.towers[index];
    if(!t||this.side?.sandbox) return 0;
    const total=invested(t);
    if(this.freeRefit)return total;
    const credit=this.rules.planCredit&&this.s.mode==='plan'?t.credit:0;
    return credit+Math.floor((total-credit)*this.rules.refund/100);
  }
  sell(index) {
    if(!this.active||!Number.isInteger(index)||!this.s.towers[index]||this.s.towers[index].type==='keel'&&this.s.mode!=='plan') return false;
    this.s.money+=this.refund(index);
    this.s.towers[index]=null;updateLinks(this);
    this.emit({kind:'sell',index});
    return true;
  }
  aim(index,priority) {
    const t=this.s.towers[index];
    if(!this.active||!Number.isInteger(index)||!t||passive.includes(t.type)||!aimCycle.includes(priority)) return false;
    if(aims.includes(priority)){t.aim=priority;delete t.aimExtra}
    else{t.aim='First';t.aimExtra=priority} // Keep older readers able to play this watch.
    return true;
  }
  start() {
    const s=this.s;
    if(this.paused||s.mode!=='plan') return false;
    const {towers,money,life,kills,uses,serial,uid,receipt}=s;
    if(s.recharted)delete s.recharted;
    for(const t of towers)if(t?.type==='keel'){t.keelAutoV2=1;if(s.scoreRevision===3)t.keelCadenceV1=1}
    s.checkpoint=copy({towers,money,life,kills,uses,serial,uid,receipt});
    towers.forEach((t,i)=>{if(t){t.credit=0;t.cooldown=0;resetGear(this,t,i)}});
    Object.assign(s,{tick:0,next:0,bell:this.peals,mode:'sail',rewound:false,leaks:[],bounty:0,receipt:null});
    this.emit({kind:'sail'});
    return true;
  }
  retry() {
    const s=this.s;
    if(s.mode!=='lost'||!s.checkpoint) return false;
    rewind(s,true);
    this.paused=false;
    this.emit({kind:'retry'});
    return true;
  }
  ring() {
    const s=this.s;
    if(this.paused||s.mode!=='sail'||!s.bell||!s.enemies.length) return false;
    s.bell--;
    s.uses++;
    for(const e of s.enemies) {
      const large=beasts[e.kind].boss;
      displace(e,large?23:57);
      interrupt(e,large?24:42);
      e.dash=0;
    }
    this.emit({kind:'ring'});
    return true;
  }
  spawn(kind,lane,d=0) {


    d=Math.min(this.level.routes[lane].length,stopAt(d));
    const max=this.health(kind);
    const e={id:++this.s.serial,kind,lane,d:stopAt(d),hp:max,max,age:0,stun:0,slow:0,chill:0,
      mark:0,vulnerable:0,dash:0,phase:0,burn:0,heat:0,pulse:0,strip:0,
      recovery:0,pushed:0,high:stopAt(d),lastHigh:stopAt(d),traces:[]};
    this.s.enemies.push(e);
    return e;
  }
  left(e) {return this.level.routes[e.lane].length-e.d}
  move(e) {
    const info=beasts[e.kind];
    e.age++;e.lastHigh=e.high;if(e.recovery)e.recovery--;
    if(e.chill&&!--e.chill) e.slow=0;
    if(e.mark&&!--e.mark)e.vulnerable=0;
    if(e.strip)e.strip--;
    if(e.burn) {
      if(!--e.pulse) {const dealt=damage(e,e.heat);if(e.hp>0&&dealt>=e.hp)e.defeatedBy=e.burnBy;e.hp-=dealt;e.pulse=10}
      if(!--e.burn){e.heat=e.pulse=0;delete e.burnBy;}
      if(e.hp<=0)return;
    }
    if(e.stun) {e.stun--;return}
    if(e.kind==='o'&&e.age%90===0&&!e.burn&&e.hp<e.max) {
      e.hp=Math.min(e.max,e.hp+Math.ceil(e.max/4));
      this.emit({kind:'heal',...this.point(e)});
    }
    if(e.kind==='r'&&e.age%90===55&&!e.chill) e.dash=15;
    if(e.kind==='m'&&e.age%60===0) {
      let healed=false;
      const p=this.point(e);
      for(const other of this.s.enemies) {
        if(other!==e&&other.hp>0&&other.hp<other.max&&!other.burn&&other.kind!=='m'&&distance2(p,this.point(other))<sq(74)) {
          other.hp=Math.min(other.max,other.hp+Math.min(18,Math.ceil(other.max*.18)));
          healed=true;
        }
      }
      if(healed) this.emit({kind:'heal',...p});
    }
    const factor=1-e.slow*(info.boss?.48:1);
    const push=this.s.scoreRevision>1?bossMotion(this,e):1;
    e.d+=this.swimmerSpeed(e.kind)*factor*(e.dash?2.25:1)*push/HZ;
    if(e.dash) e.dash--;
    accrue(e);
  }
  fire(t,index,units) {return fire.call(this,t,index,units)}
  resolve(e) {
    const s=this.s,b=beasts[e.kind],p=this.point(e);
    if(b.boss&&!(s.scoreRevision>1&&bossResolve(this,e))) {
      while(e.phase<2&&e.hp<=e.max*(2-e.phase)/3) {
        ++e.phase;
        if(e.kind==='h') {
          for(let i=0;i<4;i++) this.spawn('s',e.lane,e.d-20-i*17);
        } else {
          s.bell=1;
          const flock=e.phase===1?'cjsj':'rcjr';
          for(let i=0;i<flock.length;i++) {
            const escort=this.spawn(flock[i],1+i%2);
            escort.stun=i*13;
          }
          this.emit({kind:'crack',phase:e.phase,...p});
        }
      }
    }
    if(e.hp<=0) {
      const reward=this.level.contract?0:b.reward;
      s.money+=reward;s.bounty+=reward;s.kills++;
      const owner=e.defeatedBy&&s.towers.find(t=>t?.uid===e.defeatedBy);
      if(owner)owner.kills=(owner.kills||0)+1;
      this.emit({kind:'pop',what:e.kind,reward,...p});
      if(e.kind==='j') for(let i=0;i<3;i++) this.spawn('s',e.lane,e.d-i*16);
      return;
    }
    if(this.left(e)<=0) {
      s.life=stopAt(s.life-b.harm);
      s.leaks.push(e.kind);
      this.emit({kind:'leak',what:e.kind,...p});
    } else s.enemies.push(e);
  }
  step() {
    const s=this.s;
    if(this.paused||s.mode!=='sail') return;
    const queue=this.wave.queue;
    while(s.next<queue.length&&queue[s.next].tick<=s.tick) {
      const q=queue[s.next++];
      this.spawn(q.kind,q.lane);
    }
    if(s.scoreRevision>1)bossTick(this);
    s.tick++;
    const units=s.enemies;
    for(const e of units) this.move(e);
    settle(this);prepare(this);
    s.towers.forEach((t,i)=>{if(t) this.fire(t,i,units)});
    s.enemies=[];
    for(const e of units) this.resolve(e);
    if(!s.life) {
      s.mode='lost';
      this.emit({kind:'lost'});
    } else if(s.next===queue.length&&!s.enemies.length) {
      s.bell=0;s.flights=[];
      s.towers.forEach((t,i)=>{if(t){t.cooldown=0;resetGear(this,t,i);if(t.type==='keel')delete t.keelCadenceV1}});
      const interest=this.interest(s.checkpoint.money);
      s.checkpoint=null;


      const award=this.clearPay();
      s.money+=award+interest;
      s.receipt={wave:s.wave+1,bounty:s.bounty,award,interest,balance:s.money};
      s.bounty=0;
      if(s.wave+1===this.level.waves.length) {
        s.mode='won';
        this.emit({kind:'won'});
      } else {
        s.mode='plan';
        s.wave++;
        s.next=0;s.tick=0;
        this.emit({kind:'rest',pay:award+interest});
      }
    }
  }


  static restore(value,emit,expected=value?.difficulty,loomAtlas=null) {
    if(!value||typeof value!=='object')return null;
    let s;
    try{s=copy(value)}catch{return null}
    if(!s||!validInt(s.id,0,levels.length-1)||!['plan','sail','lost','won'].includes(s.mode))return null;
    if(!safeKey(difficulties,s.difficulty)||expected!==s.difficulty||typeof s.free!=='boolean'||!validInt(s.seed,0,4294967295))return null;
    const revision=s.scoreRevision??1;
    if(!scoreAllowed(expected,revision)||s.pressureV1!==undefined&&(s.pressureV1!==1||!pressurePilot(s.id,expected,revision,s.free))||
      s.pressureV2!==undefined&&(s.pressureV2!==1||!pressurePilotV2(s.id,expected,revision,s.free)||pressurePilot(s.id,expected,revision,s.free)&&s.pressureV1!==1))return null;
    // A missing geometry marker is the original complete geometry, even for
    // the expanded score. Do not reinterpret saved swimmers or tower IDs.
    const layout=hasLayout(s.id)?s.layout??null:levels[s.id].layout;
    let game;
    try{game=new Game(s.id,emit,expected,{seed:s.seed,free:s.free,revision,layout,loomAtlas,pressureV1:s.pressureV1===1,pressureV2:s.pressureV2===1})}catch{return null}
    const current=game.level;
    const retired=revision===1&&current.retiredRoutes&&s.layout===undefined;
    if(!retired&&s.layout!==current.layout)return null;
    if(s.recharted!==undefined&&(!s.layout||s.recharted!==true||s.mode!=='plan'))return null;
    if(retired)game.level={...current,routes:current.retiredRoutes,waves:s.free?current.waves:current.retiredWaves};
    const l=game.level;


    if(s.fixture!==l.fixture)return null;
    const N=l.pads.length,index=n=>validInt(n,0,N-1);
    if(typeof s.runId!=='string'||s.runId.length>96||typeof s.rewound!=='boolean'||(s.rewound&&s.mode!=='plan'))return null;
    if(!validInt(s.wave,0,l.waves.length-1))return null;
    game.s=s;
    const receipt=(v,n)=>n===0?v===null:v&&v.wave===n&&validInt(v.bounty,0,l.contract?0:50000)&&
      v.award===game.clearPay(n-1)&&validInt(v.interest,0,l.interest?40:0)&&validInt(v.balance,0,50000);
    const pos=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<1400&&Math.abs(p.y)<1400;
    const incoming=l.reefTrial&&s.reefCourse==null;
    if(l.reefTrial&&!incoming&&s.reefCourse!==1)return null;
    const oldLevel=incoming?{...l,routes:l.previousRoutes}:null;
    const tower=(t,i,owner=s)=>{
      if(t===null)return true;
      if(!t||!game.open.includes(t.type)||!validInt(t.grade,0,5)||!validInt(t.cooldown,0,220)||
        !validInt(t.uid,1,owner.uid)||!aims.includes(t.aim)||!validInt(t.credit,0,game.rules.planCredit?invested(t):0)||
        !validInt(t.window,0,128)||!validInt(t.charge,0,150))return false;
      if(t.kills!==undefined&&!validInt(t.kills))delete t.kills;
      if(t.aimExtra!==undefined&&priorityOf(t)===t.aim)delete t.aimExtra;
      if(t.link!==null&&!validInt(t.link,0,40000))return false;
      if(t.azimuth!==undefined&&(t.type!=='ram'||compass(t.azimuth)!==t.azimuth))return false;
      if(t.tracking!==undefined){
        if(t.type!=='ram'||!validInt(t.tracking,15,40000))return false;


        if(t.azimuth!==undefined||t.link!==t.tracking)delete t.tracking;
      }
      if(t.loomV1!==undefined&&(incoming||retired||!validateLoom(game,i,t)))return false;
      if(incoming&&directed.includes(t.type)){
        const old=savedLink({level:oldLevel},i,t);
        if(!old)return false;


        if(t.type==='ram'){delete t.azimuth;delete t.tracking;t.link=null}
        if(t.type==='urchin'){
          const sameGate=options(game,i,t).filter(p=>p.lane===old.lane);
          t.link=(sameGate.sort((a,b)=>Math.abs(old.d-a.d)-Math.abs(old.d-b.d))[0]||options(game,i,t)[0])?.key
        }
        if(t.type==='loom'&&!savedLink(game,i,t))t.link=options(game,i,t)[0]?.key
      }
      if(l.reefTrial&&t.type==='ram'){
        if(t.link!==null||t.azimuth!==undefined)return false
      }else if(directed.includes(t.type)&&!t.loomV1&&!savedLink(game,i,t))return false;
      if(t.type==='urchin'&&(!Array.isArray(t.traps)||t.traps.length!==stats(t).spots||
        !t.traps.every(m=>m&&validInt(m.lane,0,l.routes.length-1)&&validNum(m.d,0,l.routes[m.lane].length)&&typeof m.armed==='boolean')||
        !validInt(t.stock,0,stats(t).stock)||!validInt(t.deploy,0,5)||!validInt(t.reload,0,100)))return false;
      if(!validKeelAim(l,t)||t.keelCadenceV1!==undefined&&(s.scoreRevision!==3||!['sail','lost'].includes(s.mode)))return false;
      if(t.crest!==undefined&&(t.type!=='keel'||owner!==s||!['sail','lost'].includes(s.mode)))return false;
      if(t.type==='keel'&&(t.link!==null||t.patrol!==null||t.aim!=='First'||t.cooldown||t.window||t.charge))return false;
      const p=t.patrol;
      if(p&&(t.type!=='shoal'||!pos(p.base)||!pos(p.pos)||!validInt(p.wait,0,12)||!validInt(p.left,0,6)||
        !Array.isArray(p.seen)||p.seen.length>6||!p.seen.every(n=>validInt(n,1,owner.serial))))return false;
      return true
    };
    const economy=v=>v&&validInt(v.life,0,game.maxLife)&&validInt(v.money,0,50000)&&validInt(v.kills)&&
      validInt(v.serial)&&validInt(v.uid)&&validInt(v.uses)&&Array.isArray(v.towers)&&v.towers.length===N&&v.towers.every((t,i)=>tower(t,i,v))&&
      v.towers.filter(t=>t?.type==='keel').length<=1&&
      new Set(v.towers.filter(Boolean).map(t=>t.uid)).size===v.towers.filter(Boolean).length&&
      v.towers.every((t,i)=>!t||!linked.includes(t.type)||t.link===null||
        index(t.link)&&t.link!==i&&partners.includes(v.towers[t.link]?.type));
    // Movement records the high-water mark before a Ram can push the swimmer
    // back onto the route. Preserve that mark: it may be at most one step
    // beyond the Bell (dash 2.25x times haste at most 1.29x), and the swimmer
    // cannot have been farther ahead than its total recorded displacement.
    const movement=(e,end)=>validNum(e.d,0,end)&&validNum(e.pushed,0,maxShove(e.kind)+.0001)&&
      validNum(e.high,e.d,Math.max(end,Math.min(e.d+e.pushed+.0001,end+3*game.swimmerSpeed(e.kind)/HZ)))&&validNum(e.lastHigh,0,e.high);
    // Older rollback engines can leave optional cosmetic attribution behind.
    if(Array.isArray(s.enemies))for(const e of s.enemies)if(e){delete e.defeatedBy;if(e.burnBy!==undefined&&(!e.burn||!validInt(e.burnBy,1,s.uid)))delete e.burnBy;}
    const enemy=e=>e&&validInt(e.id,1,s.serial)&&safeKey(beasts,e.kind)&&validInt(e.lane,0,l.routes.length-1)&&
      movement(e,l.routes[e.lane].length)&&e.max===game.health(e.kind)&&validInt(e.hp,1,e.max)&&
      validNum(e.slow,0,1)&&[0,40,60].includes(e.vulnerable)&&validInt(e.burn,0,60)&&validInt(e.strip,0,114)&&
      validInt(e.pulse,e.burn?1:0,e.burn?10:0)&&validInt(e.heat,e.burn?1:0,e.burn?20:0)&&
      Array.isArray(e.traces)&&e.traces.length<=N*2&&e.traces.every(m=>m&&validInt(m.by,1,s.uid)&&(m.site===undefined||index(m.site))&&validNum(m.end,0,e.high+.0001)&&
        validNum(m.rate,0,200)&&validInt(m.left,1,300)&&validNum(m.debt,0,1))&&
      validInt(e.phase,0,beasts[e.kind].boss?2:0)&&validInt(e.age,0,s.tick)&&
      ['chill','stun','mark','dash','recovery'].every(k=>validInt(e[k],0,300))&&validBossState(e,s,l,l.waves[s.wave]);
    const flight=f=>f&&['bomb','hook','ram'].includes(f.type)&&index(f.index)&&validInt(f.uid,1,s.uid)&&validInt(f.grade,0,5)&&
      validInt(f.due,s.tick+1,s.tick+50)&&pos(f.start)&&pos(f.end)&&(f.type==='ram'||validInt(f.power,1,1100))&&
      (f.relay==null||index(f.relay))&&
      (f.relayUid==null&&f.relayGrade==null||index(f.relay)&&validInt(f.relayUid,1,s.uid)&&validInt(f.relayGrade,0,5))&&
      (f.meet===undefined||f.type==='ram'&&pos(f.meet)&&validInt(f.victim,1,s.serial))&&
      (f.type!=='bomb'||validInt(f.victim,1,s.serial))&&
      (f.type!=='hook'||typeof f.back==='boolean'&&(f.echoed==null||typeof f.echoed==='boolean'));
    if(!economy(s)||!validInt(s.tick)||!validInt(s.bell,0,game.peals)||!validInt(s.bounty,0,l.contract?0:50000)||
        !validInt(s.next,0,l.waves[s.wave].queue.length)||!Array.isArray(s.leaks)||!s.leaks.every(k=>safeKey(beasts,k))||
        !Array.isArray(s.enemies)||s.enemies.length>200||!s.enemies.every(enemy)||
        !Array.isArray(s.flights)||s.flights.length>64||!s.flights.every(flight)||
        new Set(s.enemies.map(e=>e.id)).size!==s.enemies.length||
        (s.mode==='lost')!==(s.life===0))return null;
    if(s.mode==='won'){
      if(s.wave!==l.waves.length-1||s.checkpoint||s.bounty||s.enemies.length||s.flights.length||s.next!==game.wave.queue.length||
        !receipt(s.receipt,s.wave+1)||s.receipt.balance!==s.money)return null;
    }else if(s.mode==='plan'){
      if(s.enemies.length||s.next||s.tick||s.bell||s.checkpoint||s.bounty||s.flights.length||!receipt(s.receipt,s.wave))return null;
    }else if(!economy(s.checkpoint)||!s.checkpoint.life||!receipt(s.checkpoint.receipt,s.wave)||s.receipt!==null||
      s.life>s.checkpoint.life||s.uid<s.checkpoint.uid||s.serial<s.checkpoint.serial||
      s.kills<s.checkpoint.kills||s.uses<s.checkpoint.uses||s.towers.some(t=>t?.credit))return null;
    if(['sail','lost'].includes(s.mode))for(const [i,t]of s.towers.entries())if(t?.type==='keel'){
      const before=s.checkpoint.towers[i];
      if(before?.uid!==t.uid||before.grade!==t.grade||before.keelAutoV2!==t.keelAutoV2||before.keelCadenceV1!==t.keelCadenceV1||JSON.stringify(before.keelAim)!==JSON.stringify(t.keelAim)||s.tick>0&&t.crest===undefined||
        t.crest!==undefined&&!validKeelPhase(game,t,i))return null
    }
    if(s.checkpoint?.towers.some((t,i)=>t?.type==='keel'&&s.towers[i]?.uid!==t.uid))return null;
    if(retired)return changeCourse(game,current);
    if(incoming)s.reefCourse=1;
    game.paused=s.mode==='sail';
    return game;
  }
}
