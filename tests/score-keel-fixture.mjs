import assert from 'node:assert/strict';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {levels} from '../docs/levels.js';
import {keelBuy,keelOutlets} from '../docs/keel.js';
import {KEY,LogBook} from '../docs/storage.js';
import {stockOrders as orders,stockTrial as trial} from './stock-save-fixture.mjs';

export const id=22,mode='tempest',keelPost=1;
export const earlierId=7;
export const memory=()=>{
 const m=new Map;return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
};
export function initial(){
 const disk=memory(),previous=trial(earlierId,mode).game;
 assert.equal(previous.s.mode,'won');
 previous.s.runId='earlier-tide-moorings';
 const receipt={id:earlierId,runId:previous.s.runId,...previous.s.receipt};
 disk.setItem(KEY,JSON.stringify({schema:3,selected:mode,charts:{
  [mode]:{last:earlierId,stars:levels.map(l=>l.ordinal<levels[id].ordinal?3:0),
    wins:{[earlierId]:previous.s},receipt,passage:{version:1,through:null},probes:{}}
 },prefs:{muted:true,speed:2,autoNext:false,pauseEdit:false}}));
 const book=new LogBook(disk);
 const original=book.freeWatch(earlierId,()=>{});
 assert(original?.start());for(let i=0;i<95;i++)original.step();
 assert(book.checkpoint(original));
 assert(book.select(mode,true,2));
 const g=earned();
 book.last=id;
 assert(book.checkpoint(g));assert(book.save());
 return {disk,book,original,g,receipt};
}
export function earned() {
 const g=new Game(id,undefined,mode,{revision:2}),q=orders(id,mode);
 assert.equal(g.level.waves.length,32);
 for(let i=0;i<31;i++){
  while(q.length){const [f,p,k]=q[0];if(!g[f](p,k))break;q.shift()}
  assert(g.start());
  while(g.s.mode==='sail')g.step();
  assert.equal(g.s.mode,'plan');assert.equal(g.s.wave,i+1);
 }
 assert.equal(g.s.life,6);
 assert(keelBuy(g,keelPost));assert.equal(keelOutlets(g,keelPost,{grade:4}).length,2);
 return g
}
