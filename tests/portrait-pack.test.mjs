import test from 'node:test';
import assert from 'node:assert/strict';
import * as authored from '../map-authoring/portrait-coast.js';
import * as offline from '../docs/portrait-coast.js';
import {levels} from '../docs/levels.js';
import {channel,points} from '../docs/routes.js';
test('all packaged scene bounds, pads and tracks are exactly the independently authored numbers',()=>{
 assert.equal(offline.portraitLayout,authored.portraitLayout);
 assert.deepEqual(offline.portraitMaps,authored.portraitMaps);
 for(const [id,v]of Object.entries(authored.portraitMaps)){
  const l=levels[id];assert.deepEqual(l.pads,points(v.pads));
  assert.deepEqual(l.routes,v.routes.map(channel));
 }
});
