import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {levels,freeWaves} from '../docs/levels.js';
import {gear,beasts} from '../docs/catalog.js';
import {guideView} from '../docs/panels.js';
import {Game} from '../docs/game.js';

test('objectives, landmarks, support towers and the active ability stay distinct',()=>{
 const sources=['main.js','panels.js','catalog.js','levels.js','controls.js','chart.js','islands.js',
 'additions.js','scripts.js','index.html','manifest.webmanifest','../tools/standalone.mjs'];
 const clean=note=>!(/light[ -]?house/i.test(note.replaceAll('Lighthouse keepers','').replaceAll('Lighthouses are scenery.','')));
 for(const file of sources){
   const body=readFileSync(new URL('../docs/'+file,import.meta.url),'utf8').replace(/^\s*\/\/.*$/gm,'');
   assert.ok(clean(body),'unreviewed lighthouse copy in '+file)
 }
 const guide=guideView(0);
 assert.match(guide,/Protect the bell towers/);
 assert.match(guide,/Ring Bell and all Tide Rams share a push limit\./);
 assert.match(guide,/Every swimmer that reaches it costs hearts/);
 assert.match(guide,/Lighthouses are scenery/);assert.match(guide,/Use Ring Bell/);
 assert.equal(gear.buoy.name,'Aiming Buoy');assert.match(guide,/Aiming Buoy moves the origin/);
 assert.match(beasts.w.info,/recharges Ring Bell/);
 assert.equal(clean('Protect your lighthouse.'),false);
 assert.equal(clean('The gate leads to a light house.'),false);
 assert.equal(clean('Lighthouse keepers'),true);
});
test('count physical bell towers, not entries or charges, across campaign and bonus forecasts',()=>{
 const doubles=[8,19,20,21,22,23];
 let waves=0;
 for(const l of levels){
   const towers=doubles.includes(l.id)?2:1;
   assert.equal(l.bellTowers,towers);
   assert.equal(l.defense,l.id===0?'the lower-right bell tower':towers===2?'both bell towers':'the bell tower');
   const words=[l.intro,l.shortTip,l.tip];
   for(const w of [...l.waves,...freeWaves(l.id,13)]){
     words.push(w.name,w.alert,w.cue);waves++
   }
   assert.doesNotMatch(words.join(' '),/\b(?:save|spend|recharge) (?:your|the) bell\b|twin bells|defend (?:your|the) lighthouse/i);
 }
 assert.equal(waves,558);
 assert.equal(levels[15].bellTowers,1);assert.equal(new Game(15).peals,2);
 assert.equal(levels[10].routes.length,3);assert.equal(levels[10].bellTowers,1);
 assert.ok(levels.some(l=>l.waves.some(w=>w.name==='Lighthouse keepers')));
 assert.equal(levels[13].name,'Glass Bell')
});
