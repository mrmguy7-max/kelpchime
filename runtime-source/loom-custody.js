import {KeelCustody} from './keel-custody.js';
import {Game} from './game.js';
import {levelFor} from './levels.js';
import {COAST_SCORE} from './scores.js';
import {registeredLoomAtlas} from './loom-atlas.js';

const keyParts=/^kelpchime\.v3\.(classic|surge|tempest)\.(watch|free)\.(\d+)\.score3\.coast1$/;
const modes=['classic','surge','tempest'];
const parse=s=>{try{return s==null?null:JSON.parse(s)}catch{return null}};
const id=s=>typeof s?.runId==='string'?s.runId:null, stable=v=>v===undefined?null:JSON.stringify(v);
const pending=(slot,s)=>!!id(s)&&slot?.state?.runId===s.runId;
const reg=(raw,mode)=>raw?.charts?.[mode]?.coastScore;
const protectedState=new WeakMap();
const forked=s=>[s?.towers,s?.checkpoint?.towers].some(ts=>Array.isArray(ts)&&ts.some(t=>t?.loomV1));
export const loomSide=k=>k+'.loom1';
export function restoreLoomWatch(s,emit,mode=s?.difficulty){
 try{
  const layout=s?.layout??null,level=forked(s)&&levelFor(s.id,mode,s.scoreRevision,!!s.free,s.seed,layout,false,s.pressureV1===1,s.pressureV2===1);
  const atlas=level&&registeredLoomAtlas(level);
  return Game.restore(s,emit,mode,atlas||null)
 }catch{return null}
}
function valid(s,mode,map,free,requiresCustom=false){
 if(!id(s)||s.id!==map||s.difficulty!==mode||s.free!==free||s.scoreRevision!==COAST_SCORE||requiresCustom&&!forked(s))return false;
 if(!protectedState.has(s))protectedState.set(s,!!restoreLoomWatch(s,undefined,mode));
 return protectedState.get(s)
}
// For a normal installed predecessor both physical data structures remain readable:
// integer watch at its usual key and original coastWins inside the keeper. New
// anchored reads overlay a versioned fork only while its exact predecessor and
// installed course still match. No mutation is performed by reads or open.
export class LoomCustody extends KeelCustody{
 constructor(raw,keeper){super(raw,keeper);this.loomWatches=new Map()}
 paidChoice(mode,map){
  const chart=reg(this.root(),mode),record=chart?.loomWinsV1?.[map],physical=chart?.coastWins?.[map];
  if(![1,2].includes(record?.v)||record.before!==stable(physical)||record.win?.mode!=='won'||
    !valid(record.win,mode,map,false,record.v===1)||!Number.isSafeInteger(record.at)||record.at<0)return {win:physical,record:null};
  return {win:record.win,record}
 }
 choice(mode,map){return this.paidChoice(mode,map).win}
 watch(key,parts=keyParts.exec(key)){
  if(!parts)return null;
  const side=loomSide(key),encoded=this.raw.getItem(side);
  if(!encoded){this.loomWatches.delete(key);return null}
  let probe=this.loomWatches.get(key);
  if(probe?.encoded!==encoded){
   const record=parse(encoded),slot=parse(record?.slot),state=slot?.state;
   probe={encoded,record,slot,ok:[1,2].includes(record?.v)&&[4,5,6,7].includes(slot?.schema)&&valid(state,parts[1],+parts[3],parts[2]==='free',record.v===1)};
   this.loomWatches.set(key,probe)
  }
  const {record,slot}=probe;
  if(!probe.ok||record.before!==this.raw.getItem(key)||record.paid!==id(this.choice(parts[1],+parts[3]))||
   parts[2]==='free'&&slot.campaignRunId!==record.paid)return null;
  return probe
 }
 getItem(key){
  if(key!==this.key)return this.watch(key)?.record.slot??super.getItem(key);
  const base=super.getItem(key),root=parse(base);
  let charts;
  for(const mode of modes){
   const c=reg(root,mode);if(!c?.loomWinsV1)continue;
   let wins,times;
   for(const k of Object.keys(c.loomWinsV1)){
    const {win:w,record:e}=this.paidChoice(mode,+k);
    if(!e)continue;
    (wins??={...c.coastWins})[k]=w;
    (times??={...c.coastWinAt})[k]=e.at
   }
   if(!wins)continue;
   const paid=c.loomReceiptV1,seen=paid&&wins[paid.id],mayShow=seen&&paid.runId===id(seen)&&paid.before===stable(c.coastReceipt);
   (charts??={...root.charts})[mode]={...root.charts[mode],coastScore:{...c,coastWins:wins,coastWinAt:times,
    ...(mayShow?{coastReceipt:paid.receipt,coastReceiptAt:paid.at,coastBaseRun:paid.base}:null)}}
  }
  return charts?JSON.stringify({...root,charts}):base
 }
 archive(side,prior){
  // Bound one course's closed historical generations, not its autosaves.
  // Identical bytes reuse the immutable archive. Never delete or overwrite
  // distinct prior data; if quota or the bound is hit, the regular watch
  // remains playable and this newest custom write fails visibly.
  let vacancy=null;
  for(let n=0;n<64;n++){
   const key=side+'.saved.v2-'+n,existing=this.raw.getItem(key);
   if(existing===prior)return true;
   if(existing===null&&vacancy===null)vacancy=key;
  }
  if(vacancy===null)return false;
  this.raw.setItem(vacancy,prior);
  return this.raw.getItem(vacancy)===prior
 }
 setItem(key,text){
  const parts=keyParts.exec(key),slot=parts&&parse(text),s=slot?.state;
  if(!parts||!s)return super.setItem(key,text);
  const [,,type,rawMap]=parts,mode=parts[1],map=+rawMap,logical=this.watch(key,parts),p=this.paidChoice(mode,map);
  // Side ownership and a custom paid Freeplay parent survive loss of the
  // last anchored piece. Otherwise an ordinary sell can overwrite the exact
  // incompatible predecessor despite neither watch being intended to merge.
  if(!forked(s)&&!pending(logical?.slot,s)&&!(type==='free'&&p.record&&slot.campaignRunId===id(p.win)))return super.setItem(key,text);
  if(!valid(s,mode,map,type==='free'))throw Error('Invalid Loom watch');
  const raw=this.raw.getItem(key),paid=id(p.win);
  if(type==='free'&&slot.campaignRunId!==paid)throw Error('Freeplay parent changed');
  const side=loomSide(key),prior=this.raw.getItem(side);
  if(prior&&(!logical||!pending(logical.slot,s))&&
    (!this.archive(side,prior)||this.raw.getItem(side)!==prior))throw Error('Old Loom fork could not be preserved');
  if(raw!==this.raw.getItem(key)||paid!==id(this.choice(mode,map)))throw Error('Course changed');
  this.raw.setItem(side,JSON.stringify({v:2,before:raw,paid,slot:text}))
 }
 ownLoomSlot(key,settled){
  const p=keyParts.exec(key);if(!p)return false;
  const parked=parse(this.raw.getItem(loomSide(key))),slot=parse(parked?.slot);
  return [1,2].includes(parked?.v)&&[4,5,6,7].includes(slot?.schema)&&pending(slot,settled)&&
   valid(slot.state,p[1],+p[3],p[2]==='free',parked.v===1)
 }
 unchangedSettledLoomBase(key,settled){
  if(!this.ownLoomSlot(key,settled))return false;
  const p=keyParts.exec(key),r=parse(this.raw.getItem(loomSide(key)));
  return r.before===this.raw.getItem(key)&&id(this.choice(p[1],+p[3]))===id(settled)
 }
 removeItem(key,settled){
  const side=loomSide(key);
  // A settled custom win updates the paid pointer, so the side stops satisfying
  // watch(). Exact run ownership, not "active overlay" status, controls cleanup.
  if(this.ownLoomSlot(key,settled)){
   this.raw.removeItem(side);
   this.removed={key,ok:this.raw.getItem(side)===null};
   return
  }
  return super.removeItem(key,settled)
 }
 commit(text){
  const next=parse(text),rawRoot=this.root();if(!next)return false;
  for(const mode of modes){
   const draft=reg(next,mode),raw=reg(rawRoot,mode);
   if(!draft?.coastWins)continue;
   for(const [k,w] of Object.entries(draft.coastWins)){
    const map=+k,prior=raw?.loomWinsV1?.[k],physical=raw?.coastWins?.[k];
    const side='kelpchime.v3.'+mode+'.watch.'+map+'.score3.coast1';
    const priorFork=this.paidChoice(mode,map);
    if(!forked(w)&&!this.ownLoomSlot(side,w)&&!(priorFork.record&&id(priorFork.win)===id(w)))continue;
    if(w.mode!=='won'||!valid(w,mode,map,false))return false;
    const at=draft.coastWinAt?.[k];
    if(!Number.isSafeInteger(at)||at<0)return false;
    const keep=prior&&id(prior.win)===id(w)&&prior.before===stable(physical);
    (draft.loomWinsV1??={...raw?.loomWinsV1})[k]=keep?prior:{v:2,before:stable(physical),win:w,at};
    if(physical){draft.coastWins[k]=physical; (draft.coastWinAt??={})[k]=raw?.coastWinAt?.[k]}
    else {delete draft.coastWins[k];if(draft.coastWinAt)delete draft.coastWinAt[k]}
    if(draft.coastReceipt?.runId===id(w)){
      const before=stable(raw?.coastReceipt),receipt=draft.coastReceipt;
      const known=raw?.loomReceiptV1;
      draft.loomReceiptV1=known&&known.runId===id(w)&&known.before===before?known:
       {id:map,at,before,runId:id(w),receipt,base:draft.coastBaseRun??null};
      if(raw?.coastReceipt){draft.coastReceipt=raw.coastReceipt;draft.coastReceiptAt=raw.coastReceiptAt;draft.coastBaseRun=raw.coastBaseRun}
      else{delete draft.coastReceipt;delete draft.coastReceiptAt;delete draft.coastBaseRun}
    }
   }
  }
  return super.commit(JSON.stringify(next))
 }
}
export {forked as holdsLoom};
