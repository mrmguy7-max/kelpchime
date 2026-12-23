// A legal checkpoint reached through public game commands. Focused browser
// tests seed this *before* opening the UI. The clean campaign test never does.
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {orders} from './plans.mjs';
import {normalScore,COAST_SCORE} from '../docs/scores.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {KEY,runKey} from '../docs/storage.js';
import {trackFor} from '../docs/map-layout.js';
export const clone=o=>JSON.parse(JSON.stringify(o));
export function spend(g,queue) {
 const acted=[];
 while(queue.length){
  const [f,i,k]=queue[0];
  if(!g[f](i,k))break;
  acted.push(queue.shift())
 }
 return acted
}
export function sail(g,ring=false){
 assert(g.start());
 while(g.s.mode==='sail'){
  if(ring&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(e.kind==='w'?150:62)))g.ring();
  g.step();if(g.s.tick>7200)throw Error('Watch stalled')
 }
 return g.s
}
export function checkpoint(id,wave,mode='classic',sequence=null,buy=true,layout,revision){
 const q=sequence||orders(id,mode,undefined,layout);
 const game=new Game(id,undefined,mode,{layout,revision});game.s.runId='qa-'+id+'-'+mode;
 for(let i=1;i<wave;i++){
   spend(game,q);sail(game);
   assert.equal(game.s.mode,'plan','lost before snapshot at '+id+' wave '+i)
 }
 if(buy)spend(game,q);
 assert.equal(game.s.wave+1,wave);assert.ok(Game.restore(game.s));
 return {game,state:clone(game.s),queue:q}
}
const score3Plans=JSON.parse(readFileSync(new URL('./score3-shore-surface-plans.json',import.meta.url),'utf8'));
const deepScore3=JSON.parse(readFileSync(new URL('./score3-reef-paid-plans.json',import.meta.url),'utf8'));
export const currentRecipe=(id,mode='classic')=>score3Plans[id+'/'+mode]??deepScore3[id+'/'+mode];
export function currentCheckpoint(id,wave,mode='classic',sequence=null,buy=true){
 const revision=normalScore(mode),layout=levels[id].layout;
 const recipe=currentRecipe(id,mode);
 // A scenario with intentional interim refits must pass a reviewed
 // command queue explicitly rather than inherit an old plan.
 assert.ok(sequence||recipe,'Supply the paid current-score queue for '+id+'/'+mode);
 return checkpoint(id,wave,mode,sequence||orders(id,mode,recipe.slice(0,2),layout),buy,layout,revision)
}
export async function loadWatch(t,state,prefs={},wins={}){
 const {id,difficulty:mode,free,layout,scoreRevision:revision=1}=state;
 const stars=levels.map((l,i)=>l.ordinal<levels[id].ordinal||wins[i]?3:0);
 const chart={stars,last:id,wins:{},passage:{version:1,through:null}};
 for(const [i,credit] of Object.entries(wins)){
   const track=trackFor(Number(i),credit.layout),key=track?track+'Wins':'wins';
   (chart[key]??={})[i]=credit;
 }
 const keeper={schema:3,selected:mode,scoreRevision:revision,charts:{[mode]:revision===COAST_SCORE?{coastScore:chart}:revision===2?{extended:chart}:chart},prefs:{muted:true,...prefs}};
 const protectedRate=state.pressureV2===1||state.towers.some(x=>x?.keelCadenceV1===1);
 const watch={schema:protectedRate?7:state.towers.some(x=>x?.type==='keel')?5:layout?4:3,state};
 await t.p.evaluate(({keeper,KEY,key,watch})=>{
   localStorage.setItem(KEY,JSON.stringify(keeper));
   localStorage.setItem(key,JSON.stringify(watch))
 },{keeper,KEY,key:runKey(id,mode,free,revision,layout),watch});
 await t.p.reload();await t.ready();await t.offlineReady()
}
export async function openWatch(t,state,prefs={},wins={}){
 await loadWatch(t,state,prefs,wins);
 if(state.free){
  await t.act('chart');await t.act('island','[data-id="'+state.id+'"]');await t.act('free')
 }else await t.act('go');
 await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await t.p.locator('#hud h2').innerText(),levels[state.id].name);
 assert.deepEqual(await t.state(state.id,state.difficulty,state.free,state.scoreRevision??1),state);
}

// JS engines may differ by an ulp in Math.hypot. Only ephemeral flight
// coordinates and patrol coordinates get tolerance, never distances, tick,
// damage, inventory, upgrades, HP, identity, payout or count.
export function sameState(actual,expected,path='watch'){
 if(actual===expected)return;
 const point=/\.(?:flights\.\d+\.(?:start|end)|towers\.\d+\.patrol\.(?:pos|base))\.(?:x|y)$/.test(path);
 if(point&&Number.isFinite(actual)&&Number.isFinite(expected)){
   assert.ok(Math.abs(actual-expected)<1e-10,path+' projection differs ('+actual+', '+expected+')');
   return
 }
 if(actual&&expected&&typeof actual==='object'&&typeof expected==='object'){
   assert.equal(Array.isArray(actual),Array.isArray(expected),path);
   assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path);
   for(const k of Object.keys(actual))sameState(actual[k],expected[k],path+'.'+k);
   return
 }
 assert.equal(actual,expected,path)
}
