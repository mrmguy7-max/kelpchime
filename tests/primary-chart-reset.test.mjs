
import assert from 'node:assert/strict';
import test from 'node:test';
import {KEY,PREVIOUS,LEGACY,LogBook,progressResetKey,runKey} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {Game} from '../docs/game.js';
import {newLayout,trackFor} from '../docs/map-layout.js';
import {COAST_SCORE,normalScore} from '../docs/scores.js';
import {campaigns,trial} from './plans.mjs';
import {currentPlans} from './score3-custody-fixture.mjs';

const id=3,current=newLayout(id);
const prefs={muted:true,music:false,reduced:true,contrast:true,still:true,speed:2,pauseEdit:false,
 autoNext:true,autoDelay:0,musicVolume:21,sfxVolume:33};
const opening=()=>({last:id,stars:levels.map(l=>l.ordinal<levels[id].ordinal?3:0),passage:{version:1,through:null}});
class Memory{
 constructor(initial={}){this.data=new Map(Object.entries(initial));this.failDelete=null}
 get length(){return this.data.size}
 key(i){return [...this.data.keys()][i]??null}
 getItem(k){return this.data.get(k)??null}
 setItem(k,value){this.data.set(k,String(value))}
 removeItem(k){if(k!==this.failDelete)this.data.delete(k)}
}
const keep=(mode='classic',chart=opening())=>JSON.stringify({schema:3,selected:mode,scoreRevision:1,charts:{[mode]:chart},prefs});
const bytes=(m,k)=>JSON.parse(m.getItem(k));
function historical(mode='classic'){
 const g=new Game(id,undefined,mode,{revision:1,layout:null});
 g.s.runId='archived-'+mode;
 assert(g.start());for(let i=0;i<210;i++)g.step();
 assert.equal(g.s.mode,'sail');assert(g.s.enemies.length);
 return JSON.stringify({schema:3,state:g.s,savedAt:200});
}

for(const mode of ['classic','surge','tempest'])test('current-only chart does not promote an archived '+mode+' watch or lose earned stars',()=>{
 const old=runKey(id,mode,false,1,null),raw=historical(mode);
 const m=new Memory({[KEY]:keep(mode),[old]:raw});
 const book=new LogBook(m,false,true);
 assert.equal(book.revision,normalScore(mode));
 assert.equal(book.total,15);
 assert.equal(book.runs.has(id),false);
 assert.equal(book.activeLayout(id),current);
 assert.equal(book.canPlay(id),true);
 if(mode!=='classic')assert.equal(book.select(mode,false,1),false);
 const start=new Game(id,undefined,mode,{revision:normalScore(mode),layout:current});
 assert.equal(start.s.wave,0);assert(book.checkpoint(start));
 assert.equal(book.runs.get(id).runId,start.s.runId);
 assert.equal(book.runs.get(id).layout,current);
 assert.equal(m.getItem(old),raw);
});

test('paid archived Freeplay remains exact but only the current win unlocks current Freeplay',()=>{
 const mode='classic',m=new Memory({[KEY]:keep()}),legacy=new LogBook(m);
 const a=trial(id,mode,campaigns.classic[id],{layout:null,revision:1}).game;
 assert.equal(a.s.mode,'won');a.s.runId='paid-earlier';
 assert(legacy.finish(a));
 const oldReceipt=bytes(m,KEY).charts.classic.receipt;
 const earlierEncore=legacy.freeWatch(id,undefined,false,null);
 assert(earlierEncore?.start());for(let i=0;i<87;i++)earlierEncore.step();
 assert(legacy.checkpoint(earlierEncore));
 const oldFree=runKey(id,mode,true,1,null),oldFreeBytes=m.getItem(oldFree);
 const book=new LogBook(m,false,true);
 assert.equal(book.stars[id],3);
 assert.equal(book.wins.has(id),false);assert.equal(book.freeRuns.has(id),false);
 assert.equal(book.freeWatch(id),null);
 const currentWin=trial(id,mode,currentPlans[id+'/'+mode],{layout:current,revision:COAST_SCORE}).game;
 assert.equal(currentWin.s.mode,'won');currentWin.s.runId='paid-current';
 assert(book.finish(currentWin));
 const fresh=book.freeWatch(id);
 assert.equal(fresh.s.layout,current);assert.notEqual(fresh.s.seed,earlierEncore.s.seed);
 const newKey=runKey(id,mode,true,COAST_SCORE,current);
 assert.equal(bytes(m,newKey).campaignRunId,'paid-current');
 assert.equal(book.freeWatch(id).s.runId,fresh.s.runId);
 assert.equal(bytes(m,KEY).charts.classic.coastScore[trackFor(id,current)+'Receipt'].runId,'paid-current');
 assert.deepEqual(bytes(m,KEY).charts.classic.receipt,oldReceipt);
 assert.equal(m.getItem(oldFree),oldFreeBytes);
});

function fixture(){
 const keys=['kelpchime.watch.3','kelpchime.v2.tempest.watch.3','kelpchime.v3.classic.free.3.cove2',
  'kelpchime.v3.surge.watch.2.score2.map1','kelpchime.v3.tempest.watch.23.score2.coast1',
  'kelpchime.v3.classic.watch.3.keel1.saved.stale%20id','kelpchime.v3.side.practice','kelpchime.v3.side.rescue','kelpchime.v3.side.bonus','kelpchime.drawer.keel','kelpchime.v3.appearance.bell'];
 const progress=Object.fromEntries(keys.map(k=>[k,'test-only existing progress']));
 const outside={'roshan.keeper':'keep unrelated progress','kelpchime.install.preference':'keep install preference',
  'kelpchime.v3.classic.settings.3':'not a watch','kelpchime.v3.side.settings':'not progress'};
 const m=new Memory({[KEY]:keep(),[LEGACY]:'{"stars":[3]}',[PREVIOUS]:'{"schema":2,"charts":{"classic":{"stars":[3]}}}',
   ...progress,...outside,[runKey(id,'classic',false,1,null)]:historical()});
 return {m,keys:[...keys,runKey(id,'classic',false,1,null)],outside};
}

test('confirmed reset removes all owned archives, keeps preferences and rejects a stale writer',()=>{
 const {m,keys,outside}=fixture(),currentBook=new LogBook(m,false,true),stale=new LogBook(m);
 assert.equal(stale.stars[0],3);
 assert(currentBook.resetProgress());
 for(const k of keys)assert.equal(m.getItem(k),null,k);
 for(const [k,v] of Object.entries(outside))assert.equal(m.getItem(k),v,k);
 assert.deepEqual(bytes(m,KEY),{schema:3,selected:'classic',charts:{},prefs});
 assert.deepEqual(bytes(m,PREVIOUS),{schema:2,selected:'classic',charts:{},prefs});
 assert.deepEqual(bytes(m,LEGACY).prefs,prefs);assert(!Object.hasOwn(bytes(m,LEGACY),'stars'));
 assert.equal(bytes(m,progressResetKey).pending,false);
 stale.prefs.muted=false;assert.equal(stale.save(),false);
 assert.equal(stale.checkpoint(new Game(0)),false);
 const reopened=new LogBook(m,false,true);
 assert.equal(reopened.total,0);assert.equal(reopened.current,0);assert.deepEqual(reopened.prefs,prefs);
 for(const mode of ['surge','tempest']){
  assert(reopened.select(mode,true,normalScore(mode)));
  assert.equal(reopened.total,0);assert.equal(reopened.current,0);assert.equal(reopened.wins.size,0);
 }
});

test('a silent failed deletion is not success; a new app can complete the confirmed reset',()=>{
 const {m,keys}=fixture(),b=new LogBook(m,false,true);m.failDelete=keys[2];
 assert.equal(b.resetProgress(),false);assert.equal(bytes(m,progressResetKey).pending,true);
 assert.equal(b.save(),false);assert(m.getItem(keys[2]));
 m.failDelete=null;
 const reopened=new LogBook(m,false,true);
 assert(reopened.progressCurrent());
 assert.equal(bytes(m,progressResetKey).pending,false);
 assert.equal(reopened.total,0);
 for(const k of keys)assert.equal(m.getItem(k),null,k);
});
