import {progressEpoch} from './storage.js';
import {playerStorage,trophyProjection} from './trophy-projection.private.js';
import {masterConfig,reviewMaster} from './master-watch.js';

export const slotLimit=5;
export const slotKey=i=>'kelpchime.v3.side.masters.v1.'+i;
const slots=Array.from({length:slotLimit},(_,i)=>i+1);
const shape=c=>c&&typeof c==='object'&&typeof c.layout==='string'&&typeof c.sites==='string'&&
 Number.isInteger(c.score)&&Array.isArray(c.effects);
export function slotName(value){
 if(typeof value!=='string'||value.length>64||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value))return null;
 const name=value.trim().normalize('NFC');
 return name&&[...name].length<=28?name:null
}
export function masterSlots(store=playerStorage()){
 if(!trophyProjection(store).mastery.earned)return {ok:false,why:'locked',rows:[]};
 try{
  const epoch=progressEpoch(store);
  if(epoch===undefined)return {ok:false,why:'changed',rows:[]};
  const rows=slots.map(i=>{
   const raw=store.getItem(slotKey(i));
   if(raw==null)return {i,raw,state:'empty'};
   try{
    if(raw.length>4096)throw Error();
    const saved=JSON.parse(raw),name=slotName(saved?.name),config=saved?.config;
    if(saved?.version===1&&Object.hasOwn(saved,'epoch')&&saved.epoch!==epoch)
     return {i,raw,state:'empty'}; // Left by an older app's Reset, never resurrect.
    if(saved?.version!==1||!shape(config)||!name)throw Error();
    const live=masterConfig(config);
    if(live)return {i,raw,state:'ready',name,config:live};
    const review=reviewMaster(config);
    if(review?.config)return {i,raw,state:'review',name,...review};
    return {i,raw,state:'invalid',name}
   }catch{return {i,raw,state:'invalid'}}
  });
  return {ok:true,epoch,rows}
 }catch{return {ok:false,why:'storage',rows:[]}}
}
// All five physical slots are independent. Caller serializes mutations in
// a browser lock or verifies it is the only game client. Every explicit
// action also checks the opened revision and exact slot bytes again.
export function commitMasterSlot(store,command){
 const list=masterSlots(store);
 if(!list.ok)return list.why;
 const {i,operation,epoch,raw}=command;
 if(list.epoch!==epoch)return 'changed';
 const row=list.rows[i-1];
 if(!Number.isInteger(i)||!row||i!==row.i)return list.rows.every(s=>s.state!=='empty')?'full':'invalid';
 if(raw!==row.raw)return 'changed';
 if(operation==='save'&&row.state!=='empty'||operation!=='save'&&row.state==='empty')return 'changed';
 try{
  if(operation==='delete'){
   store.removeItem(slotKey(i));
   return store.getItem(slotKey(i))==null?'ok':'storage'
  }
  if(operation!=='save'&&operation!=='replace')return 'invalid';
  const name=slotName(command.name),config=masterConfig(command.config);
  if(!name||!config)return 'invalid';
  if(list.rows.some(s=>s.i!==i&&s.name?.toLowerCase()===name.toLowerCase()))return 'duplicate';
  const text=JSON.stringify({version:1,epoch,name,config});
  store.setItem(slotKey(i),text);
  return store.getItem(slotKey(i))===text?'ok':'storage'
 }catch{return 'storage'}
}
