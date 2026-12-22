import assert from 'node:assert/strict';
import {readFile,readdir,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {allNativeMaps,paintedAssets} from '../docs/media.js';

const archive=resolve(process.argv[2]||'.'),docs=fileURLToPath(new URL('../docs/',import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert(allNativeMaps||process.argv.includes('--partial-review'),'Only an isolated partial review may archive obsolete art before all 24 are marked current');
assert.equal(hash(await readFile(join(archive,'sw.js'))),'598a3ca1d2bad559f9d035565ea8aaeac475df7efb8ee033cfd0ec535979ae9b','Use the intact, pinned da1 release as the archive');
const keep=new Set(paintedAssets.map(file=>file.replace(/^assets\/boards\//,'')));
assert.equal(keep.size,24);
const dir=join(docs,'assets','boards'),entries=new Set(await readdir(dir));
for(const file of keep)assert(entries.has(file),'missing new native asset '+file);
const retired=[...entries].filter(file=>!keep.has(file)).sort(),mentioned=['twin-inlets-cove.webp',...Array.from({length:24},(_,i)=>i+'.webp')];
assert(retired.every(file=>mentioned.includes(file)),'Unexpected content in active art; not archiving');
let bytes=0;
for(const file of retired){
 const before=await readFile(join(dir,file)),backup=await readFile(join(archive,'assets','boards',file));
 assert(before.equals(backup),'Local old board does not match immutable archive '+file);
 bytes+=before.length;
}
if(process.argv.includes('--apply'))for(const file of retired)await unlink(join(dir,file));
console.log(JSON.stringify({current:keep.size,retired:retired.length,verifiedArchivedBytes:bytes,applied:process.argv.includes('--apply')}));
