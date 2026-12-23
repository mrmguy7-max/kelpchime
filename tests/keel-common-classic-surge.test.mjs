import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {paidKeelAttempts} from './keel-paid-aim-fixture.mjs';
import {currentRecipe,spend,sail} from './scenario.mjs';
import {orders} from './plans.mjs';

// Use earned shell balances and the ordinary registered campaign plans, not
// synthetic enemies or injected cash. Both max branches and every genuinely
// available aim are tested; the actual starting hearts are retained.
function paidApex(mode){
 const counts={auto:{n:0,win:0,perfect:0},manual:{n:0,win:0,perfect:0}},maps=[];
 for(let id=0;id<24;id++){
  const g=new Game(id,undefined,mode,{revision:3}),r=currentRecipe(id,mode),q=orders(id,mode,r.slice(0,2),g.level.layout);
  while(g.s.wave<g.level.waves.length-1){spend(g,q);sail(g,r[2]);assert.equal(g.s.mode,'plan',mode+id)}
  for(const[i,t]of g.s.towers.entries())if(t)assert(g.sell(i));assert(g.s.money>=825);
  const row={id,life:g.s.life,maxLife:g.maxLife,auto:{n:0,win:0,perfect:0},manual:{n:0,win:0,perfect:0}};
  for(const i of g.s.towers.keys())for(const b of [0,1]){
   const a=Game.restore(g.s);a.paused=false;if(!a.build(i,'keel'))continue;for(const n of [0,b,b])assert(a.upgrade(i,n));
   for(const {trial:z,manual} of paidKeelAttempts(a,i)){
    sail(z);
    const key=manual?'manual':'auto';for(const record of [counts[key],row[key]]){record.n++;if(z.s.mode==='won'){record.win++;if(z.s.life===z.maxLife)record.perfect++}}
   }
  }
  maps.push(row);
 }
 const summary={counts,mapsAuto:maps.filter(x=>x.auto.win).length,mapsManual:maps.filter(x=>x.manual.win).length,mapsAny:maps.filter(x=>x.auto.win||x.manual.win).length};
 console.log('current paid Keel '+mode,JSON.stringify({summary,maps}));return {...summary,glassBell:maps.find(x=>x.id===13)};
}
test('common max Keel clears every paid Classic final and every manual/Auto regional setup has an honest current baseline',()=>{
 const {glassBell,...result}=paidApex('classic');
 assert.deepEqual(result,{counts:{auto:{n:408,win:230,perfect:184},manual:{n:1574,win:714,perfect:544}},mapsAuto:24,mapsManual:24,mapsAny:24});
 assert.equal(glassBell.maxLife,1);assert.equal(glassBell.auto.win,2);assert.equal(glassBell.manual.win,12);
 assert.equal(glassBell.auto.perfect,glassBell.auto.win);assert.equal(glassBell.manual.perfect,glassBell.manual.win);
});
test('common max Keel Surge paid solo remains genuinely hit-or-miss across all maps and both aim policies',()=>{
 const {glassBell,...result}=paidApex('surge');assert.deepEqual(result,{counts:{auto:{n:408,win:168,perfect:124},manual:{n:1574,win:512,perfect:366}},mapsAuto:18,mapsManual:19,mapsAny:19});
 assert.equal(glassBell.maxLife,1);assert.equal(glassBell.auto.win+glassBell.manual.win,0);
 for(const {n,win,perfect}of Object.values(result.counts)){assert(win/n>0.25&&win/n<0.6);assert(perfect/n>0.15&&perfect/n<0.5)}
});
