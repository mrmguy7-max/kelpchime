// Authoritative edition registry for the private Loom worktree.
import {levels} from './levels.js';
import {decodeAtlas} from './loom-atlas-codec.js';
import {sealedAnchorAtlas} from './loom-atlas-data.js';

let decoded;const cache=new Map();
const ring=f=>Array.from({length:f.length/2},(_,i)=>({x:f[2*i],y:f[2*i+1]}));
export function registeredLoomAtlas(level){
 const master=levels[level?.id];
 // Current, stamped course only. Replay archives, prototype course editions
 // and alternate geometry don't get silently reinterpreted.
 if(!master||level.layout!==master.layout||level.routes!==master.routes||level.pads!==master.pads||
  level.scene?.painting!==master.scene?.painting)return null;
 if(!decoded)decoded=decodeAtlas(sealedAnchorAtlas);
 if(!cache.has(level.id)){
  const data=decoded[level.id];
  if(!data)return null;
  cache.set(level.id,Object.freeze({id:level.id,layout:level.layout??null,painting:level.scene.painting,maskVersion:1,
    classification:data.classification,clearance:data.clearance,bank:data.bank.map(ring),moorings:data.water.map(ring),
    obstacles:data.obstacles.map(ring),allowMooring:data.water.length>0}))
 }
 return cache.get(level.id)
}
