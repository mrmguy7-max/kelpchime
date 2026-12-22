import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {checkpoint,sail} from './scenario.mjs';

export const mode='classic',revision=normalScore(mode),layout=levels[0].layout;
export const key=runKey(0,mode,false,revision,layout),freeKey=runKey(0,mode,true,revision,layout);
export const prefs={muted:true,music:false,reduced:true,contrast:true,still:true,speed:3,pauseEdit:false,
  autoNext:true,autoDelay:0,musicVolume:22,sfxVolume:36};
function paidOpening(){
  return [['build',1,'dart'],['build',3,'dart'],['upgrade',1,0],['upgrade',3,0],
    ['upgrade',1,1],['upgrade',3,1],['upgrade',1,1],['upgrade',3,1]]
}
export function finalApproach(wave=12){
  const {game}=checkpoint(0,wave,mode,paidOpening(),true,layout,revision);
  assert.equal(game.s.life,6);
  assert.deepEqual(game.s.towers.map(t=>t?.grade),[undefined,5,undefined,5,undefined,undefined]);
  if(wave===12){assert.equal(game.s.money,452);assert.equal(game.s.kills,291)}
  return game
}
export class Disk {
  constructor(seed={}){this.data=new Map(Object.entries(seed));this.reject=()=>false}
  get length(){return this.data.size}
  key(i){return [...this.data.keys()][i]??null}
  getItem(k){return this.data.get(k)??null}
  setItem(k,value){if(this.reject(k,String(value)))throw new DOMException('Test storage limit','QuotaExceededError');this.data.set(k,String(value))}
  removeItem(k){this.data.delete(k)}
  snapshot(){return Object.fromEntries(this.data)}
}
export const open=store=>new LogBook(store,false,true);
const regionStars=n=>({stars:[n,...Array(23).fill(3)],last:0,passage:{version:1,through:null}});
export function seedWatch(variant='ranked',options={}){
  const eligible=variant==='quota'||variant==='paid'||variant==='free';
  const charts=eligible?{classic:{coastScore:regionStars(2)},surge:regionStars(3),tempest:regionStars(3)}:{};
  const storage=new Disk({
    [KEY]:JSON.stringify({schema:3,selected:mode,scoreRevision:revision,charts,prefs:{...prefs,...options}}),
    'qa.other-project':'never change'
  });
  const book=open(storage),g=finalApproach(variant==='intermission'?11:12);
  assert(book.checkpoint(g));
  if(variant==='paid'||variant==='free'){
    sail(g);assert.equal(g.s.mode,'won');assert.equal(g.s.life,6);assert(book.finish(g));
    storage.setItem('kelpchime.drawer.keel','seen');
    if(variant==='free')assert(book.freeWatch(0));
  }
  return storage.snapshot()
}
