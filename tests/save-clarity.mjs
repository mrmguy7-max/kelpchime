// Offline, disposable browser contexts. The quota case uses the browser's
// actual storage limit, without replacing Storage or writing to other profiles.
import {launch,watchPage,options,compact,phone} from './ui.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {Game} from '../docs/game.js';
import {trial} from './plans.mjs';
import {serve} from '../tools/serve.mjs';
const negative=process.env.KELP_NEGATIVE==='1',file=process.env.KELP_PLAY;
const host=file?null:await serve(0);
const url=file?pathToFileURL(resolve(file)).href:host.url;
const priv=s=>file?s.replace('kelpchime.v3.','kelpchime.private-review.v3.'):s;
const keeper=priv(KEY);
const b=await launch(),report=[];
const dir='test-results/save-clarity-'+(negative?'former':file?'file':'pwa');
mkdirSync(dir,{recursive:true});
const at=(n)=>'[data-id="'+n+'"]';
function paidWin(){
 const memory={},s={getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=v,removeItem:k=>delete memory[k]};
 const book=new LogBook(s),game=trial(0,'classic').game,watch=new Game(0);
 assert(book.checkpoint(watch));game.s.runId=watch.s.runId;
 assert(book.finish(game));assert.equal(book.total,3);
 return memory[KEY]
}
async function run(type,free=false,recover=true){
 const size=type==='quota'?compact:phone,tag=type+(free?'-extra':'')+(recover?'-retry':'-reload');
 const ctx=await b.newContext({...options(size,true),deviceScaleFactor:2,offline:!!file});
 try{
 const t=await watchPage(ctx,url,'save-'+tag),p=t.p;
 p.setDefaultNavigationTimeout(45000);
 const key=priv(runKey(0,'classic',free));
 const state=k=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
 const snap=async n=>p.screenshot({path:dir+'/'+tag+'-'+n+'.png',scale:'css'});
 if(!file){await t.offlineReady();await ctx.setOffline(true)}
 const ready=async()=>{await p.locator('#seabed').waitFor({state:'hidden'});await t.button('start').waitFor()};
 const open=async()=>{
    if(free){await t.act('chart');await t.act('island',at(0));await t.act('free')}
    else await t.act('go');
    await ready();
 };
 if(free){
   await p.evaluate(([k,v])=>localStorage.setItem(k,v),[keeper,paidWin()]);
   await p.reload();await t.ready()
 }
 await open();
 const before=(await state(key)).state,index=free?2:1;
 assert.equal(before.money,free?120:140);assert.equal(before.towers[index],null);
 const currentChart=(await state(keeper)).charts.classic;
 const seen=await p.evaluate(({type,key})=>{
    if(type==='quota'){
      let length=0,cause;
      for(let step=8388608;step;step>>=1){
        try{localStorage.setItem('qa.reserved','a'.repeat(length+step));length+=step}
        catch(error){cause=error.name}
      }
      return {length,cause}
    }
    if(type==='throw'||type==='silent'){
      const original=Storage.prototype.setItem;
      window.failWatch=true;
      Storage.prototype.setItem=function(k,v){
        if(k===key&&window.failWatch){
          if(type==='silent')return;
          throw new DOMException('Synthetic watch write failure','QuotaExceededError')
        }
        return Reflect.apply(original,this,[k,v])
      }
    }
    return {}
 },{type,key});
 if(type==='quota'){assert.equal(seen.cause,'QuotaExceededError');assert.ok(seen.length>1e6)}
 await t.issue(['build',index,'dart']);
 assert.equal(await t.money(),before.money-45);await t.act('pause');
 const note=async()=>t.panel('pause').locator('.note').innerText();
 const first=await note();await snap('paused');
 const blocked=type!=='ordinary';
 if(blocked){assert.match(first,/session only/i);assert.deepEqual((await state(key)).state,before)}
 else assert.match(first,/saved on your device/i);
 await t.act('settings');const toggle=t.button('toggle','[data-key="muted"]');
 const muted=(await state(keeper)).prefs.muted;await toggle.tap();
 const prefs=await state(keeper);
 assert.equal(prefs.prefs.muted,!muted,'setting write must actually succeed');
 assert.deepEqual(prefs.charts.classic.stars,currentChart.stars);
 assert.deepEqual(prefs.charts.classic.wins,currentChart.wins);
 const settings=await t.panel('settings').locator('p.note').first().innerText();
 await t.act('dismiss');const back=await note();await snap('returned');
 if(negative){
    assert.match(back,/saved on your device/i);
    assert.doesNotMatch(settings,/session only/i);
 }else if(blocked){
    assert.match(back,/session only/i);assert.doesNotMatch(back,/saved on your device/i);
    assert.match(settings,/session only/i);assert.doesNotMatch(settings,/progress and sound settings are saved/i)
 }else assert.match(back,/saved on your device/i);
 if(blocked)assert.deepEqual((await state(key)).state,before);
 let restored='';
 if(recover){
   if(blocked)await p.evaluate(()=>{localStorage.removeItem('qa.reserved');window.failWatch=false});
   await t.act('resume');await t.act('pause');
   restored=await note();assert.match(restored,/saved on your device/i);
   await snap('saved');
   assert.equal((await state(key)).state.towers[index].type,'dart')
 }
 const reloading=performance.now();
 await p.reload({waitUntil:'domcontentloaded'});await t.ready();await open();
 const reloadMs=Math.round(performance.now()-reloading);
 assert.equal(await t.money(),before.money-(recover?45:0));
 const after=(await state(key)).state;
 assert.equal(after.runId,before.runId);assert.equal(after.free,free);
 assert.equal(after.towers[index]?.type??null,recover?'dart':null);
 assert.deepEqual((await state(keeper)).charts.classic.wins,currentChart.wins);
 await snap('reloaded');t.noErrors();
 const evidence={tag,reloadMs,width:size.width,seen,first,settings,back,restored,money:after.money,retained:!!after.towers[index]};
 report.push(evidence);console.log(JSON.stringify(evidence))
 }finally{await ctx.close()}
}
try{
 await run('quota',false,false);
 if(!negative){
   await run('quota');await run('ordinary');await run('throw');
   await run('silent',true);await run('ordinary',true)
 }
}finally{
 writeFileSync(dir+'/results.json',JSON.stringify(report,null,2)+'\n');
 await b.close();host?.server.close()
}
