// Monitor the real signal going to the audio destination, with effects at
// zero. A decoded file, playing flag or connected silent source cannot pass.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,iphone} from './ui.mjs';

const observe=p=>p.addInitScript(()=>{
 let meter,samples;
 const sources=new Set(),starts=[],stops=[];
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(target,...args){
   const result=Reflect.apply(connect,this,[target,...args]);
   if(target===this.context.destination){
     meter=this.context.createAnalyser();meter.fftSize=4096;
     samples=new Float32Array(meter.fftSize);connect.call(this,meter)
   }
   return result
 };
 for(const op of ['start','stop']){
   const raw=AudioBufferSourceNode.prototype[op];
   AudioBufferSourceNode.prototype[op]=function(...args){
     const result=Reflect.apply(raw,this,args);
     if(this.loop){
       if(op==='start'){
         sources.add(this);starts.push({at:this.context.currentTime,offset:args[1]||0})
       }else{sources.delete(this);stops.push(this.context.currentTime)}
     }
     return result
   }
 }
 window.mix=()=>{
   let sum=0;
   if(meter){meter.getFloatTimeDomainData(samples);for(const x of samples)sum+=x*x}
   return {rms:Math.sqrt(sum/(samples?.length||1)),state:meter?.context.state,
     time:meter?.context.currentTime,count:sources.size,starts,stops}
 }
});
const key=k=>'[data-key="'+k+'"]';
async function run(name){
 const {server,url}=await serve(0,process.env.KELP_DOCS);
 const b=await launch(name==='webkit'?'webkit':'chromium');
 const c=await contextFor(b,name==='webkit'?iphone:compact);let t;
 try{
   t=await watchPage(c,url,'audio-'+name,{before:observe});
   const p=t.p;await t.offlineReady();await c.setOffline(true);
   const mix=()=>p.evaluate(()=>window.mix());
   const listen=async(stage,n=1)=>{
     const m=await p.evaluate(async()=>{
       const readings=[];
       for(let i=0;i<6;i++){await new Promise(r=>setTimeout(r,65));readings.push(window.mix())}
       return {...readings.at(-1),rms:Math.max(...readings.map(m=>m.rms))}
     });
     console.log(name,stage,'RMS',m.rms.toFixed(5),'sources',m.count,'starts',m.starts.length,'stops',m.stops.length);
     assert.ok(m.rms>.00001,stage+' is silent');
     assert.equal(m.count,1);assert.equal(m.starts.length,n);assert.equal(m.stops.length,n-1);
     assert.equal(m.state,'running');return m
   };
   const quiet=async suspended=>{
     await p.waitForTimeout(200);const m=await mix();
     assert.equal(m.count,0);assert.equal(m.starts.length,m.stops.length);
     if(suspended)assert.notEqual(m.state,'running');else assert.ok(m.rms<.00001,'stray audio');
     return m
   };
   const resume=async(stage,n)=>{
     const m=await listen(stage,n),a=m.starts[n-2],b=m.starts[n-1];
     assert.ok(Math.abs((a.offset+m.stops[n-2]-a.at)-b.offset)<.05,stage+' lost playback position')
   };
   const volume=async (k,key)=>{
     const closed=p.locator('.volumes:not([open]) summary');
     if(await closed.count())await closed.click();
     const node=p.locator('[data-volume="'+k+'Volume"]');
     await node.focus();await node.press(key)
   };
   assert.equal((await mix()).state,undefined,'no audio context before a gesture');
   await t.act('settings');await volume('sfx','Home');assert.equal((await t.log()).prefs.sfxVolume,0);
   await t.act('dismiss');await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
   await p.waitForTimeout(800);await listen('planning');
   await t.act('forecast');await listen('forecast');await t.act('guide');await listen('guide');
   await t.act('dismiss');await t.act('dismiss');await t.speed(3);
   await t.issue(['build',1,'dart']);await t.act('start');await t.button('ring',':enabled').waitFor();await listen('wave');
   await t.site(2);await listen('editing');await t.act('upgrade');await listen('after purchase');
   await t.act('pause');await listen('Pause');await t.act('settings');
   await volume('music','ArrowRight');await p.waitForTimeout(2500);await listen('Settings after volume preview timeout');
   await t.act('dismiss');await t.act('resume');await t.act('cancel');
   await t.finishWave(false);await listen('wave break');await t.act('start');await listen('next wave');
   await t.act('pause');await t.act('settings');
   // Prove that the meter notices silence even with the same live source.
   await volume('music','Home');await p.waitForTimeout(1300);
   const zero=await mix();assert.equal(zero.count,1);assert.ok(zero.rms<.00001);
   await volume('music','End');await listen('volume restored');
   await t.act('toggle',key('music'));await quiet(false);
   await t.act('toggle',key('music'));await resume('music re-enabled',2);
   await t.act('toggle',key('muted'));await quiet(true);
   await t.act('toggle',key('muted'));await resume('master unmuted',3);
   await t.act('dismiss');await t.act('resume');
   await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
   await t.panel('pause').waitFor();await quiet(true);
   await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
   await quiet(true);await t.act('resume');await resume('foreground gesture',4);
   await t.act('pause');await t.act('chart');await quiet(false);await t.act('home');await quiet(false);
   await t.act('settings');await volume('music','ArrowLeft');await listen('home preview',5);
   await t.act('dismiss');await quiet(false);await t.act('go');await t.act('resume');
   await p.waitForTimeout(2450);await resume('return to island after preview',6);
   t.noErrors()
 }catch(e){if(t)await t.screenshot('failed',true);throw e}
 finally{await c.close();await b.close();server.close()}
}
for(const name of process.argv.length>2?process.argv.slice(2):['compact'])await run(name)
