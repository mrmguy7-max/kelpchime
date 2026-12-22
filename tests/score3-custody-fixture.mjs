import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Game} from '../docs/game.js';
import {beasts} from '../docs/catalog.js';
import {journey} from '../docs/navigation.js';
import {KEY,runKey} from '../docs/storage.js';
import {registeredPlans} from './registered-plans.mjs';
import {orders} from './plans.mjs';

const pinned=process.env.KELP_SCORE2_PINNED_DOCS;
const load=name=>pinned?import(pathToFileURL(resolve(pinned,name+'.js'))):import('../docs/'+name+'.js');
export const [{Game:Previous},{LogBook:Earlier},{trophyProjection:priorTrophies}]=await Promise.all(['game','storage','trophy-projection.private'].map(load));
export const FERRY=4,SURGE_BOARD=0;
export const currentPlans=JSON.parse(readFileSync(new URL('./score3-shore-surface-plans.json',import.meta.url),'utf8'));
export const read=(m,k=KEY)=>JSON.parse(m.getItem(k));
export class Memory {
 data=new Map();deny=null;
 get length(){return this.data.size}
 key(i){return [...this.data.keys()][i]??null}
 getItem(k){return this.data.get(k)??null}
 setItem(k,v){if(!this.deny?.(k,v))this.data.set(k,String(v))}
 removeItem(k){this.data.delete(k)}
}
export function buy(g,q){while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}}
export function sail(g,chime){
 assert(g.start());
 while(g.s.mode==='sail'){
  if(chime&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?90:55)))g.ring();
  g.step();assert(g.s.tick<11000)
 }
}
export function paid(Engine,id,mode,revision,choices=registeredPlans(id,mode,revision)){
 for(const recipe of choices)for(const chime of [false,true]){
  const g=new Engine(id,undefined,mode,{revision});
  const queue=orders(id,mode,recipe);
  while(g.s.mode==='plan'){buy(g,queue);sail(g,chime)}
  if(g.s.mode==='won'&&g.s.life===g.maxLife)return g
 }
 throw Error('No legal full-heart receipt: '+[id,mode,revision].join('/'));
}
export function oldFixture(){
 const store=new Memory(),keeper=new Earlier(store),watch=[];
 assert(keeper.select('classic',true,1));
 // Genuine credit: all 24 real games, paid from kills/clear pay. No trophy
 // or star vector is fabricated to prime the archival progress proof.
 for(const id of journey){
  assert(keeper.canPlay(id));
  const g=paid(Previous,id,'classic',1);assert(keeper.finish(g));watch.push(g.s.runId)
 }
 assert.equal(new Set(watch).size,24);
 assert.equal(priorTrophies(store).counts.classic,24);
 assert(priorTrophies(store).unlocks.practice);
 const win=keeper.wins.get(FERRY);assert.equal(win.receipt.wave,12);
 const free=keeper.freeWatch(FERRY);assert(free.start());
 for(let i=0;i<96;i++)free.step();assert.equal(free.s.mode,'sail');assert(keeper.checkpoint(free));
 const freeKey=runKey(FERRY,'classic',true,1,free.s.layout),freeBytes=store.getItem(freeKey);
 assert.equal(read(store,freeKey).campaignRunId,win.runId);
 assert(keeper.select('surge',true,2));
 const live=new Previous(SURGE_BOARD,undefined,'surge',{revision:2});
 buy(live,orders(SURGE_BOARD,'surge',registeredPlans(SURGE_BOARD,'surge',2)[0]));
 assert(live.start());for(let i=0;i<119;i++)live.step();assert.equal(live.s.mode,'sail');assert(keeper.checkpoint(live));
 const liveKey=runKey(SURGE_BOARD,'surge',false,2,live.s.layout),liveBytes=store.getItem(liveKey);
 assert(keeper.select('classic',true,1));keeper.last=FERRY;keeper.prefs.muted=true;keeper.prefs.speed=3;assert(keeper.save());
 return {store,win,free,live,freeKey,freeBytes,liveKey,liveBytes,oldClassic:read(store).charts.classic,oldSurge:read(store).charts.surge};
}

