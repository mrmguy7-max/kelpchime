import test from 'node:test';
import assert from 'node:assert/strict';
import {levels,levelFor} from '../docs/levels.js';
import {Game} from '../docs/game.js';
import {portraitLayout,portraitMaps} from '../docs/portrait-coast.js';
import {newLayout,storedLayouts,layoutSuffix} from '../docs/map-layout.js';
import {portFor} from '../docs/ports.js';
import {coverage} from '../tools/bench.mjs';

// Exact published da1a1fa default physical lane lengths, by permanent island ID.
// Comparing to stock instead would conceal changes that only beat an older course.
const publishedLengths=[[1132],[1087],[1145],[838,839],[844,843],[1323],[1200,536],[800,796],[736,736],[1813],[532,796,719],[1900],[1266,897],[1578,1219],[1023,672,566],[1528,674,344],[1552,1839,1035],[1138,624,389],[1158],[670,420],[670,666],[609,580],[553,607],[1219,343]];
const id=3,old=levelFor(id,'classic',1,false,1,'twin-cove-v2'),current=levels[id];
for(const map of levels)test(map.name+' admits fresh and all supported stored geometry explicitly',()=>{
 const active=newLayout(map.id);
 assert.equal(levelFor(map.id,'classic',1,false,1,active),map);
 assert.equal(new Game(map.id,undefined,'classic',{layout:active??null}).level,map);
 assert.equal(levelFor(map.id,'classic',1,false,1,'not-an-authorized-layout'),null);
 for(const stored of storedLayouts(map.id))assert(levelFor(map.id,'classic',1,false,1,stored));
 if(Object.hasOwn(portraitMaps,map.id)){
  assert.equal(active,portraitLayout);
  assert.equal(layoutSuffix(map.id,active),'.coast1');
  assert.equal(map.scene.painting,portraitMaps[map.id].painting);
  assert.equal(map.routes.length,map.portrait.ports.length);
  assert.equal(map.routes.length,publishedLengths[map.id].length);
  for(const [lane,r] of map.routes.entries())
   assert(r.length>=publishedLengths[map.id][lane]+50,map.name+' gate '+(lane+1)+' must add actual navigable arc, not only more scenery');
  for(const r of map.routes)assert(r.samples.every(p=>p.x>=-1&&p.x<=421&&p.y>=0&&p.y<=map.height));
  assert(map.routes.every(r=>r.samples.every(p=>p.y<=map.portrait.activeBottom)));
  for(const [i] of map.pads.entries())assert(map.open.some(t=>t!=='keel'&&coverage(map.id,t,i,0).some(n=>n>=30)),map.name+' pad '+(i+1)+' must affect a real route');
 }
});
function firstShared(a,b){
 const xs=new Map(b.samples.map((p,i)=>[`${p.x.toFixed(2)}:${p.y.toFixed(2)}`,i]));
 for(let i=0;i<a.length-30;i++){
  const p=a.samples[i],j=xs.get(`${p.x.toFixed(2)}:${p.y.toFixed(2)}`);
  if(j===undefined||j+26>b.length)continue;
  const c=a.samples[i+26],d=b.samples[j+26];
  if(Math.hypot(c.x-d.x,c.y-d.y)<=1)return p;
 }
 return a.samples.at(-1);
}
test('Twin Inlets meaningfully preserves two independent approaches then hits the visible Bell mouth',()=>{
 assert.equal(current.pads.length,old.pads.length);
 assert(firstShared(...current.routes).y>firstShared(...old.routes).y+70);
 for(const [i,r] of current.routes.entries()){
  assert(r.length>=old.routes[i].length+90);
  const port=portFor(current,i),mouth={x:port.x,y:port.y-3*port.sy},end=r.samples.at(-1);
  assert(Math.hypot(end.x-mouth.x,end.y-mouth.y)<3);
  for(const n of [60,45,30,20,10]){
   const p=r.samples[r.length-n],next=r.samples[r.length-n+4];
   const tangent=Math.atan2(next.y-p.y,next.x-p.x),bearing=Math.atan2(mouth.y-p.y,mouth.x-p.x);
   const angle=Math.abs(Math.atan2(Math.sin(tangent-bearing),Math.cos(tangent-bearing)));
   assert(angle<Math.PI/9,'final course heads toward, not past, the Bell');
  }
 }
});
