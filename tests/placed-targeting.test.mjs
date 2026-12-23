import test from 'node:test';
import assert from 'node:assert/strict';
import {controls} from '../docs/controls.js';
import {gear,partners,linked} from '../docs/catalog.js';
import {Game} from '../docs/game.js';
import {autoRam} from '../docs/tactics.js';
import {keelOutlets,keelChoices} from '../docs/keel.js';
import {placedFixture} from './placed-target-fixture.mjs';

const card=(g,i,other={})=>controls(g,{index:i,...other},{}).panel;
const changeKinds=/data-do="(?:aim|turn|point|trackRam)"/g;
function markup(g,i){
 const before=JSON.stringify(g.s),html=card(g,i);
 if(g.s.towers[i].type==='keel'){
  const row=html.split('<div class="keelDuty">')[1]?.split('<small class="workshopScrollCue"')[0];assert(row);
  const groups=keelOutlets(g,i,g.s.towers[i]).map(p=>p.lanes.map(x=>'ABC'[x]).join('+'));
  const count=groups.length?groups.length+' outlet'+(groups.length===1?'':'s'):'No active outlet';
  assert.ok(row.includes('<small>Targeting · Auto</small>'));assert.match(row,/Updates each wave/);
  assert.match(html,groups.length?/Arrows show crest travel, not swimmer push/:/No reachable channel this wave/);
  assert.ok(row.includes('<b data-target-value>'+count+(groups.length?' · Gates '+groups.join(' / '):'')+'</b>'));
  if(groups.length)assert.ok(row.includes('Gates '+groups.join(' / ')));
  else assert.doesNotMatch(row,/Gates /);
 }else assert.match(html,/Targeting ·/);
 assert.match(html,/data-target-value/);
 const cycling=html.match(/<button type="button" class="targeting minor targetCycle"([^>]*)>([\s\S]*?)<\/button>/);
 if(cycling){
  assert.doesNotMatch(cycling[1],/aria-(?:label|describedby)/,'native button text is its name');
  assert.match(cycling[2],/class="targetAction">(?:Next|Cycle|Set fixed) <span aria-hidden="true">›<\/span>/);
 }
 assert.match(html,/data-do="cancel"[^>]*>Done/);assert.match(html,/data-do="sell"/);
 assert.equal(JSON.stringify(g.s),before,'inspecting never applies a new target');
 assert.doesNotMatch(html,/<select|class="trayDetail"/);
 return html
}
test('all sixteen placed families and both upgrade branches expose only their real targeting control',()=>{
 let inspected=0;
 for(const type of Object.keys(gear))for(const branch of [0,1]){
  const {g,i}=placedFixture(type);
  for(let stage=0;stage<4;stage++){
   const text=markup(g,i);
   const found=[...text.matchAll(changeKinds)].map(m=>m[0]);
   if(partners.includes(type))assert.deepEqual(found,['data-do="aim"']);
   else if(linked.includes(type))assert.deepEqual(found,['data-do="turn"']);
   else if(type==='ram')assert.deepEqual(found,['data-do="point"']);
   else if(type==='loom'||type==='urchin'){
    const target=g.bearing(i),real=g.options(i).some(q=>q.key!==target?.key);
    assert.equal(found.includes('data-do="turn"'),real);
   }else if(type==='keel'){const options=keelChoices(g,i,g.s.towers[i]);assert.equal(found.includes('data-do="turn"'),options.length>1||options.length>0&&g.level.routes.length>1)}else assert.equal(found.length,0);
   assert(Game.restore(g.s,undefined,'classic'),'this fixture is a structurally restorable watch');
   if(stage<3)assert(g.upgrade(i,stage===0?0:branch),type+' rank '+stage+' branch '+branch);
   inspected++
  }
 }
 assert.equal(inspected,128)
});
test('real linked partners cycle in existing order, disappearing ones do not leave a fake control',()=>{
 for(const type of linked){
  const {g,i}=placedFixture(type);
  const original=g.bearing(i),list=g.options(i);
  assert.equal(list.length,2);
  const after=list[(list.findIndex(x=>x.key===original.key)+1)%2];
  assert.match(markup(g,i),new RegExp('Site '+(original.key+1)+'<'));
  assert(g.turn(i));assert.equal(g.bearing(i).key,after.key);
  assert.match(markup(g,i),new RegExp('Site '+(after.key+1)+'<'));
  assert(g.sell(after.key));assert.equal(g.bearing(i).key,original.key);
  assert.doesNotMatch(markup(g,i),/data-do="turn"/);
  assert(g.sell(original.key));assert.equal(g.bearing(i),undefined);
  assert.match(markup(g,i),/No partner in range/);
 }
});
test('a built Ram shows Auto before opening the dial and only turns on a deliberate command',()=>{
 const {g,i}=placedFixture('ram'),t=g.s.towers[i];
 assert(autoRam(g,t));
 assert.match(markup(g,i),/Auto · Intercept/);
 const before=JSON.stringify(g.s),dial=card(g,i,{aiming:true});
 assert.match(dial,/Auto until you choose/);assert.equal(JSON.stringify(g.s),before);
 assert(g.turn(i,{degrees:112}));assert.equal(t.azimuth,112);assert(!autoRam(g,t));
 assert.match(markup(g,i),/Fixed · 112°/);assert.match(card(g,i,{aiming:true}),/applies live/);
 assert(g.turn(i,{tracking:true}));assert(autoRam(g,t));assert.equal(t.azimuth,undefined);
 assert.match(markup(g,i),/Auto · Intercept/)
});
