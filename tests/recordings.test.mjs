import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {levels} from '../docs/levels.js';
import {recordedAssets} from '../docs/media.js';
import {masters} from './score-masters.mjs';
test('each island plays its own exact MP3 and the four retained songs occur only once',async()=>{
 assert.equal(masters.length,24);assert.equal(levels.length,24);
 assert.deepEqual(recordedAssets.slice().sort(),masters.map(m=>m.asset).sort());
 assert.equal(new Set(masters.map(m=>m.mono44100)).size,24);
 const hashes=new Set();
 for(const [id,master] of masters.entries()){
   const {track}=levels[id];
   assert.equal(id,master.id);assert.equal(track.id,id);
   assert.equal(track.source,master.asset);
   assert.equal(track.title,master.title);assert.equal(track.status,master.status);
   const bytes=await readFile(new URL('../docs/'+track.source,import.meta.url));
   const hash=createHash('sha256').update(bytes).digest('hex');
   assert.equal(hash,master.sha256,master.title);
   assert.ok(!hashes.has(hash),master.title);hashes.add(hash)
 }
 assert.deepEqual(levels.filter(l=>/^assets\/music\d\.mp3$/.test(l.track.source)).map(l=>l.id),[0,4,8,12])
});
