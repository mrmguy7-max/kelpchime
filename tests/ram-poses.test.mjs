import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ramKit} from '../docs/ramkit.js';
test('all Tide Ram poses decode to their authored pixel bounds and atlas rectangles',async()=>{
 const file=new URL('../tools/ram-poses.json',import.meta.url);
 assert.deepEqual(ramKit,JSON.parse(await readFile(file)));
 assert.equal(Object.values(ramKit.rows).flat().length,866);
});
