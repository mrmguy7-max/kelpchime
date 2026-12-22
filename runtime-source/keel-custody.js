import {Game} from './game.js';

// Older editions may continue every supported watch. A legacy-rules Keel
// forks into a side slot, while genuine ranked stars stay in the normal
// schema-3 keeper. Neither the old paid win nor its Freeplay is rewritten.
const parse=text=>{try{return text?JSON.parse(text):null}catch{return null}};
const ident=s=>typeof s?.runId==='string'?s.runId:null;
const known=['classic','surge','tempest'],path=/^kelpchime\.v3\.(classic|surge|tempest)\.(watch|free)\.(\d+)$/;
export const holdsKeel=s=>Array.isArray(s?.towers)&&s.towers.some(t=>t?.type==='keel');
export const oldKeelKey=k=>k+'.keel1';
const winId=(chart,id)=>ident(chart?.wins?.[id]);
const checked=new WeakMap();
function valid(s,mode){
 if(!ident(s)||s.difficulty!==mode||(s.scoreRevision??1)!==1)return false;
 if(!checked.has(s)){
   let ok=false;
   try{ok=!!Game.restore(s,undefined,mode)}catch{}
   checked.set(s,ok)
 }
 return checked.get(s)
}
const linked=(chart,id,record,mode)=>!!record?.win&&record.before===winId(chart,id)&&
  record.win.id===Number(id)&&record.win.mode==='won'&&!record.win.free&&valid(record.win,mode);

export class KeelCustody {
 constructor(raw,key){this.raw=raw;this.key=key;this.sides=new Map()}
 root(){
   const text=this.raw.getItem(this.key);
   if(text!==this.text){this.text=text;this.book=parse(text)}
   return this.book
 }
 found(key,parts=path.exec(key)){
   if(!parts)return null;
   const [,mode,type,id]=parts,bytes=this.raw.getItem(oldKeelKey(key));
   if(!bytes){this.sides.delete(key);return null}
   let probe=this.sides.get(key);
   if(probe?.bytes!==bytes){
     const carry=parse(bytes),slot=typeof carry?.text==='string'&&parse(carry.text),state=slot?.state;
     const ok=carry?.version===1&&[3,4,5].includes(slot?.schema)&&(slot.schema===5)===holdsKeel(state)&&
       state?.id===Number(id)&&state.free===(type==='free')&&valid(state,mode);
     this.sides.set(key,probe={bytes,carry,slot,ok})
   }
   const {carry,slot}=probe,chart=this.root()?.charts?.[mode],regular=parse(this.raw.getItem(key));
   if(!probe.ok||carry.watch!==ident(regular?.state)||carry.win!==winId(chart,id))return null;
   if(type==='free'){
     const paid=chart?.keelWins?.[id],win=linked(chart,id,paid,mode)?paid.win:chart?.wins?.[id];
     if(slot.campaignRunId!==ident(win))return null
   }
   return probe
 }
 legacyShadow(mode,id,watch){
   const chart=this.root()?.charts?.[mode],fork=chart?.keelWins?.[id];
   return !!watch&&linked(chart,id,fork,mode)&&fork.watch===watch
 }
 getItem(key){
   if(key!==this.key)return this.found(key)?.carry.text??this.raw.getItem(key);
   const o=this.root();
   if(o?.schema!==3)return this.text;
   let charts;
   for(const mode of known){
     const chart=o.charts?.[mode];
     if(!chart?.keelWins)continue;
     let wins;
     for(const [id,record] of Object.entries(chart.keelWins)){
       if(!linked(chart,id,record,mode))continue;
       (wins??={...chart.wins})[id]=record.win
     }
     if(!wins)continue;
     const kept=chart.keelReceipt,r=kept?.receipt,record=r&&chart.keelWins[r.id];
     const latest=kept?.before===ident(chart.receipt)&&linked(chart,r?.id,record,mode)&&ident(record.win)===ident(r)?
       {id:r.id,runId:r.runId,...record.win.receipt}:chart.receipt;
     (charts??={...o.charts})[mode]={...chart,wins,receipt:latest}
   }
   return charts?JSON.stringify({...o,charts}):this.text
 }
 setItem(key,text){
   const parts=path.exec(key),s=parts&&parse(text)?.state;
   if(!s)return this.raw.setItem(key,text);
   const existing=this.found(key,parts);
   if(!holdsKeel(s)&&(!existing||ident(existing.slot.state)!==ident(s)))return this.raw.setItem(key,text);
   const side=oldKeelKey(key),prior=this.raw.getItem(side);
   if(prior&&(!existing||ident(existing.slot.state)!==ident(s))){
     // An older-edition replay may supersede a pointer. Park the private
     // fork rather than replacing a run ID the player could not see there.
     const former=ident(parse(parse(prior)?.text)?.state),archive=side+'.saved.'+encodeURIComponent(former??'unreadable');
     if(this.raw.getItem(archive)===null)this.raw.setItem(archive,prior);
     if(this.raw.getItem(archive)!==prior||this.raw.getItem(side)!==prior)
       throw Error('Keel predecessor could not be retained');
   }
   const record={version:1,watch:ident(parse(this.raw.getItem(key))?.state),
     win:winId(this.root()?.charts?.[parts[1]],parts[3]),text};
   this.raw.setItem(side,JSON.stringify(record))
 }
 removeItem(key,settled){
   const parts=path.exec(key),fork=this.found(key,parts),run=ident(settled);
   const chart=parts&&this.root()?.charts?.[parts[1]],paid=parts&&chart?.keelWins?.[parts[3]];
   // A quota failure can leave only the compatible predecessor, with
   // the same run ID. A kept Keel victory must never retire that slot.
   let physical=null;
   if(run&&ident(fork?.slot.state)===run)physical=oldKeelKey(key);
   else if(run&&(!parts||!holdsKeel(settled)&&!(linked(chart,parts[3],paid,parts[1])&&ident(paid.win)===run))&&
     ident(parse(this.raw.getItem(key))?.state)===run)physical=key;
   if(physical)this.raw.removeItem(physical);
   this.removed={key,ok:!physical||this.raw.getItem(physical)===null}
 }
 confirm(key,text){
   if(text===null&&this.removed?.key===key)return this.removed.ok;
   return this.getItem(key)===text
 }
 commit(text){
   const next=parse(text),old=this.root();
   if(!next)return false;
   for(const mode of known){
     const chart=next.charts?.[mode],before=old?.charts?.[mode];
     if(!chart?.wins)continue;
     let fork;
     for(const [id,w]of Object.entries(chart.wins)){
       const previous=before?.keelWins?.[id];
       if(!holdsKeel(w)&&!(linked(before,id,previous,mode)&&ident(previous.win)===ident(w))&&
         ident(this.found('kelpchime.v3.'+mode+'.watch.'+id)?.slot.state)!==ident(w))continue;
       if(!ident(w))continue;
       const watch=linked(before,id,previous,mode)&&ident(previous.win)===ident(w)?previous.watch:
         ident(parse(this.raw.getItem('kelpchime.v3.'+mode+'.watch.'+id))?.state);
       (fork??={...before?.keelWins})[id]={before:winId(before,id),watch,win:w};
       if(before?.wins?.[id])chart.wins[id]=before.wins[id];
       else delete chart.wins[id]
     }
     if(!fork)continue;
     chart.keelWins=fork;
     const paid=chart.receipt;
     if(paid&&ident(fork[paid.id]?.win)===ident(paid)){
       chart.keelReceipt={before:ident(before?.receipt),receipt:paid};
       if(before&&Object.hasOwn(before,'receipt'))chart.receipt=before.receipt;
       else delete chart.receipt
     }
     if(!Object.keys(chart.wins).length&&!Object.hasOwn(before??{},'wins'))delete chart.wins
   }
   const bytes=JSON.stringify(next);
   this.raw.setItem(this.key,bytes);
   return this.raw.getItem(this.key)===bytes
 }
}
