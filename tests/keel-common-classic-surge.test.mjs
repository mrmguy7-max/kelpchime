import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {keelChoices} from '../docs/keel.js';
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
  const row={id,life:g.s.life,auto:{n:0,win:0,perfect:0},manual:{n:0,win:0,perfect:0}};
  for(const i of g.s.towers.keys())for(const b of [0,1]){
   const a=Game.restore(g.s);a.paused=false;if(!a.build(i,'keel'))continue;for(const n of [0,b,b])assert(a.upgrade(i,n));
   for(const aim of [undefined,...keelChoices(a,i,a.s.towers[i])]){
    const z=Game.restore(a.s);z.paused=false;if(aim)z.s.towers[i].keelAim=aim;sail(z);
    const key=aim?'manual':'auto';for(const record of [counts[key],row[key]]){record.n++;if(z.s.mode==='won'){record.win++;if(z.s.life===6)record.perfect++}}
   }
  }
  maps.push(row);
 }
 const summary={counts,mapsAuto:maps.filter(x=>x.auto.win).length,mapsManual:maps.filter(x=>x.manual.win).length,mapsAny:maps.filter(x=>x.auto.win||x.manual.win).length};
 console.log('current paid Keel '+mode,JSON.stringify({summary,maps}));return summary;
}
test('common max Keel clears every paid Classic final and every manual/Auto regional setup has an honest current baseline',()=>{
 assert.deepEqual(paidApex('classic'),{counts:{auto:{n:408,win:230,perfect:182},manual:{n:1580,win:720,perfect:538}},mapsAuto:24,mapsManual:24,mapsAny:24});
});
test('common max Keel Surge paid solo remains genuinely hit-or-miss across all maps and both aim policies',()=>{
 const result=paidApex('surge');assert.deepEqual(result,{counts:{auto:{n:408,win:168,perfect:124},manual:{n:1580,win:518,perfect:372}},mapsAuto:18,mapsManual:19,mapsAny:19});
 for(const {n,win,perfect}of Object.values(result.counts)){assert(win/n>0.25&&win/n<0.6);assert(perfect/n>0.15&&perfect/n<0.5)}
});
