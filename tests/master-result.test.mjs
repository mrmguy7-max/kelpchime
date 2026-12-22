import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {beasts} from '../docs/catalog.js';
import {rank} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {masterMap,masterWatch} from '../docs/master-watch.js';
import {exercise,practiceBook,sideReport} from '../docs/practice.js';
import {KEY} from '../docs/storage.js';
import {modes} from '../docs/trophy-projection.private.js';
import {orders} from './plans.mjs';

const plans=Object.assign({},...['score3-shore-surface-plans.json','score3-reef-paid-plans.json']
 .map(name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))));
const state=()=>{
 const campaign={schema:3,selected:'classic',prefs:{muted:true},charts:Object.fromEntries(modes.map(m=>[m,{stars:Array(24).fill(3),last:0}]))};
 const bytes=new Map([[KEY,JSON.stringify(campaign)],['keeper-tested-sentinel','retain this byte sequence    ']]);
 return {bytes,getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,String(v)),removeItem:k=>bytes.delete(k)};
};
function fresh(id,mode,waves,storage,effects=[]){
 const events=[];
 const game=masterWatch({version:1,id,mode,waves,effects},e=>{
  if(['rest','won','lost'].includes(e.kind))events.push(e.kind)
 },storage);
 assert(game);assert.equal(game.level,masterMap(id,mode));
 return {game,events};
}
function plan(id,mode){
 const recipe=plans[id+'/'+mode];assert(recipe,id+'/'+mode+' needs an existing paid formation');
 return {list:orders(id,mode,recipe.slice(0,2),levels[id].layout),bell:recipe[2]===true};
}
function play(g,q,useBell=false){
 for(;q.length;q.shift()){
  const [action,i,arg]=q[0],t=g.s.towers[i];
  if(action==='build'&&t||action==='upgrade'&&t&&rank(t)===4)continue;
  if(!g[action](i,arg))break;
 }
 const money=g.s.money,n=g.s.wave+1;
 assert(g.start(),g.level.name+' failed to start wave '+n);
 while(g.s.mode==='sail'){
  if(useBell&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?120:57)))g.ring();
  g.step();assert(g.s.tick<11000,'Wave stalled');
 }
 if(g.s.mode!=='lost'){
  const receipt=g.s.receipt;
  assert.equal(receipt.wave,n);assert.equal(receipt.award,g.clearPay(n-1));
  assert.equal(receipt.balance,g.s.money);assert.equal(g.s.money,money+receipt.bounty+receipt.award+receipt.interest);
 }
 return g.s;
}
function show(g,wave,kind){
 const sheet=sideReport(g);
 assert.match(sheet,new RegExp('Master[\u2019\']s Watch[^<]*Wave '+wave+'\\b'),sheet);
 assert.match(sheet,/data-do="home"[^>]*>[\s\S]*Return to campaign/);
 if(kind==='plan'){
  assert.match(sheet,new RegExp('Wave '+wave+' defended'));
  assert.match(sheet,new RegExp('data-do="dismiss">Plan wave '+(wave+1)+'\\b'));
  assert.doesNotMatch(sheet,/Replay this challenge/);
  return;
 }
 assert.doesNotMatch(sheet,/data-do="dismiss"|Plan wave \d+|Keep your towers/);
 assert.match(sheet,/data-do="reset">Replay this challenge/);
 assert.match(sheet,/No campaign rewards or changes to campaign saves/);
 if(kind==='lost'){
  assert.match(sheet,/Bell tower breached/);assert.match(sheet,/No clear pay/);
  assert.doesNotMatch(sheet,/Bounties \+/);return;
 }
 assert.match(sheet,/Master[’']s Watch cleared/);
 const {bounty,award,interest,balance}=g.s.receipt;
 if(g.level.interest){
  assert.match(sheet,new RegExp('data-pay="bounty">\\+'+bounty+'<'));
  assert.match(sheet,new RegExp('data-pay="award">\\+'+award+'<'));
  if(interest)assert.match(sheet,new RegExp('data-pay="interest">\\+'+interest+'<'));
  else assert.doesNotMatch(sheet,/data-pay="interest"/);
  assert.match(sheet,new RegExp('data-pay="balance">[^\\n]*'+balance+'</b>'));
  assert.match(sheet,new RegExp('Wave '+wave+'[^<]*\\+'+(bounty+award+interest)+' shells'))
 }else assert.match(sheet,new RegExp('Bounties \\+'+bounty+'[^<]*Clear pay \\+'+award+'\\b'));
}
function replayFactory(g,storage,before){
 const cfg=g.side.config;
 // This is the same fresh factory used by the existing Replay handler. A
 // separate hosted browser test exercises the actual player-facing action.
 const replay=masterWatch(cfg,undefined,storage);
 assert.deepEqual(replay.side.config,cfg);assert.equal(replay.s.wave,0);assert.equal(replay.s.mode,'plan');
 assert.equal(replay.s.money,g.level.bank);assert.equal(replay.s.receipt,null);
 assert(replay.s.towers.every(t=>!t));
 const book=practiceBook({},false,g);
 for(const action of ['checkpoint','save','finish'])assert.equal(book[action](g),false);
 assert.deepEqual([...storage.bytes],before);
}

test('released Kitewater full course uses its settled final receipt, never a dead Plan action',()=>{
 const storage=state(),before=[...storage.bytes],n=masterMap(0,'classic').waves.length;
 const {game,events}=fresh(0,'classic',n,storage),{list,bell}=plan(0,'classic');
 for(let w=1;w<=n;w++)play(game,list,bell);
 assert.equal(events.at(-1),'won');assert.equal(game.s.mode,'won');assert.equal(game.s.wave,n-1);
 assert.equal(game.s.receipt.wave,n);show(game,n,'cleared');replayFactory(game,storage,before);
});

test('all 72 current map/tier pairings render and stop correctly at one, one-short and full length',()=>{
 let combinations=0,terminals=0,whole=0;
 for(const {id} of levels.filter(l=>!l.fixture))for(const mode of modes){
  const storage=state(),before=[...storage.bytes],n=masterMap(id,mode).waves.length;
  const {list,bell}=plan(id,mode);
  const full=fresh(id,mode,n,storage);let preShort,preQueue;
  for(let w=1;w<=n;w++){
   if(w===n-1){preShort=structuredClone(full.game.s);preQueue=list.slice()}
   play(full.game,list,bell);whole++;
   assert.equal(full.events.at(-1),w===n?'won':'rest',id+'/'+mode+'/'+w);
   show(full.game,w,w===n?'cleared':'plan');
  }
  assert(!full.game.start());replayFactory(full.game,storage,before);terminals++;
  const short=fresh(id,mode,n-1,storage);short.game.s=preShort;
  play(short.game,preQueue,bell);assert.equal(short.events.at(-1),'rest');assert.equal(short.game.s.mode,'plan');
  show(short.game,n-1,'cleared');assert(!short.game.start());replayFactory(short.game,storage,before);terminals++;
  const one=fresh(id,mode,1,storage);const open=plan(id,mode);
  play(one.game,open.list,open.bell);assert.equal(one.events.at(-1),'rest');
  show(one.game,1,'cleared');assert(!one.game.start());replayFactory(one.game,storage,before);terminals++;
  combinations++;
 }
 assert.equal(combinations,72);assert.equal(terminals,216);assert.equal(whole,2232);
});

test('modified replay keeps exact setup; a true breach renders the current wave with no clear pay',()=>{
 for(const mode of modes){
  const storage=state(),before=[...storage.bytes];
  const modified=fresh(0,mode,1,storage,[[1,'fast'],[3,'slow']]);const q=plan(0,mode);
  play(modified.game,q.list,q.bell);assert.equal(modified.events.at(-1),'rest');
  show(modified.game,1,'cleared');replayFactory(modified.game,storage,before);
  const loss=fresh(0,mode,masterMap(0,mode).waves.length,storage,[[1,'fast'],[3,'slow']]);
  play(loss.game,[],false);assert.equal(loss.events.at(-1),'lost');assert.equal(loss.game.s.receipt,null);
  show(loss.game,1,'lost');replayFactory(loss.game,storage,before);
 }
});

test('the same renderer preserves actual Rescue intermission and normal side-mode exits',()=>{
 const storage=state(),before=[...storage.bytes];
 const rescue=exercise('rescue',undefined,storage);assert(rescue);
 assert(rescue.build(8,'arc'));assert(rescue.upgrade(8,0));
 play(rescue,[]);assert.equal(rescue.s.receipt.wave,5);
 const middle=sideReport(rescue);
 assert.match(middle,/Wave 5 defended/);assert.match(middle,/data-do="dismiss">Plan wave 6/);
 play(rescue,[]);assert.equal(rescue.s.receipt.wave,6);
 const end=sideReport(rescue);
 assert.match(end,/Both towers saved/);assert.match(end,/data-do="reset">Try the rescue again/);
 assert.doesNotMatch(end,/Plan wave/);

 const practice=exercise('opening',undefined,storage);assert(practice);
 assert(practice.build(3,'hook'));assert(practice.upgrade(3,0));
 assert(practice.build(1,'arc'));assert(practice.upgrade(1,0));
 play(practice,[]);assert.equal(practice.s.receipt.wave,1);
 const drill=sideReport(practice);
 assert.match(drill,/Practice wave cleared/);assert.match(drill,/data-do="reset">Try the same wave/);
 assert.match(drill,/Practice menu/);assert.doesNotMatch(drill,/Plan wave/);

 const trial=exercise('reward:surge:shore',undefined,storage);assert(trial);
 play(trial,plan(trial.s.id,'surge').list);assert.equal(trial.s.receipt.wave,2);
 const report=sideReport(trial);
 assert.match(report,/Unranked watch cleared/);assert.match(report,/data-do="reset">Try the same wave/);
 assert.match(report,/Completion badges save separately/);assert.doesNotMatch(report,/Plan wave/);
 assert.deepEqual([...storage.bytes],before);
});
