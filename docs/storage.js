import {levels} from './levels.js';
import {Game} from './game.js';

export const KEY='kelpchime.keeper';
export const runKey=id=>'kelpchime.watch.'+id;
const schema=1;
const bool=(v,alt=false)=>typeof v==='boolean'?v:alt;
const rating=v=>Number.isInteger(v)&&v>=0&&v<=3?v:0;
const validId=id=>Number.isInteger(id)&&id>=0&&id<levels.length;
function settings(v,reduced) {
  return {
    muted:bool(v?.muted),music:bool(v?.music,true),reduced:bool(v?.reduced,reduced),
    contrast:bool(v?.contrast),speed:[1,2,3].includes(v?.speed)?v.speed:1
  };
}
export class LogBook {
  constructor(storage,reduced=false) {
    this.storage=storage;
    this.writable=!!storage;
    this.newer=false;
    this.runs=new Map();
    this.bad=new Set();
    const data=this.read(KEY)||{};
    // Unversioned early saves are upgraded by reading the old fields. Keep unknown
    // additive fields and never replace an incompatible newer record on rollback.
    this.newer=!!(data.schema>schema);
    this.prefs=settings(data.prefs||data.settings||data,reduced);
    this.stars=levels.map((_,i)=>rating(data.stars?.[i]));
    this.last=validId(data.last)?data.last:0;
    for(const {id} of levels) {
      const raw=this.read(runKey(id));
      if(!raw)continue;
      if(raw.schema>schema) {this.bad.add(id);continue}
      const g=Game.restore(raw.state||raw);
      if(g&&g.s.id===id)this.runs.set(id,g.s);
    }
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
  get unlocked() {
    const next=this.stars.indexOf(0);
    return next<0?levels.length-1:next;
  }
  get total() {return this.stars.reduce((n,x)=>n+x,0)}
  get current() {return this.runs.has(this.last)&&this.last<=this.unlocked?this.last:this.unlocked}
  get completed() {return this.stars.every(Boolean)}
  save() {
    const old=this.read(KEY)||{};
    if(old.schema>schema||this.newer) {this.newer=true;return}
    const all=Array.isArray(old.stars)?old.stars.slice():[];
    // Two tabs finishing different maps must not erase each other's best scores.
    this.stars.forEach((s,i)=>all[i]=this.stars[i]=Math.max(s,rating(all[i])));
    this.write(KEY,{...old,schema,prefs:{...old.prefs,...this.prefs},stars:all,last:this.last});
  }
  checkpoint(game) {
    const {s}=game;
    if(s.mode==='won')return;
    this.runs.set(s.id,s);
    const k=runKey(s.id);
    if(this.bad.has(s.id)||this.read(k)?.schema>schema) {this.bad.add(s.id);return}
    this.write(k,{schema,state:s});
  }
  finish(id,rating) {
    this.stars[id]=Math.max(this.stars[id],rating);
    this.runs.delete(id);
    this.save();
    if(!this.bad.has(id)&&!(this.read(runKey(id))?.schema>schema))this.write(runKey(id),null);
  }
}
export function openBook() {
  let storage;
  try {storage=window.localStorage} catch { /* Private browsing can disable storage. */ }
  return new LogBook(storage,matchMedia('(prefers-reduced-motion: reduce)').matches);
}
