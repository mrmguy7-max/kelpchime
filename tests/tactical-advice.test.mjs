import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {gear,beasts} from '../docs/catalog.js';
import {forecastView,guideView} from '../docs/panels.js';
import {waveForecast,hud} from '../docs/controls.js';
const modes=['classic','surge','tempest'];
const session=(id,mode='classic',free=false,localRoster=false,pressureV1=undefined)=>new Game(id,undefined,mode,{revision:normalScore(mode),free,seed:7,localRoster,pressureV1});
const visible=html=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const tactics=html=>[
 ...html.matchAll(/<article class="entry">([\s\S]*?)<\/article>/g),
 ...html.matchAll(/<p[^>]* data-(?:wave|map|island)-tip[^>]*>([\s\S]*?)<\/p>/g),
 ...[...html.matchAll(/<details class="scout">[\s\S]*?<\/summary><p>([\s\S]*?)<\/p>/g)],
 ...[...html.matchAll(/<details class="scout">[\s\S]*?<\/summary>\s*<p>([\s\S]*?)<\/p>/g)]
].map(x=>visible(x[1]));
const rx=name=>new RegExp('\\b'+name+'s?\\b','i');
const cards=html=>[...html.matchAll(/<article class="entry">[\s\S]*?<h3>([^<]*)<\/h3>[\s\S]*?<p>([^<]*)<\/p>/g)].map(x=>x.slice(1));
const originalKeys=['b','f','s','c','r','o','unmooredB'];
const availableTypes=g=>new Set(g.open);
const adviceByName=Object.fromEntries(Object.entries(beasts).map(([k,b])=>[b.name,k]));
function audit(localRoster,pressureV1){
 let counted=0,removed=0,retained=0;const perTier={};
 for(const mode of modes){
  perTier[mode]=0;
  for(const l of levels){
   if(l.fixture)continue;
   const game=session(l.id,mode,false,localRoster,pressureV1);
   for(const [wave,w] of game.level.waves.entries()){
    game.s.wave=wave;
    const before=JSON.stringify(game.s),available=availableTypes(game);
    const html=forecastView(game),texts=tactics(html),view=cards(html);
    assert.ok(texts.length&&view.length,l.name+' forecast empty');
    assert.equal(view.length,new Set(w.queue.map(q=>q.kind)).size);
    if(wave+1<game.level.waves.length)assert.match(html,/<details class="scout">[\s\S]*?<p>\w/);
    for(const text of texts)for(const [k,tower] of Object.entries(gear))if(!available.has(k))
      assert.doesNotMatch(text,rx(tower.name),l.name+' W'+(wave+1)+' '+mode+' '+text);
    for(const [creature,note] of view){
     const k=adviceByName[creature];
     if(!originalKeys.includes(k))continue;
     const old=beasts[k].info;
     const missing=Object.entries(gear).some(([k,t])=>!available.has(k)&&rx(t.name).test(old));
     if(missing){assert.notEqual(note,old);removed++}
     else{assert.equal(note,old);retained++}
    }
    assert.equal(JSON.stringify(game.s),before);
    counted++;perTier[mode]++
   }
  }
 }
 assert.equal(counted,2232);assert(retained>removed);
 return {counted,perTier,removed,retained}
}
test('ranked and local-roster forecasts both name only tools actually available over 2,232 waves',()=>{
 const reviewedLocal=audit(true),ranked=audit(false);
 assert.equal(audit(true,false).removed,840,'retain the original restricted-roster negative-control coverage');
 assert.equal(reviewedLocal.removed,843,'three new late Pearlback forecasts need the same safe local-roster advice');
 assert(ranked.removed<reviewedLocal.removed&&ranked.retained>reviewedLocal.retained);
 console.log('ranked and reviewed local advice',JSON.stringify({ranked,reviewedLocal}))
});
test('Sunken Kiln now offers Kelp in ranked play, but not in its explicitly local-roster side watch',()=>{
 const g=session(12),f=forecastView(g),a=cards(f);
 assert.equal(g.s.money,318);
 assert.equal(a.find(x=>x[0]==='Flick')[1],beasts.f.info);
 assert.equal(a.find(x=>x[0]==='Sprat')[1],beasts.s.info);
 assert(g.build(0,'kelp'));
 const local=session(12,'classic',false,true),localText=cards(forecastView(local));
 assert.equal(localText.find(x=>x[0]==='Flick')[1],'Sprints through short lanes. Cover the longest stretch you can before the Bell.');
 assert(!local.build(0,'kelp'));assert(local.build(0,'dart'));
 assert.match(beasts.f.info,/Try a Kelp/);
 const thaw=session(1);
 assert.match(cards(forecastView(thaw)).find(x=>x[0]==='Flick')[1],/Try a Kelp/);
 assert.match(f,/Kelp tower/);
});
test('A4 copy mentions the tactical pressure without stale timer/unlock language and gold effects name reload time',()=>{
 const echo=session(15);echo.s.wave=2;const f=forecastView(echo);
 assert.equal(echo.level.routes[2].length,484);assert.match(f,/Save one for Gate C/);assert.doesNotMatch(f,/under four seconds/);
 const drift=session(5);
 assert.match(forecastView(drift),/Ember is available here/);
 assert.doesNotMatch(forecastView(drift),/Ember unlocked/);
 const lace=session(8),p=forecastView(lace);
 assert.match(p,/Gold sites shorten reload time by 20%/);
 assert.match(p,/Fast sites .+?Reload time −20%/);
 assert.doesNotMatch(p,/fire 20% faster/);
});
test('forecast access uses the same modal; full W1 notes available separately and no transient note is state',()=>{
 const g=session(0),plan=waveForecast(g),header=hud(g,{});
 assert.match(plan,/class="forecastKey">Forecast/);
 assert.match(plan,/aria-describedby="wave-details"/);
 assert.match(header,/class="round hudForecast" data-do="forecast" aria-haspopup="dialog" aria-controls="sheet"/);
 assert.match(forecastView(g),/data-island-tip><strong>Island tip\.<\/strong>/);
 g.s.wave=1;
 assert.doesNotMatch(forecastView(g),/data-island-tip/);
});
