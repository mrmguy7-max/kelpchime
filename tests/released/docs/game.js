import {levels} from './levels.js';
import {at} from './routes.js';
import {gear,beasts,difficulties,LIFE,HZ} from './catalog.js';

export const aims = ['First','Strong','Hunt'];
const sq = n=>n*n;
const distance2 = (a,b)=>sq(a.x-b.x)+sq(a.y-b.y);
const plan = mode=>mode==='plan'||mode==='sail';
const copy = value=>JSON.parse(JSON.stringify(value));
const validNum = (n,min=0,max=1e8)=>Number.isFinite(n)&&n>=min&&n<=max;
const validInt = (n,min,max)=>Number.isInteger(n)&&validNum(n,min,max);
const stopAt = value=>Math.max(0,value);
const safeKey = (dict,key)=>typeof key==='string'&&Object.hasOwn(dict,key);
// Grades 0,1 are shared. 2/4 and 3/5 are the two specializations and their
// respective final upgrades. A tower can never cross from one to the other.
export const rank = t=>t.grade<2?t.grade+1:t.grade<4?3:4;
export const branchOf = t=>t.grade%2;
export const stats = t=>gear[t.type].levels[t.grade];
export const invested = t=>gear[t.type].cost+gear[t.type].price.slice(0,rank(t)-1).reduce((a,b)=>a+b,0);
export const titleOf = t=>t.grade>1?gear[t.type][t.grade>=4?'crowns':'branches'][branchOf(t)]:gear[t.type].name;
export const letter = index=>'ABC'[index];
export const stars = (life,full=LIFE)=>life>=full?3:life>=3?2:life>0?1:0;
const damage=(e,n)=>Math.round(n*(1+e.vulnerable/100));

export class Game {
  constructor(id=0,emit=()=>{},difficulty='classic') {
    this.level=levels[id];
    if(!this.level) throw new RangeError('Unknown island');
    if(!safeKey(difficulties,difficulty)) throw new RangeError('Unknown difficulty');
    this.rules=difficulties[difficulty];
    this.emit=emit;
    this.s={
      id, difficulty, mode:'plan', life:this.maxLife, money:this.level.bank, wave:0,
      tick:0, next:0, serial:0, bell:0, kills:0, uses:0, leaks:[],
      towers:this.level.pads.map(()=>null), enemies:[], checkpoint:null, rewound:false, bounty:0, receipt:null
    };
    this.paused=false;
  }
  get wave() {return this.level.waves[this.s.wave]}
  get maxLife() {return this.level.hearts||LIFE}
  get gold() {return this.level.lights?.[this.s.wave]||this.level.gold}
  get peals() {return this.level.peals||1}
  interest(reserve) {return this.level.interest?Math.min(40,Math.floor(reserve/5)):0}
  health(kind) {
    const multiplier=kind==='w'?1:this.level.strength*(this.wave.scale||1);
    return Math.round(Math.round(beasts[kind].hp*multiplier)*this.rules.hp/100);
  }
  get freeRefit() {return this.s.mode==='plan'&&!!(this.level.refit||this.s.rewound)}
  get active() {return !this.paused&&plan(this.s.mode)}
  point(e) {return at(this.level.routes[e.lane],e.d)}
  build(index,type) {
    const s=this.s;
    if(!this.active||!Number.isInteger(index)||s.towers[index]!==null||
        !this.level.open.includes(type)||s.money<gear[type].cost) return false;
    s.money-=gear[type].cost;
    s.towers[index]={type,grade:0,cooldown:0,aim:['lens','ember'].includes(type)?'Strong':'First',
      credit:this.rules.planCredit&&s.mode==='plan'?gear[type].cost:0};
    this.emit({kind:'build',index});
    return true;
  }
  upgrade(index,branch) {
    const s=this.s,t=s.towers[index];
    if(!this.active||!t||!Number.isInteger(index)||rank(t)>=4)return false;
    if(branch===undefined)branch=rank(t)===3?branchOf(t):0;
    if(![0,1].includes(branch)||(!t.grade&&branch)||(rank(t)===3&&branch!==branchOf(t)))return false;
    const price=gear[t.type].price[rank(t)-1];
    if(s.money<price) return false;
    s.money-=price;
    if(this.rules.planCredit&&s.mode==='plan') t.credit+=price;
    t.grade=rank(t)===3?4+branch:t.grade+1+branch;
    this.emit({kind:'upgrade',index});
    return true;
  }
  refund(index) {
    const t=this.s.towers[index];
    if(!t) return 0;
    const total=invested(t);
    if(this.freeRefit)return total;
    const credit=this.rules.planCredit&&this.s.mode==='plan'?t.credit:0;
    return credit+Math.floor((total-credit)*this.rules.refund/100);
  }
  sell(index) {
    if(!this.active||!Number.isInteger(index)||!this.s.towers[index]) return false;
    this.s.money+=this.refund(index);
    this.s.towers[index]=null;
    this.emit({kind:'sell',index});
    return true;
  }
  aim(index,priority) {
    const t=this.s.towers[index];
    if(!this.active||!Number.isInteger(index)||!t||t.type==='kelp'||!aims.includes(priority)) return false;
    t.aim=priority;
    return true;
  }
  start() {
    const s=this.s;
    if(this.paused||s.mode!=='plan') return false;
    const {towers,money,life,kills,uses,serial,receipt}=s;
    s.checkpoint=copy({towers,money,life,kills,uses,serial,receipt});
    for(const t of towers) if(t) {t.credit=0;t.cooldown=0}
    Object.assign(s,{tick:0,next:0,bell:this.peals,mode:'sail',rewound:false,leaks:[],bounty:0,receipt:null});
    this.emit({kind:'sail'});
    return true;
  }
  retry() {
    const s=this.s;
    if(s.mode!=='lost'||!s.checkpoint) return false;
    Object.assign(s,s.checkpoint,{checkpoint:null,rewound:true,tick:0,mode:'plan',next:0,bell:0,bounty:0,enemies:[],leaks:[]});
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
      e.d=stopAt(e.d-(large?23:57));
      e.stun=Math.max(e.stun,large?24:42);
      e.dash=0;
    }
    this.emit({kind:'ring'});
    return true;
  }
  spawn(kind,lane,d=0) {
    const max=this.health(kind);
    const e={id:++this.s.serial,kind,lane,d:stopAt(d),hp:max,max,age:0,stun:0,slow:0,chill:0,
      mark:0,vulnerable:0,dash:0,phase:0,burn:0,heat:0,pulse:0,strip:0};
    this.s.enemies.push(e);
    return e;
  }
  left(e) {return this.level.routes[e.lane].length-e.d}
  move(e) {
    const info=beasts[e.kind];
    e.age++;
    if(e.chill&&!--e.chill) e.slow=0;
    if(e.mark&&!--e.mark)e.vulnerable=0;
    if(e.strip)e.strip--;
    if(e.burn) {
      if(!--e.pulse) {e.hp-=damage(e,e.heat);e.pulse=10}
      if(!--e.burn)e.heat=e.pulse=0;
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
    e.d+=info.speed*factor*(e.dash?2.25:1)/HZ;
    if(e.dash) e.dash--;
  }
  fire(t,index,units) {
    if(t.cooldown&&--t.cooldown) return;
    const a=stats(t),base=this.level.pads[index];
    const inRange=units.filter(e=>e.hp>0&&distance2(this.point(e),base)<=sq(a.range));
    if(!inRange.length) return;
    t.cooldown=Math.round(a.delay*(this.gold.includes(index)?.8:1));
    if(t.type!=='kelp') inRange.sort((e,f)=>{
      if(t.aim==='Hunt'&&(e.kind==='m')!==(f.kind==='m')) return e.kind==='m'?-1:1;
      if(t.aim==='Strong'&&e.max!==f.max) return f.max-e.max;
      return this.left(e)-this.left(f)||e.id-f.id;
    });
    const targets=inRange.slice(0,a.shots||1);
    // Each jump starts from the last strike, even if that moves the chain beyond
    // the firing circle. Stable spawn order breaks ties. No repeat hits.
    while(a.links&&targets.length<a.links) {
      const from=this.point(targets.at(-1));
      let next,nearest=sq(a.jump);
      for(const e of units) {
        if(e.hp<=0||targets.includes(e))continue;
        const d=distance2(this.point(e),from);
        if(d<nearest||(d===nearest&&!next)){next=e;nearest=d}
      }
      if(!next)break;
      targets.push(next);
    }
    const hits=t.type==='kelp'?inRange:a.radius?
      units.filter(e=>e.hp>0&&distance2(this.point(e),this.point(targets[0]))<=sq(a.radius)):targets;
    for(const e of hits) {
      const b=beasts[e.kind],armor=a.pierce||e.strip?0:b.armor||0;
      const secondary=a.splash&&e!==targets[0];
      const power=secondary?a.splash:a.power;
      e.hp-=damage(e,Math.max(1,power-armor)*(b.boss&&a.bossBonus||1));
      if(a.stun&&!secondary) {e.stun=Math.max(e.stun,b.boss?Math.ceil(a.stun/3):a.stun);e.dash=0}
      if(a.burn) {
        if(a.burn>=e.heat) {e.heat=a.burn;e.burn=60;e.pulse||=10}
        if(a.strip)e.strip=60;
      }
      if(a.slow) {
        if(e.slow<=a.slow) {e.chill=43;e.slow=a.slow}
        e.dash=0;
        if(a.mark&&a.mark>=e.vulnerable) {e.mark=43;e.vulnerable=a.mark}
      }
    }
    this.emit({kind:'shot',index,type:t.type,targets:targets.map(e=>this.point(e)),range:a.radius||a.range});
  }
  resolve(e) {
    const s=this.s,b=beasts[e.kind],p=this.point(e);
    if(b.boss) {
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
    s.tick++;
    const units=s.enemies;
    for(const e of units) this.move(e);
    s.towers.forEach((t,i)=>{if(t) this.fire(t,i,units)});
    s.enemies=[];
    for(const e of units) this.resolve(e);
    if(!s.life) {
      s.mode='lost';
      this.emit({kind:'lost'});
    } else if(s.next===queue.length&&!s.enemies.length) {
      s.bell=0;
      const interest=this.interest(s.checkpoint.money);
      s.checkpoint=null;
      // Bounties have already been credited on each pop. Credit the clear award
      // once, before either transition, so the last wave follows the same rule.
      const award=this.level.stipend;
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
  // Snapshots contain only model data. Scores/settings have independent storage.
  static restore(value,emit,expected=value?.difficulty) {
    if(!value||typeof value!=='object')return null;
    let s;
    try {s=copy(value)} catch {return null}
    if(!s||!validInt(s.id,0,levels.length-1)||!['plan','sail','lost'].includes(s.mode)) return null;
    if(!safeKey(difficulties,s.difficulty)||expected!==s.difficulty)return null;
    const game=new Game(s.id,emit,expected),l=game.level;
    if(s.rewound===undefined)s.rewound=false;
    if(typeof s.rewound!=='boolean'||(s.rewound&&s.mode!=='plan'))return null;
    game.s=s;
    const receipt=v=>s.wave===0?v===null:v&&v.wave===s.wave&&validInt(v.bounty,0,l.contract?0:50000)&&
      v.award===l.stipend&&validInt(v.interest,0,l.interest?40:0)&&validInt(v.balance,0,50000);
    const economy=v=>v&&validInt(v.life,0,game.maxLife)&&validInt(v.money,0,50000)&&validInt(v.kills)&&validInt(v.serial)&&
      validInt(v.uses)&&Array.isArray(v.towers)&&v.towers.length===l.pads.length&&v.towers.every(t=>t===null||
        (t&&l.open.includes(t.type)&&validInt(t.grade,0,5)&&validInt(t.cooldown,0,100)&&
        aims.includes(t.aim)&&validInt(t.credit,0,game.rules.planCredit?invested(t):0)));
    if(!economy(s)||!validInt(s.wave,0,l.waves.length-1)||!validInt(s.tick)||!validInt(s.bell,0,game.peals)||
        !validInt(s.bounty,0,l.contract?0:50000)||
        !validInt(s.next,0,l.waves[s.wave].queue.length)||!Array.isArray(s.leaks)||!s.leaks.every(k=>safeKey(beasts,k))||
        !Array.isArray(s.enemies)||s.enemies.length>200||
        !s.enemies.every(e=>e&&safeKey(beasts,e.kind)&&validInt(e.lane,0,l.routes.length-1)&&
          validNum(e.d,0,l.routes[e.lane].length)&&e.max===game.health(e.kind)&&validInt(e.hp,1,e.max)&&
          validNum(e.slow,0,1)&&[0,40,60].includes(e.vulnerable)&&validInt(e.burn,0,60)&&validInt(e.strip,0,60)&&
          validInt(e.pulse,e.burn?1:0,e.burn?10:0)&&validInt(e.heat,e.burn?1:0,e.burn?20:0)&&
          ['id','age','chill','stun','mark','dash','phase'].every(k=>validInt(e[k])))||
        (s.mode==='plan'?(s.enemies.length||s.next||s.checkpoint||s.bounty||!receipt(s.receipt)):
          (!economy(s.checkpoint)||!s.checkpoint.life||!receipt(s.checkpoint.receipt)||s.receipt!==null))||
        (s.mode==='lost')!==(s.life===0)) return null;
    game.paused=s.mode==='sail';
    return game;
  }
}
