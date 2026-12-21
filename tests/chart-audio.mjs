// Exercise the same saved title page, all four chart tabs and every start
// button offline. Observe the actual Web Audio source, decoded PCM and cursor.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {levels} from '../docs/levels.js';
import {masters} from './score-masters.mjs';
import {journey} from '../docs/navigation.js';
import {orders} from './plans.mjs';
import {recordedAssets} from '../docs/media.js';
import {serve} from '../tools/serve.mjs';
import {watchPage,contextFor,phone,launch} from './ui.mjs';
const b=await launch(),local=await serve(),c=await contextFor(b,phone);
const card=i=>'[data-id="'+i+'"]',report={profile:phone,chrome:b.version(),play:[]};
// Hash the exact encoded bytes passed to the browser's decoder before
// the native call detaches the array. Never replace or synthesize a sound.
const observeDecode=p=>p.addInitScript(()=>{
 window.decodes=[];
 const raw=BaseAudioContext.prototype.decodeAudioData;
 BaseAudioContext.prototype.decodeAudioData=function(buf,...args){
   const digest=crypto.subtle.digest('SHA-256',buf)
    .then(v=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,'0')).join(''));
   window.decodes.push(digest);
   return Reflect.apply(raw,this,[buf,...args])
 }
});
async function listen(p){
 await p.evaluate(async()=>{
   const {Sound}=await import('./sound.js');
   const wake=Sound.prototype.wake;
   Sound.prototype.wake=function(...args){window.captain=this;return Reflect.apply(wake,this,args)};
   const begin=AudioBufferSourceNode.prototype.start;
   window.offsets=new WeakMap();
   AudioBufferSourceNode.prototype.start=function(...args){offsets.set(this,args[1]||0);return Reflect.apply(begin,this,args)}
 })
}
async function inspect(p,id){
 await p.waitForFunction(id=>window.captain?.song?.track?.id===id&&window.captain.ctx.state==='running',id,{timeout:18000});
 return p.evaluate(async()=>{
   const {source,track,buffer}=captain.song;
   const wave=buffer.getChannelData(0),pcm=new Int16Array(4096);
   let energy=0;
   for(let i=0;i<pcm.length;i++){
     const v=wave[Math.floor(wave.length*i/pcm.length)];pcm[i]=Math.round(v*32767);energy+=v*v
   }
   let edge=0;
   for(let ch=0;ch<buffer.numberOfChannels;ch++){
     const p=buffer.getChannelData(ch);
     edge=Math.max(edge,Math.abs(p[0]-p.at(-1)))
   }
   const hash=await crypto.subtle.digest('SHA-256',pcm);
   return {id:track.id,title:track.title,status:track.status,sha256:await decodes.at(-1),url:captain.decoded,
     duration:buffer.duration,loop:source.loop,offset:offsets.get(source),
     energy,edge,pcm:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('').slice(0,20)}
 })
}
async function inventory(p){
 return p.evaluate(async()=>{
   const scope=(await navigator.serviceWorker.ready).scope;
   const stores=(await caches.keys()).filter(n=>n.startsWith('kelpchime-shell@'+scope+'#'));
   const keys=await (await caches.open(stores[0])).keys();
   return {stores:stores.length,entries:keys.length,tracks:keys.filter(q=>q.url.endsWith('.mp3')).map(q=>q.url.slice(scope.length)).sort(),
     offOrigin:keys.filter(q=>!q.url.startsWith(scope)).length}
 })
}
let t;
try{
 const start=performance.now();t=await watchPage(c,local.url,'charts-audio',{before:observeDecode});
 const p=t.p;
 report.titleMs=Math.round(performance.now()-start);await t.offlineReady();
 report.cacheReadyMs=Math.round(performance.now()-start);report.cache=await inventory(p);
 assert.equal(report.cache.stores,1);assert.equal(report.cache.offOrigin,0);
 assert.deepEqual(report.cache.tracks,[...recordedAssets].sort());
 assert.equal(await p.evaluate(()=>decodes.length),0,'boot and full cache decoded audio eagerly');
 await c.setOffline(true);await t.unlock(17);await t.offlineReady();await listen(p);
 await t.act('audio');assert.equal((await t.log()).prefs.muted,false);
 await t.act('chart');const stems=new Map();
 for(const id of [...journey,0,2,3,18]){
   const l=levels[id],again=report.play.some(q=>q.id===id);
   await t.act('sea',card(l.chapter));await t.act('island',card(id));
   await t.act('sail');
   await p.locator('#seabed').waitFor({state:'hidden'});
   assert.equal(await p.locator('#hud h2').innerText(),l.name);
   const planning=await inspect(p,id);
   await p.evaluate(()=>window.planningSource=captain.song.source);
   if(again)await t.act('resume');
   else {
     await t.issue(orders(id)[0]);
     await t.act('start');await t.button('ring').waitFor()
   }
   const s=await inspect(p,id);
   const master=masters[id];
   assert.equal(await p.evaluate(()=>decodes.length),report.play.length+1,'decode exactly one master per switch');
   assert.equal(s.id,id);assert.equal(s.sha256,master.sha256,master.title);
   assert.equal(s.url,master.asset);assert.ok(Math.abs(s.duration-master.duration)<.05,s.duration+' '+master.title);
   assert.equal(s.title,master.title);assert.equal(s.status,master.status);
   assert.equal(s.url,l.track.source);assert.ok(s.loop&&s.energy>.01&&s.duration>100&&s.duration<180);
   assert.equal(s.title,l.track.title);assert.equal(s.status,l.track.status);
   if(again)assert.ok(s.offset>0);else assert.equal(s.offset,0);
   if(stems.has(s.url))assert.equal(s.pcm,stems.get(s.url));else stems.set(s.url,s.pcm);
   report.play.push(s);
   await p.waitForTimeout(150);await t.act('pause');
   assert.equal(s.offset,planning.offset);
   assert.ok(await p.evaluate(()=>captain.song?.source===planningSource),'same music in planning, sailing and pause');
   await t.act('settings');
   const music=t.button('toggle','[data-key="music"]');
   const label=await music.innerText();
   assert.ok(label.includes(s.title),label);
   assert.equal(label.includes('Regional preview'),false);
   assert.equal(label.includes('Audition'),s.status==='audition');
   if(!again&&[1,2,20,22].includes(id))await t.screenshot('map-'+id,true);
   assert.ok(await p.evaluate(()=>captain.song?.source===planningSource),'same music in Settings');
   await t.act('dismiss');await t.act('chart');
   assert.ok(await p.evaluate(()=>!captain.running&&!captain.song),'leaving the island stops its music');
   t.noErrors();
   console.log('island',id,s.title,s.status,s.offset.toFixed(3),s.duration.toFixed(3),s.edge.toFixed(5))
 }
 assert.equal(new Set(stems.values()).size,24);
 assert.equal(new Set(report.play.map(s=>s.sha256)).size,24);
 assert.deepEqual(await inventory(p),report.cache);
 Object.assign(report,{distinct:stems.size,largestEdge:Math.max(...report.play.map(s=>s.edge))});
 writeFileSync('test-results/chart-audio.json',JSON.stringify(report,null,2)+'\n');
 console.log('First title / full cache ms',report.titleMs,report.cacheReadyMs,'offline files',report.cache.entries,
  'decoded scores',report.distinct,'cursor restores',report.play.length-journey.length,'largest boundary step',report.largestEdge);
 t.noErrors()
}catch(e){if(t)await t.screenshot('failed',true);throw e}
finally{await c.close();await b.close();local.server.close()}
