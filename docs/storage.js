import {levels} from './levels.js';
import {journey,stop,preceding,following,finaleId,legacyPass,inherited} from './navigation.js';
import {difficulties} from './catalog.js';
import {Game,stars} from './game.js';

// v1 and v2 are read-only preferences sources. Freeplay never shares a watch,
// receipt, unlock or accounting key with the campaign.
export const LEGACY='kelpchime.keeper',PREVIOUS='kelpchime.v2.keeper';
export const KEY='kelpchime.v3.keeper',schema=3;
export const runKey=(id,difficulty='classic',free=false)=>
  'kelpchime.v3.'+difficulty+(free?'.free.':'.watch.')+id+(levels[id]?.fixture?'.'+levels[id].fixture:'');
// Nursery B has different routes and a changed campaign spawn clock. Its
// watch envelope alone gets a newer version so an earlier private copy
// protects the slot rather than running it against the discarded channels.
const slotVersion=id=>levels[id]?.layout?4:schema;
function incompatible(slot,id){
  return slot?.schema>slotVersion(id)||
    (slot?.schema===4||slot?.state?.layout!==undefined)&&slot?.state?.layout!==levels[id]?.layout
}
const copy=value=>JSON.parse(JSON.stringify(value));
const bool=(v,alt=false)=>typeof v==='boolean'?v:alt;
const volume=(v,alt)=>Number.isInteger(v)&&v>=0&&v<=100?v:alt;
const rating=v=>Number.isInteger(v)&&v>=0&&v<=3?v:0;
const validId=id=>Number.isInteger(id)&&!!stop(id)&&levels[id]?.id===id;
// A disposable study may borrow a future ID, but not its production save.
// Switching a course from trial to authored and back leaves both intact.
const shelf=(chart,id)=>levels[id].fixture?chart?.probes?.[levels[id].fixture]:chart;
const credit=(chart,id)=>rating(shelf(chart,id)?.stars?.[id]);
const storedWin=(chart,id)=>shelf(chart,id)?.wins?.[id];
// Earlier v3 Freeplay slots only carry the seed derived from the winning
// run. Retain that seed and record the exact campaign ID on new writes.
const freeSeed=win=>[...win.runId].reduce((a,k)=>(Math.imul(a,33)+k.charCodeAt(0))>>>0,5381);
function fromVictory(slot,win){
  return !!win&&slot.state.seed===freeSeed(win)&&
    (slot.campaignRunId===undefined||slot.campaignRunId===win.runId)
}
const validMode=id=>typeof id==='string'&&Object.hasOwn(difficulties,id);
let serial=0;
function identity() {
  const values=new Uint32Array(2);
  if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(values);
  else {values[0]=Date.now()>>>0;values[1]=++serial}
  return Array.from(values,n=>n.toString(36)).join('-');
}
function settings(v,reduced) {
  return {
    muted:bool(v?.muted),music:bool(v?.music,true),reduced:bool(v?.reduced,reduced),
    contrast:bool(v?.contrast),speed:[1,2,3].includes(v?.speed)?v.speed:1,
    pauseEdit:bool(v?.pauseEdit,true),autoNext:bool(v?.autoNext),autoDelay:v?.autoDelay===0?0:3,still:bool(v?.still),
    musicVolume:volume(v?.musicVolume,42),sfxVolume:volume(v?.sfxVolume,70)
  };
}
function receipt(v) {
  if(!v||!validId(v.id))return null;
  const l=levels[v.id];
  if(v.fixture!==l.fixture||v.wave!==l.waves.length||v.award!==l.stipend||
    !['bounty','balance','interest'].every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<50000))return null;
  return v;
}
export class LogBook {
  constructor(storage,reduced=false){
    this.storage=storage;this.writable=!!storage;this.readFailure=false;this.charts=new Map();
    this.observed=new Map();this.conflicts=new Set();
    // A tiny preference update can fit when a larger tower purchase
    // cannot. Keep failed writes separate by key, watch and difficulty.
    this.pending=new Set();
    const data=this.read(KEY);
    const legacy=!data&&(this.read(PREVIOUS)||this.read(LEGACY));
    this.fresh=!!legacy;this.newer=data?.schema>schema;
    this.prefs=settings(data?.prefs||legacy?.prefs||legacy?.settings||legacy,reduced);
    this.lastPrefs={...this.prefs};
    this.select(validMode(data?.selected)?data.selected:'classic',false);
    if(!data&&!this.readFailure)this.save();
  }
  read(key){
    if(!this.storage)return null;
    let raw;
    try { raw=this.storage.getItem(key) } catch {this.writable=false;this.readFailure=true;return null}
    // Compare fresh bytes every time. Avoid decoding a whole completed
    // campaign again on each periodic watch save when nothing has changed.
    if(key===KEY&&typeof raw==='string'&&this.ledgerText===raw)return this.ledger;
    try {
      const value=raw?JSON.parse(raw):null;
      if(key===KEY){this.ledgerText=raw;this.ledger=value}
      return value
    } catch{return null}
  }
  // Verification is part of the write. Silently discarded writes must not
  // be mistaken for durable progress (some storage adapters just no-op).
  write(key,value) {
    if(value!==null)this.pending.add(key);
    if(!this.storage||this.readFailure)return false;
    try {
      const json=value===null?null:JSON.stringify(value);
      if(value===null)this.storage.removeItem(key);else this.storage.setItem(key,json);
      const ok=this.storage.getItem(key)===json;
      if(ok){
        this.pending.delete(key);
        if(key!==KEY)this.observed.set(key,json??'null')
      }
      this.writable=ok;return ok;
    }catch{this.writable=false;return false}
  }
  get unsavedWatches(){return this.pending.size>(this.pending.has(KEY)?1:0)}
  get settingsPending(){return this.pending.has(KEY)}
  watchPending(id,free=false,mode=this.difficulty){
    return this.pending.has(runKey(id,mode,free))
  }
  watchSaved(game){
    const s=game.s,key=runKey(s.id,s.difficulty,s.free);
    if(!this.storage||s.difficulty!==this.difficulty||this.pending.has(key)||this.protected(s.id,s.free))return false;
    // A paused view may be revisited via Settings. Prove that the last
    // verified slot still holds the exact paused state, including its tick.
    return JSON.stringify(this.read(key)?.state)===JSON.stringify(s)
  }
  select(mode,remember=true){
    if(!validMode(mode))return false;
    this.difficulty=mode;
    // Re-selecting a difficulty must not discard its session-only changes.
    const local=this.unsavedWatches&&levels.some(({id})=>this.watchPending(id,false,mode)||this.watchPending(id,true,mode));
    if(!this.charts.has(mode)||this.writable&&!this.newer&&!local){
      const data=this.read(KEY)?.charts?.[mode];
      const chart={
        stars:levels.map(l=>credit(data,l.id)),through:legacyPass(data),
        last:validId(data?.last)?data.last:0,receipt:receipt(data?.receipt),
        runs:new Map(),freeRuns:new Map(),wins:new Map(),bad:new Set()
      };
      for(const {id}of levels){
        const win=storedWin(data,id);
        if(win?.runId&&win.id===id&&!win.free&&win.mode==='won'){
          const paid=Game.restore(win,undefined,mode);
          // Keep the durable receipt intact, but inherit newly valid trap
          // locations when a player chooses to start an encore.
          if(paid)chart.wins.set(id,paid.s)
        }
        for(const free of [false,true]){
          const key=runKey(id,mode,free),raw=this.read(key);
          if(!this.readFailure){this.observed.set(key,JSON.stringify(raw));this.conflicts.delete(key)}
          if(!raw)continue;
          if(incompatible(raw,id)){chart.bad.add(key);continue}
          const g=(raw.schema===schema||raw.schema===slotVersion(id))&&Game.restore(raw.state,undefined,mode);
          if(!g||g.s.id!==id||g.s.free!==free)continue;
          if(!free&&chart.wins.get(id)?.runId===g.s.runId)continue;
          if(free&&(g.s.mode==='won'||!fromVictory(raw,chart.wins.get(id))))continue;
          (free?chart.freeRuns:chart.runs).set(id,g.s)
        }
      }
      this.charts.set(mode,chart);
    }
    this.chart=this.charts.get(mode);
    if(remember)this.save();
    return true
  }
  get stars(){return this.chart.stars}
  get last(){return this.chart.last}
  set last(id){if(validId(id))this.chart.last=id}
  get runs(){return this.chart.runs}
  get freeRuns(){return this.chart.freeRuns}
  get wins(){return this.chart.wins}
  get bad(){return this.chart.bad}
  canPlay(id){
    if(!validId(id))return false;
    const before=preceding(id);
    return before===null||!!this.stars[id]||!!this.stars[before]||inherited(id,this.chart.through)
  }
  // This is the first unplayed course, never a numerical upper bound.
  get unlocked(){return journey.find(id=>!this.stars[id]&&this.canPlay(id))??finaleId}
  get total(){return this.stars.reduce((n,x)=>n+x,0)}
  get current(){
    if(this.runs.has(this.last)&&this.canPlay(this.last))return this.last;
    const prior=this.chart.through;
    if(prior!==null&&!this.stars[prior]&&this.canPlay(prior))return prior;
    const next=following(this.chart.receipt?.id);
    if(next!==null&&!this.stars[next]&&this.canPlay(next))return next;
    return this.unlocked
  }
  get completed(){return this.stars.every(Boolean)}
  save(win=null){
    this.readFailure=false;
    const old=this.read(KEY)||{};
    if(old.schema>schema||this.newer){this.newer=true;return false}
    if(this.readFailure)return false;
    const selected=this.difficulty;
    const prior=old.charts?.[selected]||{};
    if(win&&storedWin(prior,win.id)?.runId!==this.wins.get(win.id)?.runId){
      this.conflicts.add(runKey(win.id,selected));return false
    }
    // Persist the carried opening once. A subsequent save in a fresh
    // profile must not infer old access from an increasing star prefix.
    const passage={...prior.passage,version:1,through:this.chart.through};
    const chart={...prior,stars:Array.isArray(prior.stars)?prior.stars.slice():[],
      probes:{...prior.probes},passage,last:this.last,receipt:receipt(prior.receipt)||this.chart.receipt};
    for(const {id,fixture}of levels){
      if(fixture){
        const before=prior.probes?.[fixture];
        if(chart.probes[fixture]===before)chart.probes[fixture]={...before,stars:{...before?.stars}};
        // Leave zeros in the public-shaped vector, or preserve future results.
        chart.stars[id]??=0;
      }
      shelf(chart,id).stars[id]=Math.max(this.stars[id],credit(prior,id))
    }
    if(win) {
      if(win.mode!=='won'||win.free||win.difficulty!==selected||win.fixture!==levels[win.id]?.fixture)return false;
      const target=shelf(chart,win.id);
      target.stars[win.id]=Math.max(target.stars[win.id],stars(win.life,levels[win.id].hearts||6));
      target.wins={...target.wins,[win.id]:copy(win)};
      chart.receipt={id:win.id,runId:win.runId,...win.receipt};
      if(win.fixture)chart.receipt.fixture=win.fixture;
    }
    const changed=Object.fromEntries(Object.entries(this.prefs).filter(([k,v])=>this.lastPrefs[k]!==v));
    const prefs={...this.prefs,...old.prefs,...changed};
    const ok=this.write(KEY,{...old,schema,selected,prefs,charts:{...old.charts,[selected]:chart}});
    if(!ok)return false;
    this.lastPrefs={...this.prefs};
    this.chart.receipt=chart.receipt;
    this.chart.stars=levels.map(({id})=>credit(chart,id));
    if(win){
      // Abandoning a replay or failing to save it leaves the prior run
      // available. A verified new win retires only its own older Freeplay.
      // Replace those bytes only on explicit opt-in after a conflict check.
      if(this.wins.get(win.id)?.runId!==win.runId){
        this.freeRuns.delete(win.id);
        this.pending.delete(runKey(win.id,selected,true));
      }
      this.wins.set(win.id,storedWin(chart,win.id))
    }
    return true;
  }
  // Compare the last verified slot, including the exact state within a run.
  // A background tab that resumes late must not overwrite a later watch or
  // resurrect an earlier victory after a replay in the foreground tab.
  protected(id,free=false){
    this.readFailure=false;
    const ledger=this.read(KEY),key=runKey(id,this.difficulty,free);
    const slot=this.read(key);
    if(ledger?.schema>schema)this.newer=true;
    if(incompatible(slot,id))this.bad.add(key);
    if(this.newer||this.readFailure||this.bad.has(key))return true;
    const changed=JSON.stringify(slot)!==(this.observed.get(key)??'null');
    const win=storedWin(ledger?.charts?.[this.difficulty],id);
    if(changed||win?.runId!==this.wins.get(id)?.runId){
      this.conflicts.add(key);return true
    }
    return false;
  }
  conflict(id,free=false){return this.conflicts.has(runKey(id,this.difficulty,free))}
  belongs(game,replace=false){
    const s=game.s,win=this.wins.get(s.id);
    return s.difficulty===this.difficulty&&game.rules===difficulties[this.difficulty]&&
      s.id===game.level.id&&this.canPlay(s.id)&&(!s.free||!!win&&s.seed===freeSeed(win)&&
        (replace||this.freeRuns.get(s.id)?.runId===s.runId));
  }
  slot(s){
    const value={schema:slotVersion(s.id),state:s};
    if(s.free)value.campaignRunId=this.wins.get(s.id).runId;
    return value
  }
  // Preserve the last private v1-layout slot before its first replacement.
  // Reading an old file alone must never write, convert, or delete a watch.
  preserveCourse(key,s,prior){
    if(!s.layout||!prior||prior.layout!==undefined)return true;
    const archive=key+'.layout1';
    try{
      const raw=this.storage.getItem(key);
      if(raw&&JSON.stringify(JSON.parse(raw))===this.observed.get(key)){
        if(this.storage.getItem(archive)===null)this.storage.setItem(archive,raw);
        if(this.storage.getItem(archive)===raw&&this.storage.getItem(key)===raw)return true
      }
    }catch{}
    this.pending.add(key);this.writable=false;
    return false
  }
  checkpoint(game,replace=false){
    const {s}=game;
    if(!this.belongs(game,replace)||s.mode==='won')return false;
    this.readFailure=false;
    const key=runKey(s.id,this.difficulty,s.free);
    if(this.protected(s.id,s.free)){
      if(this.readFailure&&!replace)this.pending.add(key);
      return false
    }
    const slot=this.read(key),existing=slot?.state;
    if(this.readFailure)return false;
    if(replace&&JSON.stringify(slot)!==(this.observed.get(key)??'null')){
      this.conflicts.add(key);return false
    }
    if(!s.runId)s.runId=identity();
    if(!s.free&&this.wins.get(s.id)?.runId===s.runId)return false;
    if(!replace&&existing?.runId&&existing.runId!==s.runId&&
      (s.free||existing.runId!==this.wins.get(s.id)?.runId)&&
      Game.restore(existing,undefined,this.difficulty))return false;
    if(!replace&&existing?.mode==='won'&&existing.runId===s.runId)return false;
    const watches=s.free?this.freeRuns:this.runs;
    // Ordinary purchases are playable in memory during a write failure.
    // A restart is only a proposal. Do not publish its identity to the
    // chart or move the old watch's unsaved flag until readback agrees.
    const pending=this.pending.has(key),writable=this.writable;
    if(!replace)watches.set(s.id,s);
    const saved=this.preserveCourse(key,s,existing)&&this.write(key,this.slot(s));
    if(replace){
      if(saved)watches.set(s.id,s);
      else{
        if(!pending)this.pending.delete(key);
        this.writable=writable;
      }
    }
    return saved;
  }
  credited(game){
    const s=game.s;
    return !s.free&&s.mode==='won'&&s.difficulty===this.difficulty&&this.wins.get(s.id)?.runId===s.runId;
  }
  finish(game){
    const s=game.s;
    if(!this.belongs(game)||s.mode!=='won'||!Game.restore(s,undefined,this.difficulty))return false;
    this.readFailure=false;
    const key=runKey(s.id,this.difficulty,s.free);
    if(this.protected(s.id,s.free))return false;
    if(!s.runId)s.runId=identity();
    const prior=this.read(key)?.state;
    if(this.readFailure||prior?.runId&&prior.runId!==s.runId||!this.preserveCourse(key,s,prior))return false;
    if(s.free){
      // No write to campaign credit, even if the separate slot fails.
      this.freeRuns.set(s.id,s);
      if(!this.write(key,this.slot(s)))return false;
      // A verified terminal marker also retires the slot on reload. A
      // storage provider that refuses cleanup cannot resurrect a last wave.
      this.freeRuns.delete(s.id);
      this.write(key,null);return true;
    }
    const old=this.read(KEY)?.charts?.[this.difficulty];
    if(this.readFailure)return false;
    if(storedWin(old,s.id)?.runId===s.runId){
      this.wins.set(s.id,Game.restore(storedWin(old,s.id),undefined,this.difficulty)?.s||s);this.stars[s.id]=credit(old,s.id);
      this.chart.receipt=receipt(old.receipt);
    }else{
      // If keeper persistence fails, retain the settled watch for retry. When
      // staging also fails the last *previous* working checkpoint stays intact.
      this.runs.set(s.id,s);
      this.write(key,this.slot(s));
      if(!this.save(s))return false;
    }
    this.runs.delete(s.id);
    // Successful campaign credit supersedes its staging watch, including
    // when staging failed but the keeper write succeeded.
    this.pending.delete(key);
    if(this.read(key)?.state?.runId===s.runId)this.write(key,null);
    return true
  }
  freeWatch(id,emit,restart=false){
    const win=this.wins.get(id);
    if(!this.canPlay(id)||!win||!this.stars[id]||this.protected(id,true)||this.runs.get(id)?.mode==='won')return null;
    const saved=storedWin(this.read(KEY)?.charts?.[this.difficulty],id);
    if(this.readFailure||!saved||saved.runId!==win.runId)return null;
    const active=!restart&&this.freeRuns.get(id);
    if(active)return Game.restore(active,emit,this.difficulty);
    const seed=freeSeed(win);
    const g=new Game(id,emit,this.difficulty,{free:true,seed});
    const {life,money,towers,uid}=copy(win);
    Object.assign(g.s,{life,money,towers,uid,runId:identity()});
    return this.checkpoint(g,true)?g:null;
  }
}
export function openBook(){
  let storage;
  try{storage=window.localStorage}catch{}
  return new LogBook(storage,matchMedia('(prefers-reduced-motion: reduce)').matches);
}
