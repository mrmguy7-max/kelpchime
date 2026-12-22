import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';
import {serve} from '../tools/serve.mjs';
import {watchPage,compact,launchOptions,options} from './ui.mjs';
import {initial,id,mode,earlierId} from './score-keel-fixture.mjs';
import {trackFor} from '../docs/map-layout.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {normalScore} from '../docs/scores.js';
import {currentCheckpoint} from './scenario.mjs';
import {releaseOf} from './release-origin.mjs';
import {strongArt,originalTracks} from './late-art-manifest.mjs';

const historical=process.argv.includes('--historical'),archive=process.env.KELP_SCORE2_PINNED_DOCS;
if(historical)assert.equal(await releaseOf(archive),'5cd91685fea45294','Exact previous renderer required');
const prior=runKey(earlierId,mode,true),e=initial(true);
const oldWatchKey=runKey(id,mode,false,2,e.g.s.layout),oldWatch=e.disk.getItem(oldWatchKey);
const revision=historical?2:normalScore(mode),wave=historical?32:44;
const game=historical?e.g:currentCheckpoint(id,wave,mode).game;
if(!historical){
 const keeper=new LogBook(e.disk,false,true);
 assert(keeper.select(mode,true,revision));assert(keeper.checkpoint(game));
 assert.equal(e.disk.getItem(oldWatchKey),oldWatch);
}
const p=historical?e.post:4,family=trackFor(id,game.s.layout);
const {server,url}=await serve(0,historical?archive:undefined);
const profile=await mkdtemp(join(tmpdir(),'kelp-strong-offline-'));
const launch=()=>chromium.launchPersistentContext(profile,{...launchOptions,...options(compact,true)});
let ctx;
try{
 ctx=await launch();
 let t=await watchPage(ctx,url,'strong-offline-installed');
 await t.offlineReady();
 await t.p.evaluate(list=>{for(const [key,val]of list)localStorage.setItem(key,val)},[...e.disk.m]);
 const cdp=await ctx.newCDPSession(t.p);
 await cdp.send('Network.clearBrowserCache');await cdp.detach();
 await ctx.close();ctx=null;
 // Stop the actual origin. Playwright's online hint is not a reliable
 // negative control, so use a new Chrome process and an unreachable port.
 server.closeAllConnections();
 await new Promise(ok=>server.close(ok));
 await assert.rejects(fetch(url+'negative-offline-control'));
 ctx=await launch();
 await ctx.setOffline(true);
 t=await watchPage(ctx,url,'strong-offline-cold');
 await t.offlineReady();
 const assets=await t.p.evaluate(async({art,tracks})=>{
   const hash=async response=>{
     const d=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
     return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('')
   };
   async function check(path,sha){
     const r=await fetch(path,{cache:'no-store'});
     if(!r.ok||await hash(r)!==sha)throw Error('Offline bytes mismatch '+path)
   }
   const shapes=[];
   for(const [path,[w,h,sha]]of Object.entries(art)){
     await check(path,sha);
     const i=new Image();i.src=path;await i.decode();
     if(i.naturalWidth!==w||i.naturalHeight!==h)throw Error('Offline image mismatch '+path);
     shapes.push(path)
   }
   for(const [path,sha]of Object.entries(tracks))await check(path,sha);
   return {shapes,tracks:Object.keys(tracks).length}
 },{art:strongArt,tracks:originalTracks});
 assert.deepEqual(assets.shapes,Object.keys(strongArt));
 assert.equal(assets.tracks,24);

 await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await t.p.locator('#hud h2').textContent(),'Countercurrent Arch');
 await t.act('pause');await t.act('guide');
 for(const [key,chapter]of [['keel',1],['crownB',2],['skiffB',2],['mantisB',2],['unmooredB',2]]){
   await t.act('chapter','[data-id="'+chapter+'"]');
   await t.p.locator('#guideFind').selectOption(key);
   const button=t.button('painting','[data-type="'+key+'"]');
   assert.equal(await button.evaluate(node=>node===document.activeElement),true);
   await t.act('painting','[data-type="'+key+'"]');
   const picture=t.p.locator('.fullPainting img');
   assert.deepEqual(await picture.evaluate(async image=>{await image.decode();return [image.naturalWidth,image.naturalHeight]}),[486,324]);
   assert.ok((await t.p.locator('.fullPainting figcaption').innerText()).includes('Field notes'));
   await t.act('dismiss')
 }
 await t.act('dismiss');await t.act('resume');
 await t.p.evaluate(async()=>{
   const {Board}=await import('./board.js'),base=Board.prototype.emit;
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   window.keelOffline={outlets:[],pictures:new Set};
   Board.prototype.emit=function(e){if(e.kind==='crest')keelOffline.outlets.push(e.outlet);return Reflect.apply(base,this,[e])};
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
     if(this.canvas.id==='board'&&image.src?.includes('/assets/late/'))keelOffline.pictures.add(image.src.split('/').at(-1).split('?')[0]);
     return Reflect.apply(draw,this,[image,...args])
   }
 });
 const cash=await t.money();await t.issue(['sell',p]);await t.issue(['build',p,'keel']);
 await t.p.waitForFunction(()=>keelOffline.pictures.has('keel.webp'));
 for(const k of [0,1,1])await t.issue(['upgrade',p,k]);
 assert.equal(await t.money(),cash+game.refund(p)-825);
 await t.act('start');
 await t.p.waitForFunction(()=>new Set(keelOffline.outlets).size===2&&keelOffline.pictures.has('keelMax.webp'),null,{timeout:45000});
 await t.finishWave(true);
 const paid=await t.p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
 assert.equal(paid.charts[mode][historical?'extended':'coastScore'][family?family+'Receipt':'receipt'].wave,wave);
 if(!historical)assert.equal(await t.p.evaluate(k=>localStorage.getItem(k),oldWatchKey),oldWatch);
 assert.equal(paid.charts[mode].receipt.wave,12);
 assert.equal(await t.p.evaluate(k=>localStorage.getItem(k),prior),e.disk.getItem(prior));
 await t.screenshot('offline-paid-keel');
 t.noErrors();
 console.log('Cold 320 Chromium offline: 11 sharp assets decode from their verified bytes, all 24 song hashes match, five full Guide plates open, and both paid Keel models and outlets appear in a real win.');
}finally{
 await ctx?.close();server.close();await rm(profile,{recursive:true,force:true})
}
