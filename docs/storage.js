import {levels} from './levels.js';
import {difficulties} from './catalog.js';
import {Game,stars} from './game.js';

// The original edition owns kelpchime.keeper and kelpchime.watch.* forever.
// A rollback can continue those watches without seeing or mutating this edition.
export const LEGACY='kelpchime.keeper';
export const KEY='kelpchime.v2.keeper';
export const runKey=(id,difficulty='classic')=>'kelpchime.v2.'+difficulty+'.watch.'+id;
const schema=2;
const bool=(v,alt=false)=>typeof v==='boolean'?v:alt;
const rating=v=>Number.isInteger(v)&&v>=0&&v<=3?v:0;
const validId=id=>Number.isInteger(id)&&id>=0&&id<levels.length;
const validMode=id=>typeof id==='string'&&Object.hasOwn(difficulties,id);
function settings(v,reduced) {
  return {
    muted:bool(v?.muted),music:bool(v?.music,true),reduced:bool(v?.reduced,reduced),
    contrast:bool(v?.contrast),speed:[1,2,3].includes(v?.speed)?v.speed:1
  };
}
function receipt(v) {
  if(!v||!validId(v.id))return null;
  const l=levels[v.id];
  if(v.wave!==l.waves.length||v.award!==l.stipend||
    !['bounty','balance','interest'].every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<50000))return null;
  return v;
}
export class LogBook {
  constructor(storage,reduced=false) {
    this.storage=storage;
    this.writable=!!storage;
    this.charts=new Map();
    const data=this.read(KEY);
    const legacy=data?null:this.read(LEGACY);
    this.fresh=!!legacy;
    this.newer=data?.schema>schema;
    this.prefs=settings(data?.prefs||legacy?.prefs||legacy?.settings||legacy,reduced);
    this.select(validMode(data?.selected)?data.selected:'classic',false);
    // This new namespace is also the one-time migration marker. Never import
    // old stars, currency or battles, even after visiting an older release.
    if(!data)this.save();
  }
  read(key) {
    if(!this.storage)return null;
    let str;
    try {str=this.storage.getItem(key)} catch {this.writable=false;return null}
    if(!str)return null;
    try {return JSON.parse(str)} catch {return null}
  }
  write(key,value) {
    if(!this.storage)return;
    try {
      if(value===null)this.storage.removeItem(key);
      else this.storage.setItem(key,JSON.stringify(value));
    } catch {this.writable=false}
  }
  select(mode,remember=true) {
    if(!validMode(mode))return false;
    this.difficulty=mode;
    if(!this.charts.has(mode)||this.writable&&!this.newer) {
      const data=this.read(KEY)?.charts?.[mode];
      const chart={
        stars:levels.map((_,i)=>rating(data?.stars?.[i])),
        last:validId(data?.last)?data.last:0,receipt:receipt(data?.receipt),
        runs:new Map(),bad:new Set()
      };
      for(const {id} of levels) {
        const raw=this.read(runKey(id,mode));
        if(!raw)continue;
        if(raw.schema>schema) {chart.bad.add(id);continue}
        const g=raw.schema===schema&&Game.restore(raw.state,undefined,mode);
        if(g&&g.s.id===id)chart.runs.set(id,g.s);
      }
      this.charts.set(mode,chart);
    }
    this.chart=this.charts.get(mode);
    if(remember)this.save();
    return true;
  }
  get stars(){return this.chart.stars}
  get last(){return this.chart.last}
  set last(id){if(validId(id))this.chart.last=id}
  get runs(){return this.chart.runs}
  get bad(){return this.chart.bad}
  get unlocked() {
    const next=this.stars.indexOf(0);
    return next<0?levels.length-1:next;
  }
  get total() {return this.stars.reduce((n,x)=>n+x,0)}
  get current() {return this.runs.has(this.last)&&this.last<=this.unlocked?this.last:this.unlocked}
  get completed() {return this.stars.every(Boolean)}
  save(won=false) {
    const old=this.read(KEY)||{};
    if(old.schema>schema||this.newer) {this.newer=true;return}
    const selected=this.difficulty;
    const prior=old.charts?.[selected]||{};
    const all=Array.isArray(prior.stars)?prior.stars.slice():[];
    // A different open tab may have finished another watch. Merge high scores
    // only inside the matching campaign and retain unknown additive fields.
    this.stars.forEach((s,i)=>all[i]=this.stars[i]=Math.max(s,rating(all[i])));
    if(!won&&this.writable)this.chart.receipt=receipt(prior.receipt)||this.chart.receipt;
    const chart={...prior,stars:all,last:this.last,receipt:this.chart.receipt};
    this.write(KEY,{...old,schema,selected,prefs:{...old.prefs,...this.prefs},charts:{...old.charts,[selected]:chart}});
  }
  protected(id) {
    const newer=this.read(KEY)?.schema>schema;
    if(newer)this.newer=true;
    if(this.read(runKey(id,this.difficulty))?.schema>schema)this.bad.add(id);
    return this.newer||this.bad.has(id);
  }
  belongs(game) {
    return game.s.difficulty===this.difficulty&&game.rules===difficulties[this.difficulty]&&
      game.s.id===game.level.id&&game.s.id<=this.unlocked;
  }
  checkpoint(game) {
    const {s}=game;
    if(!this.belongs(game)||s.mode==='won')return false;
    this.runs.set(s.id,s);
    if(!this.protected(s.id))this.write(runKey(s.id,this.difficulty),{schema,state:s});
    return true;
  }
  finish(game) {
    const {s}=game;
    if(!this.belongs(game)||s.mode!=='won'||s.receipt?.wave!==game.level.waves.length||
       s.receipt.balance!==s.money)return false;
    this.stars[s.id]=Math.max(this.stars[s.id],stars(s.life,game.maxLife));
    this.chart.receipt={id:s.id,...s.receipt};
    this.runs.delete(s.id);
    this.save(true);
    if(!this.protected(s.id))this.write(runKey(s.id,this.difficulty),null);
    return true;
  }
}
export function openBook() {
  let storage;
  try {storage=window.localStorage} catch { /* Private browsing can disable storage. */ }
  return new LogBook(storage,matchMedia('(prefers-reduced-motion: reduce)').matches);
}
