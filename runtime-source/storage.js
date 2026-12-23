import {levels,levelFor} from './levels.js';
import * as maps from './map-layout.js';
const {newLayout,hasLayout,layoutSuffix,trackFor}=maps;
import {COAST_SCORE,LONG_SCORE,normalScore,scoreAllowed} from './scores.js';
import {journey,stop,preceding,following,finaleId,legacyPass,inherited} from './navigation.js';
import {difficulties} from './catalog.js';
import {Game,stars} from './game.js';
import {KeelCustody,holdsKeel as keelSave} from './keel-custody.js';
import {LoomCustody,holdsLoom,restoreLoomWatch} from './loom-custody.js';
import {registeredLoomAtlas} from './loom-atlas.js';

// v1 and v2 are read-only preferences sources. Freeplay never shares a watch,
// receipt, unlock or accounting key with the campaign.
export const LEGACY='kelpchime.keeper',PREVIOUS='kelpchime.v2.keeper';
export const KEY='kelpchime.v3.keeper',schema=3;
export const progressResetKey='kelpchime.v3.reset';
const oldProgress=/^kelpchime\.(?:watch\.|v[23]\.(?:classic|surge|tempest)\.(?:watch|free)\.\d+(?:\.|$)|v3\.side\.(?:practice|rescue|bonus|masters)(?:\.|$))/;
const progressKeys=raw=>Array.from({length:raw.length},(_,i)=>raw.key(i)).filter(k=>k&&(oldProgress.test(k)||
  k==='kelpchime.drawer.keel'||k==='kelpchime.v3.appearance.bell'));
function resetStamp(raw){
  const text=raw?.getItem(progressResetKey);
  if(text==null)return null;
  const r=JSON.parse(text);
  if(r?.version!==1||typeof r.id!=='string'||!r.id||typeof r.pending!=='boolean'||
    r.pending&&(!r.prefs||typeof r.prefs!=='object'||Array.isArray(r.prefs)))throw Error('Invalid progress reset record');
  return r
}
export function progressEpoch(raw){const r=resetStamp(raw);return r?.pending?undefined:r?.id??null}
function resetWrite(raw,key,value){
  const text=JSON.stringify(value);raw.setItem(key,text);
  if(raw.getItem(key)!==text)throw Error('Progress reset write was not saved')
}
function finishReset(raw,plan){
  if(typeof raw.key!=='function'||!Number.isSafeInteger(raw.length))throw Error('Storage is unavailable');
  for(const k of progressKeys(raw)){raw.removeItem(k);if(raw.getItem(k)!==null)throw Error('Progress still saved')}
  const prefs=plan.prefs,empty={selected:'classic',charts:{},prefs};
  // Preference-only ledgers keep an ordinary old-build rollback fresh.
  resetWrite(raw,LEGACY,{...prefs,prefs,settings:prefs});
  resetWrite(raw,PREVIOUS,{schema:2,...empty});
  resetWrite(raw,KEY,{schema,...empty});
  if(progressKeys(raw).length)throw Error('Another tab wrote progress during reset');
  resetWrite(raw,progressResetKey,{version:1,id:plan.id,pending:false})
}
function openReset(raw){
  try {
    const r=resetStamp(raw);
    if(r?.pending)finishReset(raw,r);
    return {id:r?.id??null,blocked:false}
  } catch {return {id:null,blocked:true}}
}
// Geometry editions never reuse a released checkpoint or seeded encore.
export const runKey=(id,difficulty='classic',free=false,revision=1,layout=null)=>
  'kelpchime.v3.'+difficulty+(free?'.free.':'.watch.')+id+(levels[id]?.fixture?'.'+levels[id].fixture:'')+
  (revision>1?'.score'+revision:'')+layoutSuffix(id,layout);
const layouts=id=>maps.storedLayouts?.(id)??(hasLayout(id)?[null,newLayout(id)]:[null]);
const layoutsInLedger=['cove','tall','coast'];
// Nursery B has different routes and a changed campaign spawn clock. Its
// watch envelope alone gets a newer version so an earlier private copy
// protects the slot rather than running it against the discarded channels.
const slotVersion=id=>levels[id]?.layout?4:schema;
// An older edition cannot restore towers that its island did not offer.
// Protect only those actual watches (including a dormant Rewind formation)
// with the next envelope version. The existing key and victory receipt stay.
const rosterVersion=6;
// Only in-flight shared-rate Keel watches need the next envelope. Old
// readers protect these bytes rather than firing on the previous cadence.
const cadenceVersion=7;
const cadenceWatch=s=>s?.pressureV2===1&&s.mode!=='won'||['sail','lost'].includes(s?.mode)&&s.towers?.some(t=>t?.type==='keel'&&t.keelCadenceV1===1);
function rosterWatch(s){
  const local=levels[s?.id]?.open;
  return !!(Array.isArray(local)&&s.scoreRevision===COAST_SCORE&&s.layout===newLayout(s.id)&&
    [s.towers,s.checkpoint?.towers].some(ts=>Array.isArray(ts)&&
      ts.some(t=>t&&t.type!=='keel'&&!local.includes(t.type))));
}
const legacyKeel=v=>v?.schema===5&&v.keelSchema===1;
const later=v=>v?.schema>schema&&!legacyKeel(v);
function incompatible(slot,id,revision,layout=null){
  if(!slot)return false;
  if(hasLayout(id)&&(slot.state?.layout??null)!==layout)return true;
  const permitted=hasLayout(id)&&layout===null?schema:slotVersion(id);
  return (slot.state?.scoreRevision??1)!==revision||slot.schema>(cadenceWatch(slot.state)?cadenceVersion:rosterWatch(slot.state)?rosterVersion:keelSave(slot.state)?5:permitted)||
    !hasLayout(id)&&(slot.schema===4||slot.state?.layout!==undefined)&&slot.state?.layout!==levels[id]?.layout
}
const copy=value=>JSON.parse(JSON.stringify(value));
// This marker is outside the active state. Old readers ignore it, and an
// old writer builds a new envelope without it, invalidating both aim copies
// even if its three-step cycle comes back to the same First fallback.
const aimed=(s,stamp)=>typeof stamp==='string'&&!!stamp&&stamp===s?.runId;
const aimBits=ts=>Array.isArray(ts)&&ts.some(t=>t?.aimExtra);
const extraAim=s=>aimBits(s?.towers)||aimBits(s?.checkpoint?.towers);
const withoutAim=(k,v)=>k==='aimExtra'?undefined:v;
const watchText=row=>JSON.stringify(row?.state,extraAim(row?.state)&&!aimed(row.state,row.aimV1)?withoutAim:undefined);
function restoreAim(s,stamp,mode){
 const g=restoreLoomWatch(s,undefined,mode);
 if(!g)return null;
 if(!aimed(s,stamp))for(const line of [g.s.towers,g.s.checkpoint?.towers??[]])for(const t of line)if(t)delete t.aimExtra;
 delete g.s.aimV1;
 return g
}
const restoreWin=(s,mode)=>restoreAim(s,s?.aimV1,mode);
const bool=(v,alt=false)=>typeof v==='boolean'?v:alt;
const volume=(v,alt)=>Number.isInteger(v)&&v>=0&&v<=100?v:alt;
const rating=v=>Number.isInteger(v)&&v>=0&&v<=3?v:0;
const validId=id=>Number.isInteger(id)&&!!stop(id)&&levels[id]?.id===id;
// A disposable study may borrow a future ID, but not its production save.
// Switching a course from trial to authored and back leaves both intact.
const shelf=(chart,id)=>levels[id].fixture?chart?.probes?.[levels[id].fixture]:chart;
const credit=(chart,id)=>rating(shelf(chart,id)?.stars?.[id]);
// Keep the original paid win usable by the original game build.
function storedWin(chart,id,layout){
  const variant=trackFor(id,layout);
  return variant?chart?.[variant+'Wins']?.[id]:shelf(chart,id)?.wins?.[id]
}
const stamp=n=>Number.isSafeInteger(n)&&n>0?n:0;
function lastWinAt(chart,id,layout){
  const variant=trackFor(id,layout);
  return variant?chart?.[variant+'WinAt']?.[id]??(
    chart?.[variant+'Receipt']?.id===id?chart[variant+'ReceiptAt']:0):
    chart?.oldWinAt?.[id]??(id===3?chart?.twinWinAt:0)
}
function latestReceipt(chart){
  const original=chart?.receipt,clock=chart?.receiptClock;
  const known=original&&clock?.runId===original.runId;
  let choice=original,at=known?stamp(clock.at):0;
  for(const variant of layoutsInLedger){
    const payout=chart?.[variant+'Receipt'],time=stamp(chart?.[variant+'ReceiptAt']);
    if(!payout||choice&&time<at)continue;
    // A rollback cannot update receiptClock. Its different winning run
    // must nevertheless win over whichever earlier payouts still exist.
    const before=chart[variant+'BaseRun'];
    if(original&&!known&&before!==undefined&&before!==original.runId)continue;
    choice=payout;at=time;
  }
  return choice
}
const stateKey=(id,layout)=>id+':'+(layout??'original');
const runner=(chart,kind,id,layout)=>hasLayout(id)?chart.courses[kind].get(stateKey(id,layout)):chart[kind].get(id);
function variants(chart,kind,id){
  const when=layout=>chart.order[kind].get(stateKey(id,layout))??0;
  return layouts(id).sort((a,b)=>when(b)-when(a)||Number(!!b)-Number(!!a))
    .map(layout=>runner(chart,kind,id,layout)).filter(Boolean)
}
function storeRun(chart,kind,id,layout,value,savedAt){
  if(hasLayout(id)){
    const key=stateKey(id,layout),map=chart.courses[kind],when=chart.order[kind];
    if(value){map.set(key,value);when.set(key,stamp(savedAt))}else{map.delete(key);when.delete(key)}
    value=variants(chart,kind,id)[0];
  }
  if(value)chart[kind].set(id,value);else chart[kind].delete(id)
}
// An older app can ignore this shelf without overwriting it. Campaign watches
// and six-wave encores each own separate revision-specific checkpoint keys.
const editionKey=revision=>revision===COAST_SCORE?'coastScore':revision===LONG_SCORE?'extended':null;
const edition=(chart,revision)=>revision>1?chart?.[editionKey(revision)]:chart;
const earlier=mode=>mode==='classic'?[1]:[LONG_SCORE,1];
const best=(chart,id,revision,mode)=>Math.max(credit(chart,id),
  revision>1&&mode!=='classic'?credit(chart?.extended,id):0,
  revision===COAST_SCORE?credit(chart?.coastScore,id):0);
export const rankedStars=(chart,id,mode)=>best(chart,id,COAST_SCORE,mode);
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
function receipt(v,mode,revision) {
  if(!v||!validId(v.id))return null;
  const l=levelFor(v.id,mode,revision);
  if(!l||v.fixture!==l.fixture||v.wave!==l.waves.length||v.award!==(l.waves.at(-1).pay??l.stipend)||
    !['bounty','balance','interest'].every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<50000))return null;
  return v;
}
export class LogBook {
  constructor(storage,reduced=false,currentOnly=false,loom=false){
    // The player uses only current maps. Retain every original slot and
    // receipt for storage compatibility and deliberate build rollback.
    this.currentOnly=currentOnly;
    this.loom=loom;
    this.reset=openReset(storage);
    this.storage=storage?loom?new LoomCustody(storage,KEY):new KeelCustody(storage,KEY):null;this.writable=!!storage;this.readFailure=false;this.charts=new Map();
    this.observed=new Map();this.conflicts=new Set();
    // A tiny preference update can fit when a larger tower purchase
    // cannot. Keep failed writes separate by key, watch and difficulty.
    this.pending=new Set();
    const data=this.read(KEY);
    const legacy=!data&&(this.read(PREVIOUS)||this.read(LEGACY));
    this.fresh=!!legacy;this.newer=later(data);
    this.prefs=settings(data?.prefs||legacy?.prefs||legacy?.settings||legacy,reduced);
    this.lastPrefs={...this.prefs};
    const mode=validMode(data?.selected)?data.selected:'classic';
    const saved=data?.scoreRevision;
    const revision=this.currentOnly?normalScore(mode):scoreAllowed(mode,saved)?saved:mode==='classic'||this.hasLegacy(mode)?1:LONG_SCORE;
    this.select(mode,false,revision);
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
  progressStatus(){
    try {
      const latest=resetStamp(this.storage?.raw);
      if(latest?.pending)return 'pending';
      if(!this.reset.blocked)return (latest?.id??null)===this.reset.id?'current':'changed';
    }catch{}
    return 'unavailable';
  }
  progressCurrent(){return this.progressStatus()==='current'}
  resetProgress(){
    const raw=this.storage?.raw;
    if(!raw||typeof raw.key!=='function'||!Number.isSafeInteger(raw.length)||!this.progressCurrent())return false;
    try {
      const plan={version:1,id:identity(),pending:true,prefs:{...this.prefs}};
      resetWrite(raw,progressResetKey,plan); // Durable consent before removing anything.
      finishReset(raw,plan);
      return true
    }catch{return false}
  }
  // Verification is part of the write. Silently discarded writes must not
  // be mistaken for durable progress (some storage adapters just no-op).
  write(key,value,settled) {
    if(!this.progressCurrent())return false;
    if(value!==null)this.pending.add(key);
    if(!this.storage||this.readFailure)return false;
    try {
      const json=value===null?null:JSON.stringify(value);
      let ok;
      if(key===KEY&&value!==null)ok=this.storage.commit(json);
      else{
        if(value===null)this.storage.removeItem(key,settled);else this.storage.setItem(key,json);
        // Removing a side watch deliberately reveals its untouched old
        // watch again, so the verified removal must target the side itself.
        ok=this.storage.confirm(key,json)
      }
      if(ok){
        this.pending.delete(key);
        if(key!==KEY)this.observed.set(key,json??JSON.stringify(this.read(key)))
      }
      this.writable=ok;return ok;
    }catch{this.writable=false;return false}
  }
  get unsavedWatches(){return this.pending.size>(this.pending.has(KEY)?1:0)}
  get settingsPending(){return this.pending.has(KEY)}
  watchPending(id,free=false,mode=this.difficulty,revision=this.revision){
    return layouts(id).some(layout=>this.pending.has(runKey(id,mode,free,revision,layout)))
  }
  activeLayout(id,free=false){
    if(this.currentOnly||!hasLayout(id))return newLayout(id)??null;
    const current=(free?this.freeRuns:this.runs).get(id)||(free?this.wins.get(id):null);
    return current?current.layout??null:newLayout(id)
  }
  watchSaved(game){
    const s=game.s,layout=s.layout??null,key=runKey(s.id,s.difficulty,s.free,this.revision,layout);
    if(!this.storage||s.difficulty!==this.difficulty||(s.scoreRevision??1)!==this.revision||this.pending.has(key)||this.protected(s.id,s.free,layout))return false;
    // A paused view may be revisited via Settings. Prove that the last
    // verified slot still holds the exact paused state, including its tick.
    return watchText(this.read(key))===JSON.stringify(s)
  }
  hasLegacy(mode){
    if(mode==='classic')return false;
    const d=this.read(KEY)?.charts?.[mode];
    return levels.some(({id})=>credit(d,id)||layouts(id).some(layout=>
      this.read(runKey(id,mode,false,1,layout))||this.read(runKey(id,mode,true,1,layout))));
  }
  select(mode,remember=true,revision=1){
    if(!validMode(mode)||!scoreAllowed(mode,revision)||this.currentOnly&&revision!==normalScore(mode))return false;
    this.difficulty=mode;this.revision=revision;
    const track=mode+':'+revision;
    // Re-selecting a difficulty must not discard its session-only changes.
    const local=this.unsavedWatches&&levels.some(({id})=>this.watchPending(id,false,mode,revision)||this.watchPending(id,true,mode,revision));
    if(!this.charts.has(track)||this.writable&&!this.newer&&!local){
      const prior=this.read(KEY)?.charts?.[mode],data=edition(prior,revision);
      const before=revision===COAST_SCORE?earlier(mode).map(x=>edition(prior,x)).find(Boolean):null;
      const chart={
        stars:levels.map(l=>best(prior,l.id,revision,mode)),through:legacyPass(revision===LONG_SCORE?prior:data??before),
        last:validId(data?.last)?data.last:validId(before?.last)?before.last:0,receipt:receipt(latestReceipt(data),mode,revision),
        runs:new Map(),freeRuns:new Map(),wins:new Map(),bad:new Set(),
        courses:{runs:new Map(),freeRuns:new Map(),wins:new Map()},
        order:{runs:new Map(),freeRuns:new Map(),wins:new Map()}
      };
      for(const {id}of levels){
        for(const layout of layouts(id)){
          const win=storedWin(data,id,layout);
          if(!win?.runId||win.id!==id||win.free||win.mode!=='won')continue;
          const paid=restoreWin(win,mode);
          // Never transfer a paid tower layout or seed to another course.
          if(paid&&(paid.s.scoreRevision??1)===revision)
            storeRun(chart,'wins',id,layout,paid.s,lastWinAt(data,id,layout));
        }
        for(const free of [false,true])for(const layout of layouts(id)){
          const key=runKey(id,mode,free,revision,layout),raw=this.read(key);
          if(!this.readFailure){this.observed.set(key,JSON.stringify(raw));this.conflicts.delete(key)}
          if(!raw)continue;
          if(incompatible(raw,id,revision,layout)){chart.bad.add(key);continue}
          const g=(raw.schema===schema||raw.schema===slotVersion(id)||raw.schema===5&&keelSave(raw.state)||
            raw.schema===rosterVersion&&rosterWatch(raw.state)||raw.schema===cadenceVersion&&cadenceWatch(raw.state))&&restoreAim(raw.state,raw.aimV1,mode);
          if(!g||g.s.id!==id||g.s.free!==free)continue;
          const won=runner(chart,'wins',id,layout);
          if(!free&&(won?.runId===g.s.runId||
            !trackFor(id,layout)&&revision===1&&this.storage.legacyShadow(mode,id,g.s.runId)))continue;
          if(free&&(g.s.mode==='won'||!fromVictory(raw,won)))continue;
          storeRun(chart,free?'freeRuns':'runs',id,layout,g.s,raw.savedAt)
        }
      }
      this.charts.set(track,chart);
    }
    this.chart=this.charts.get(track);
    if(remember)this.save();
    return true
  }
  get stars(){return this.chart.stars}
  get last(){return this.chart.last}
  set last(id){if(validId(id))this.chart.last=id}
  visible(kind){
    if(!this.currentOnly)return this.chart[kind];
    return new Map([...this.chart[kind]].flatMap(([id])=>{
      const watch=runner(this.chart,kind,id,newLayout(id)??null);
      return watch?[[id,watch]]:[]
    }))
  }
  get runs(){return this.visible('runs')}
  get freeRuns(){return this.visible('freeRuns')}
  get wins(){return this.visible('wins')}
  get bad(){return this.chart.bad}
  state(id,kind,layout){return runner(this.chart,kind,id,layout)}
  choices(id,kind){return hasLayout(id)?variants(this.chart,kind,id):[this.chart[kind].get(id)].filter(Boolean)}
  retiredWatch(id){
    const active=newLayout(id)??null,played=s=>!!s&&(s.wave||s.mode!=='plan'||s.rewound||s.towers?.some(Boolean));
    return layouts(id).some(layout=>{
      if(layout!==active&&played(this.state(id,'runs',layout)))return true;
      if(this.revision!==LONG_SCORE)return false;
      const old=this.read(runKey(id,this.difficulty,false,1,layout));
      return !!old&&!incompatible(old,id,1,layout)&&played(Game.restore(old.state,undefined,this.difficulty)?.s)
    })
  }
  // Report a valid incompatible watch or paid Freeplay without ever copying
  // its seed, towers, price receipts or byte offsets into the new wave score.
  archived(id){
    if(this.revision!==COAST_SCORE)return null;
    const mode=this.difficulty,prior=this.read(KEY)?.charts?.[mode],found={watch:false,paid:false,free:false};
    const valid=(s,revision,layout,free)=>s?.id===id&&s.free===free&&(s.layout??null)===layout&&
      (s.scoreRevision??1)===revision&&!!Game.restore(s,undefined,mode);
    const slot=(free,rev,layout)=>{
      const v=this.read(runKey(id,mode,free,rev,layout));
      if(v&&[schema,slotVersion(id),5].includes(v.schema)&&!incompatible(v,id,rev,layout))return v
    };
    for(const rev of earlier(mode))for(const layout of layouts(id)){
      const shelf=edition(prior,rev),win=storedWin(shelf,id,layout);
      if(win?.runId&&win.mode==='won'&&valid(win,rev,layout,false)){
        found.paid=true;
        const extra=slot(true,rev,layout);
        if(extra?.state?.mode!=='won'&&valid(extra?.state,rev,layout,true)&&fromVictory(extra,win))found.free=true
      }
      const run=slot(false,rev,layout)?.state;
      if(run?.runId!==win?.runId&&valid(run,rev,layout,false)&&
        (run.wave||run.mode!=='plan'||run.rewound||run.towers.some(Boolean)))found.watch=true
    }
    return found.watch||found.paid?found:null
  }
  get previousReceipt(){
    if(this.revision!==COAST_SCORE)return null;
    const old=this.read(KEY)?.charts?.[this.difficulty];
    return earlier(this.difficulty).map(rev=>receipt(latestReceipt(edition(old,rev)),this.difficulty,rev)).find(Boolean)
  }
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
    if(this.canPlay(this.last)&&!this.wins.has(this.last)){
      const archived=this.archived(this.last);
      if(archived?.watch||archived?.free)return this.last
    }
    const prior=this.chart.through;
    if(prior!==null&&!this.stars[prior]&&this.canPlay(prior))return prior;
    const next=following(this.chart.receipt?.id);
    if(next!==null&&!this.stars[next]&&this.canPlay(next))return next;
    return this.unlocked
  }
  get completed(){return this.stars.every(Boolean)}
  save(win=null){
    if(!this.progressCurrent())return false;
    this.readFailure=false;
    const old=this.read(KEY)||{};
    if(later(old)||this.newer){this.newer=true;return false}
    if(this.readFailure)return false;
    const selected=this.difficulty,revision=this.revision;
    const parent=old.charts?.[selected]||{},prior=edition(parent,revision)||{};
    const layout=win?.layout??null;
    if(win&&storedWin(prior,win.id,layout)?.runId!==this.state(win.id,'wins',layout)?.runId){
      this.conflicts.add(runKey(win.id,selected,false,revision,win.layout));return false
    }
    // Persist the carried opening once. A subsequent save in a fresh
    // profile must not infer old access from an increasing star prefix.
    const passage={...prior.passage,version:1,through:this.chart.through};
    const chart={...prior,stars:Array.isArray(prior.stars)?prior.stars.slice():[],
      probes:{...prior.probes},passage,last:this.last,receipt:receipt(prior.receipt,selected,revision)||(layoutsInLedger.some(key=>prior[key+'Receipt'])?undefined:this.chart.receipt)};
    for(const {id,fixture}of levels){
      if(fixture){
        const before=prior.probes?.[fixture];
        if(chart.probes[fixture]===before)chart.probes[fixture]={...before,stars:{...before?.stars}};
        // Leave zeros in the public-shaped vector, or preserve future results.
        chart.stars[id]??=0;
      }
      shelf(chart,id).stars[id]=revision===COAST_SCORE?credit(prior,id):Math.max(this.stars[id],best(parent,id,revision,selected))
    }
    if(win) {
      if(win.mode!=='won'||win.free||win.difficulty!==selected||(win.scoreRevision??1)!==revision||win.fixture!==levels[win.id]?.fixture)return false;
      const target=shelf(chart,win.id);
      target.stars[win.id]=Math.max(target.stars[win.id],stars(win.life,levels[win.id].hearts||6));
      const at=Date.now(),payout={id:win.id,runId:win.runId,...win.receipt};
      if(win.fixture)payout.fixture=win.fixture;
      const variant=trackFor(win.id,layout);
      const paid=copy(win); // Settled wins are immutable; older explicit replays get a new run ID.
      if(extraAim(paid))paid.aimV1=paid.runId;else delete paid.aimV1;
      if(variant){
        const winsKey=variant+'Wins',timesKey=variant+'WinAt';
        chart[winsKey]={...prior[winsKey],[win.id]:paid};
        chart[timesKey]={...prior[timesKey],[win.id]:at};
        chart[variant+'Receipt']=payout;
        chart[variant+'ReceiptAt']=at;
        chart[variant+'BaseRun']=prior.receipt?.runId??null
      }else{
        target.wins={...target.wins,[win.id]:paid};
        chart.receipt=payout;
        chart.receiptClock={runId:win.runId,at};
        if(hasLayout(win.id))chart.oldWinAt={...prior.oldWinAt,[win.id]:at}
      }
    }
    const changed=Object.fromEntries(Object.entries(this.prefs).filter(([k,v])=>this.lastPrefs[k]!==v));
    const prefs={...this.prefs,...old.prefs,...changed};
    // The expanded score owns separate slots and its own receipt shelf;
    // KeelCustody protects legacy-rule reads without changing root schema.
    if(revision===LONG_SCORE&&(prior.keelSchema===1||keelSave(win)))chart.keelSchema=1;
    const grouped=revision>1?{...parent,[editionKey(revision)]:chart}:chart;
    const chosen=revision>1||old.scoreRevision!==undefined?{scoreRevision:revision}:{};
    const ok=this.write(KEY,{...old,...chosen,schema,selected,prefs,charts:{...old.charts,[selected]:grouped}});
    if(!ok)return false;
    this.lastPrefs={...this.prefs};
    this.chart.receipt=latestReceipt(chart);
    this.chart.stars=levels.map(({id})=>best(grouped,id,revision,selected));
    if(win){
      // Abandoning a replay or failing to save it leaves the prior run
      // available. A verified new win retires only its own older Freeplay.
      // Replace those bytes only on explicit opt-in after a conflict check.
      if(this.state(win.id,'wins',layout)?.runId!==win.runId){
        storeRun(this.chart,'freeRuns',win.id,layout);
        this.pending.delete(runKey(win.id,selected,true,revision,layout));
      }
      storeRun(this.chart,'wins',win.id,layout,restoreWin(storedWin(chart,win.id,layout),selected)?.s??win,
        lastWinAt(chart,win.id,layout))
    }
    return true;
  }
  // Compare the last verified slot, including the exact state within a run.
  // A background tab that resumes late must not overwrite a later watch or
  // resurrect an earlier victory after a replay in the foreground tab.
  protected(id,free=false,layout=this.activeLayout(id,free)){
    if(!this.progressCurrent())return true;
    this.readFailure=false;
    const ledger=this.read(KEY),key=runKey(id,this.difficulty,free,this.revision,layout);
    const slot=this.read(key);
    if(later(ledger))this.newer=true;
    if(incompatible(slot,id,this.revision,layout))this.bad.add(key);
    if(this.newer||this.readFailure||this.bad.has(key))return true;
    const changed=JSON.stringify(slot)!==(this.observed.get(key)??'null');
    const win=storedWin(edition(ledger?.charts?.[this.difficulty],this.revision),id,layout);
    if(changed||win?.runId!==this.state(id,'wins',layout)?.runId){
      this.conflicts.add(key);return true
    }
    return false;
  }
  conflict(id,free=false,layout=this.activeLayout(id,free)){
    return this.conflicts.has(runKey(id,this.difficulty,free,this.revision,layout))
  }
  belongs(game,replace=false){
    if(game.side||holdsLoom(game.s)&&!this.loom)return false; // Experimental state requires custody; side watches never earn ranked credit.
    const s=game.s,layout=hasLayout(s.id)?s.layout??null:null,win=this.state(s.id,'wins',layout);
    return s.difficulty===this.difficulty&&(s.scoreRevision??1)===this.revision&&game.rules===difficulties[this.difficulty]&&
      s.id===game.level.id&&this.canPlay(s.id)&&(!s.free||!!win&&s.seed===freeSeed(win)&&
        (replace||this.state(s.id,'freeRuns',layout)?.runId===s.runId));
  }
  slot(s){
    const version=hasLayout(s.id)&&!s.layout?schema:slotVersion(s.id);
    const layout=hasLayout(s.id)?s.layout??null:null;
    const value={schema:cadenceWatch(s)?cadenceVersion:rosterWatch(s)?rosterVersion:keelSave(s)?5:version,state:s};
    if(extraAim(s))value.aimV1=s.runId;
    if(hasLayout(s.id)){
      const current=this.chart.order[s.free?'freeRuns':'runs'];
      value.savedAt=Math.max(Date.now(),...layouts(s.id).map(v=>(current.get(stateKey(s.id,v))??0)+1));
    }
    if(s.free)value.campaignRunId=this.state(s.id,'wins',layout).runId;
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
    const layout=s.layout??null,key=runKey(s.id,this.difficulty,s.free,this.revision,layout);
    if(this.protected(s.id,s.free,layout)){
      if(this.readFailure&&!replace)this.pending.add(key);
      return false
    }
    const slot=this.read(key),existing=slot?.state;
    if(this.readFailure)return false;
    if(replace&&JSON.stringify(slot)!==(this.observed.get(key)??'null')){
      this.conflicts.add(key);return false
    }
    if(!s.runId)s.runId=identity();
    const paid=this.state(s.id,'wins',layout);
    if(!s.free&&paid?.runId===s.runId)return false;
    if(!replace&&existing?.runId&&existing.runId!==s.runId&&
      (s.free||existing.runId!==paid?.runId)&&
      restoreLoomWatch(existing,undefined,this.difficulty))return false;
    if(!replace&&existing?.mode==='won'&&existing.runId===s.runId)return false;
    const kind=s.free?'freeRuns':'runs';
    // Just opening an unchanged watch is not a newer save. Leave its
    // original checkpoint byte-for-byte intact, including pre-cove slots.
    if(hasLayout(s.id)&&!replace&&existing&&(!rosterWatch(s)||slot.schema>=rosterVersion)&&
      watchText(slot)===JSON.stringify(s)){
      storeRun(this.chart,kind,s.id,layout,s,slot.savedAt);
      this.pending.delete(key);return true
    }
    // Ordinary purchases are playable in memory during a write failure.
    // A restart is only a proposal. Do not publish its identity to the
    // chart or move the old watch's unsaved flag until readback agrees.
    const pending=this.pending.has(key),writable=this.writable;
    const slotValue=this.slot(s);
    if(!replace)storeRun(this.chart,kind,s.id,layout,s,slotValue.savedAt);
    const saved=this.preserveCourse(key,s,existing)&&this.write(key,slotValue);
    if(replace){
      if(saved)storeRun(this.chart,kind,s.id,layout,s,slotValue.savedAt);
      else{
        if(!pending)this.pending.delete(key);
        this.writable=writable;
      }
    }
    return saved;
  }
  credited(game){
    const s=game.s;
    return !s.free&&s.mode==='won'&&s.difficulty===this.difficulty&&this.state(s.id,'wins',s.layout??null)?.runId===s.runId;
  }
  finish(game){
    const s=game.s;
    if(!this.belongs(game)||s.mode!=='won'||!restoreLoomWatch(s,undefined,this.difficulty))return false;
    this.readFailure=false;
    const layout=s.layout??null,key=runKey(s.id,this.difficulty,s.free,this.revision,layout);
    if(this.protected(s.id,s.free,layout))return false;
    if(!s.runId)s.runId=identity();
    const prior=this.read(key)?.state;
    if(this.readFailure||prior?.runId&&prior.runId!==s.runId||!this.preserveCourse(key,s,prior))return false;
    if(s.free){
      // No write to campaign credit, even if the separate slot fails.
      const slot=this.slot(s);
      storeRun(this.chart,'freeRuns',s.id,layout,s,slot.savedAt);
      if(!this.write(key,slot))return false;
      // A verified terminal marker also retires the slot on reload. A
      // storage provider that refuses cleanup cannot resurrect a last wave.
      storeRun(this.chart,'freeRuns',s.id,layout);
      this.write(key,null,s);return true;
    }
    const old=edition(this.read(KEY)?.charts?.[this.difficulty],this.revision);
    if(this.readFailure)return false;
    const paid=storedWin(old,s.id,layout);
    if(paid?.runId===s.runId){
      storeRun(this.chart,'wins',s.id,layout,restoreWin(paid,this.difficulty)?.s||s,
        lastWinAt(old,s.id,layout));
      this.stars[s.id]=Math.max(this.stars[s.id],credit(old,s.id));
      this.chart.receipt=receipt(latestReceipt(old),this.difficulty,this.revision);
    }else{
      // If keeper persistence fails, retain the settled watch for retry. When
      // staging also fails the last *previous* working checkpoint stays intact.
      const slot=this.slot(s);
      storeRun(this.chart,'runs',s.id,layout,s,slot.savedAt);
      this.write(key,slot);
      if(!this.save(s))return false;
    }
    storeRun(this.chart,'runs',s.id,layout);
    // Successful campaign credit supersedes its staging watch, including
    // when staging failed but the keeper write succeeded.
    this.pending.delete(key);
    if(this.read(key)?.state?.runId===s.runId||this.loom&&this.storage.ownLoomSlot(key,s)){
      const cleaned=this.write(key,null,s);
      // Refused housekeeping must not masquerade as a different-tab edit
      // once the real paid receipt is already durably committed.
      if(!cleaned&&this.loom&&this.storage.unchangedSettledLoomBase(key,s)){
        const effective=this.read(key);
        if(!this.readFailure)this.observed.set(key,JSON.stringify(effective))
      }
    }
    return true
  }
  freeWatch(id,emit,restart=false,course=this.activeLayout(id,true)){
    const win=this.state(id,'wins',course);
    if(!this.canPlay(id)||!win||!this.stars[id]||this.protected(id,true,course)||this.state(id,'runs',course)?.mode==='won')return null;
    const saved=storedWin(edition(this.read(KEY)?.charts?.[this.difficulty],this.revision),id,course);
    if(this.readFailure||!saved||saved.runId!==win.runId)return null;
    const active=!restart&&this.state(id,'freeRuns',course);
    if(active)return restoreLoomWatch(active,emit,this.difficulty);
    const seed=freeSeed(win);
    const layout=hasLayout(id)?win.layout??null:levels[id]?.layout;
    const loomAtlas=this.loom&&holdsLoom(win)?registeredLoomAtlas(levelFor(id,this.difficulty,this.revision,true,seed,layout)):null;
    const g=new Game(id,emit,this.difficulty,{free:true,seed,revision:this.revision,layout,loomAtlas});
    const {life,money,towers,uid}=copy(win);
    Object.assign(g.s,{life,money,towers,uid,runId:identity()});
    return this.checkpoint(g,true)?g:null;
  }
}
export function openBook(){
  let storage;
  try{storage=window.localStorage}catch{}
  return new LogBook(storage,matchMedia('(prefers-reduced-motion: reduce)').matches,true,true);
}
