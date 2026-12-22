import assert from 'node:assert/strict';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {Game as CurrentGame} from '../docs/game.js';
import {registeredPlans} from './registered-plans.mjs';
import {orders as currentOrders} from './plans.mjs';
import {levels} from '../docs/levels.js';
import {keelBuy,keelOutlets} from '../docs/keel.js';
import {KEY,LogBook} from '../docs/storage.js';
import {stockOrders as orders,stockTrial as trial} from './stock-save-fixture.mjs';

export const id=22,mode='tempest',keelPost=1;
export const earlierId=7;
export const memory=()=>{
 const m=new Map;return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
};
export function initial(current=false){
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
 const g=earned(current),post=validKeelPost(g);
 book.last=id;
 assert(book.checkpoint(g));assert(book.save());
 return {disk,book,original,g,receipt,post};
}
function validKeelPost(g){
 const p=[keelPost,...g.level.pads.keys()].find(i=>g.s.towers[i]&&keelBuy(g,i)&&keelOutlets(g,i,{grade:4}).length===2);
 assert(p!==undefined,'Earned endgame bank must support a real two-outlet refit');return p
}
export function earned(current=false) {
 const g=current?new CurrentGame(id,undefined,mode,{revision:2}):new Game(id,undefined,mode,{revision:2});
 const q=current?currentOrders(id,mode,registeredPlans(id,mode,2)[0]):orders(id,mode);
 assert.equal(g.level.waves.length,32);
 for(let i=0;i<31;i++){
  while(q.length){const [f,p,k]=q[0];if(!g[f](p,k))break;q.shift()}
  assert(g.start());
  while(g.s.mode==='sail')g.step();
  assert.equal(g.s.mode,'plan');assert.equal(g.s.wave,i+1);
 }
 assert.equal(g.s.life,6);
 const p=validKeelPost(g);if(!current)assert.equal(p,keelPost);
 return g
}
