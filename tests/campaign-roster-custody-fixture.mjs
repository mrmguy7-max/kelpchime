import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {currentCheckpoint,sail} from './scenario.mjs';
import {Disk} from './save-controls-fixture.mjs';

export const id=10,mode='classic',revision=normalScore(mode),layout=levels[id].layout,rankedKey=runKey(id,mode,false,revision,layout),
 freeKey=runKey(id,mode,true,revision,layout);
export const config={autoNext:false,pauseEdit:false,muted:true,music:false,reduced:true};
export const start=()=>new Game(id,undefined,mode,{revision,layout});
export const bookFor=(d,Ctor=LogBook)=>new Ctor(d,false,true);
export const watch=(b,free=false)=>b.state(id,free?'freeRuns':'runs',layout);
export function disk(){
 return new Disk({[KEY]:JSON.stringify({schema:3,selected:mode,scoreRevision:revision,prefs:config,charts:{classic:{coastScore:{
  stars:levels.map(l=>l.ordinal<levels[id].ordinal?3:0),last:id,passage:{version:1,through:null}
 }}}}), 'qa.roster-other-project':'unaltered'})
}
export function inWater(g,ticks=61){
 assert(g.start());for(let i=0;i<ticks;i++)g.step();assert.equal(g.s.mode,'sail');return g
}
export function regionalWin(type='dart'){
 const {game:g}=currentCheckpoint(id,24,mode),stand=g.s.towers.findIndex(t=>t?.type==='kelp');
 assert(stand>=0&&g.sell(stand)&&g.build(stand,type));
 const d=disk(),book=bookFor(d);assert(book.checkpoint(g));
 sail(g);assert.equal(g.s.mode,'won');assert.equal(g.s.life,6);assert(book.finish(g));
 return {d,book,g,stand}
}
