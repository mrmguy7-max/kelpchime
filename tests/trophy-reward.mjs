import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile,mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {chromium} from 'playwright';
import {launchOptions} from './ui.mjs';
import {pinnedPrior} from './pinned-prior.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const engine=resolve(here,'../docs');
const deps=resolve(here,'../node_modules');
const pull=p=>import(pathToFileURL(p).href);

const {Game}=await pull(resolve(engine,'game.js'));
const {KEY,runKey}=await pull(resolve(engine,'storage.js'));
const axe=await readFile(resolve(deps,'axe-core/axe.min.js'),'utf8');
const {newLayout}=await pull(resolve(engine,'map-layout.js'));
const {normalScore}=await pull(resolve(engine,'scores.js'));
const prior=await pinnedPrior(),oldGame=(await pull(resolve(prior.docs,'game.js'))).Game;
const {newLayout:oldLayout}=await pull(resolve(prior.docs,'map-layout.js'));
const cases=[['current',newLayout(0),normalScore('surge'),Game],['pinned-original',null,1,oldGame],['pinned-tall',oldLayout(0),1,oldGame]];
assert.ok(cases[0][1]&&cases[2][1]);
const passed={version:1,through:null},fill=()=>Array(24).fill(0);
const classic=fill(),surge=fill(),tempest=fill();
classic[12]=1;classic[13]=3;surge[12]=2;surge[15]=2;for(const id of [12,13,14,15,16])tempest[id]=3;tempest[17]=2;
function fixture(crown=false,layout=newLayout(0),revision=normalScore('surge'),Engine=Game){
 const g=new Engine(0,()=>{},'surge',{layout,revision});
 g.s.runId='fixture-real-paused';assert.ok(g.build(1,'dart'));assert.ok(g.start());
 for(let i=0;i<30;i++)g.step();
 assert.equal(g.s.mode,'sail');assert.ok(Engine.restore(g.s,()=>{},'surge'));
 const t=tempest.slice();t[17]=crown?3:2;
 const ledger={schema:3,selected:'surge',scoreRevision:revision,prefs:{muted:true,music:false},charts:{
  classic:{stars:classic,passage:passed,last:0},
  surge:{stars:surge,passage:{version:1,through:17},last:0},
  tempest:{stars:t,passage:passed,last:17,probes:{practice:{stars:Array(24).fill(3)},rescue:{stars:Array(24).fill(3)}}}
 }};
 return {[KEY]:JSON.stringify(ledger),[runKey(0,'surge',false,revision,g.s.layout)]:JSON.stringify({schema:g.s.layout?4:3,state:g.s}),
  [runKey(12,'tempest',true)]:JSON.stringify({externalSlotMarker:'preserve byte-for-byte'}),
  'kelpchime.v3.side.practice':JSON.stringify({stars:[3,3,3,3,3,3],completed:24}),
  'kelpchime.v3.side.rescue':JSON.stringify({campaignReward:'not eligible',clears:50}),
  'kelpchime.v3.unranked.custom':JSON.stringify({stars:[3,3,3,3,3,3]}),
  'private-unrelated-sentinel':'  x  '};
}
async function pageFor(b,url,width,seed){
 const c=await b.newContext({viewport:{width,height:760},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await c.addInitScript(data=>{
  const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem,clear=Storage.prototype.clear;
  for(const [k,v] of Object.entries(data))set.call(localStorage,k,v);
  window.trophyAudit=[];
  Storage.prototype.setItem=function(k,v){if(this===localStorage)trophyAudit.push(['set',k]);return set.call(this,k,v)};
  Storage.prototype.removeItem=function(k){if(this===localStorage)trophyAudit.push(['remove',k]);return remove.call(this,k)};
  Storage.prototype.clear=function(){if(this===localStorage)trophyAudit.push(['clear']);return clear.call(this)};
 },seed);
 const p=await c.newPage();
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',res=>{if(res.status()>=400)errors.push(res.status()+': '+res.url())});
 await p.goto(url);
 await p.locator('#home:not([hidden]) [data-trophy-open="home"]').waitFor();
 const snap=()=>p.evaluate(()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).sort().map(k=>[k,localStorage.getItem(k)]));
 const before=await snap();await p.evaluate(()=>window.trophyAudit.length=0);
 return {c,p,errors,before,snap,dlg:p.getByRole('dialog',{name:'Trophy Chart'})}
}
const files=resolve(here,'../test-results/trophy');
async function unchanged(test,{empty=false}={}){
 await test.p.waitForTimeout(65);
 assert.deepEqual(await test.snap(),test.before,'Trophy view changed stored bytes');
 assert.deepEqual(await test.p.evaluate(()=>trophyAudit),[],'Trophy view attempted to write or delete');
 assert.deepEqual(test.errors,[],'runtime errors');
 if(!empty)assert.equal(await test.p.evaluate(id=>JSON.parse(localStorage.getItem(id)).selected,KEY),'surge');
}
const amount=(test,id,mode)=>test.dlg.locator('[data-trophy-island="'+id+'"] [data-mode="'+mode+'"]');
async function visual(test,width,key){
 const {p,dlg}=test;
 const report=await dlg.evaluate((node)=>{
  const t=node.querySelector('table'),frame=t.closest('.trophy-tablewrap').getBoundingClientRect(),r=t.getBoundingClientRect();
  const clipped=[...node.querySelectorAll('th,td')].some(e=>e.scrollWidth>e.clientWidth+1);
  const boxes=[node.getBoundingClientRect(),r,frame];
  const tooWide=node.scrollWidth>node.clientWidth+1;
  const glyphs=[...node.querySelectorAll('tbody tr:first-child td svg:first-child path:first-child')].map(e=>e.getAttribute('d'));
  return {ends:boxes.map(b=>[b.left,b.right]),clipped,tooWide,distinct:new Set(glyphs).size};
 });
 assert.equal(report.distinct,3);assert.ok(!report.clipped&&!report.tooWide,JSON.stringify(report));
 for(const [start,end] of report.ends){assert.ok(start>=-1&&end<=width+1,JSON.stringify(report))}
 await p.screenshot({path:resolve(files,key+'.png')});
}
const {server,url}=await serve(0);
await mkdir(files,{recursive:true});
const b=await chromium.launch(launchOptions);

const appearance='kelpchime.v3.appearance.bell';
const withoutChoice=snapshot=>snapshot.filter(([key])=>key!==appearance);
async function capture(p){
 await p.locator('#battle:not([hidden]) #board').waitFor();
 await p.locator('#seabed').waitFor({state:'hidden'});
 return p.locator('#board').evaluate(c=>({url:c.toDataURL(),width:c.width,height:c.height,
  spots:[...document.querySelectorAll('#posts button')].map(e=>e.style.cssText)}))
}
async function sail(p){
 await p.locator('#home:not([hidden]) [data-do="go"]').tap();
 await p.locator('#sheet[open][data-panel="pause"]').waitFor();
 assert.equal(await p.locator('#hud h2').innerText(),'Kitewater Reach');
 return capture(p)
}
try {
for(const width of [320,390]){
 const lockedSeed=fixture(false);lockedSeed[appearance]='abyss-crown';
 const locked=await pageFor(b,url,width,lockedSeed);
 await locked.p.locator('[data-trophy-open="home"]').tap();
 await locked.dlg.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await locked.dlg.locator('[data-crown]').getAttribute('data-crown'),'locked');
 assert.equal(await locked.dlg.getByRole('button',{name:'Crown Bell',exact:true}).count(),0);
 assert.equal(await locked.p.evaluate(async()=>{
  const m=await import('/kelpchime/trophy-reward.private.js');
  return [m.bellChoice(localStorage),m.chooseBell(localStorage,'abyss-crown')].join('/');
 }),'original/false');
 const track=locked.dlg.getByRole('region',{name:'Abyss regional rewards'});
 assert.match(await track.locator('[data-region-badge=tempest]').innerText(),/Tempest[\s\S]*Unlocked/);
 assert.match(await track.locator('[data-region-badge=classic]').innerText(),/Classic[\s\S]*2\/6 cleared/);
 await locked.p.keyboard.press('Escape');
 await unchanged(locked);await locked.c.close();

 for(const [course,layout,revision,Engine] of cases){
 const endpoint=course==='current'?url:prior.url;
 const seed=fixture(true,layout,revision,Engine);const parsed=JSON.parse(seed[KEY]);parsed.prefs.reduced=true;parsed.prefs.still=true;seed[KEY]=JSON.stringify(parsed);
 const baseline=await pageFor(b,endpoint,width,seed);
 const old=await sail(baseline.p);await baseline.c.close();

 const test=await pageFor(b,endpoint,width,seed);
 const {p,dlg}=test;
 await p.locator('[data-trophy-open="home"]').tap();
 await dlg.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await dlg.locator('[data-crown]').getAttribute('data-crown'),'earned');
 assert.equal(await dlg.getByRole('button',{name:'Original',exact:true}).getAttribute('aria-pressed'),'true');
 await unchanged(test);
 await dlg.getByRole('button',{name:'Crown Bell',exact:true}).tap();
 assert.equal(await dlg.getByRole('button',{name:'Crown Bell',exact:true}).getAttribute('aria-pressed'),'true');
 assert.deepEqual(await p.evaluate(()=>trophyAudit),[['set',appearance]]);
 const after=await test.snap();assert.deepEqual(withoutChoice(after),test.before);
 assert.equal(after.find(([k])=>k===appearance)?.[1],'abyss-crown');
 await visual(test,width,'reward-equipped-'+width+'-'+course);
 await p.evaluate(axe);const a11y=await p.evaluate(()=>window.axe.run('#trophy-stage',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
 assert.deepEqual(a11y.violations.map(e=>e.id),[],'Reward accessibility checks');
 await p.keyboard.press('Escape');
 const ink=await sail(p);
 assert.deepEqual(ink.spots,old.spots,'Tower footing changed');
 assert.deepEqual([ink.width,ink.height],[old.width,old.height]);
 const delta=await p.evaluate(async({old,ink,layout,revision})=>{
  const {levelFor}=await import('/kelpchime/levels.js');
  const {portFor}=await import('/kelpchime/ports.js');
  const board=document.getElementById('board');
  const read=async saved=>{
   const im=new Image();im.src=saved.url;await im.decode();
   const c=document.createElement('canvas');c.width=saved.width;c.height=saved.height;
   const g=c.getContext('2d');g.drawImage(im,0,0);
   return g.getImageData(0,0,c.width,c.height).data
  };
  const [a,b]=await Promise.all([read(old),read(ink)]);
  let x0=ink.width,x1=-1,y0=ink.height,y1=-1,pixels=0;
  for(let n=0;n<a.length;n+=4)if(a[n]!==b[n]||a[n+1]!==b[n+1]||a[n+2]!==b[n+2]){
   const x=(n/4)%ink.width,y=Math.floor(n/4/ink.width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);pixels++;
  }
  const l=levelFor(0,'surge',revision,false,1,layout),gate=portFor(l,0),originBox=board.getBoundingClientRect();
  const rects=[...document.querySelectorAll('#posts button')].map(el=>el.getBoundingClientRect());
  const positions=rects.map(r=>({x:(r.left+r.right)/2-originBox.left,y:(r.top+r.bottom)/2-originBox.top}));
  // Recover the active camera from known physical sites, not a fixed portrait
  // centering assumption. Award differences still must stay on the true Bell.
  const anchor=l.pads.findIndex((p,i)=>i>0&&Math.abs(p.x-l.pads[0].x)>40);
  const zoom=(positions[anchor].x-positions[0].x)/(l.pads[anchor].x-l.pads[0].x);
  const dx=positions[0].x-zoom*l.pads[0].x,dy=positions[0].y-zoom*l.pads[0].y;
  const origin=[(dx+gate.x*zoom)*ink.width/originBox.width,(dy+gate.y*zoom)*ink.height/originBox.height];
  return {pixels,x0,x1,y0,y1,origin,w:ink.width,h:ink.height,zoom};
 },{old,ink,layout,revision});
 assert.ok(delta.pixels>=20 && delta.pixels<1200,JSON.stringify(delta));
 assert.ok(delta.x0>delta.origin[0]-30 && delta.x1<delta.origin[0]+30 &&
  delta.y0>delta.origin[1]-43 && delta.y1<delta.origin[1]+10,'Cosmetic diff escaped the Bell: '+JSON.stringify(delta));
 const pause=p.locator('#sheet[open] [data-do="resume"]');
 if(await pause.isVisible())await pause.tap();
 await p.screenshot({path:resolve(files,'reward-live-board-'+width+'-'+course+'.png')});
 assert.deepEqual(test.errors,[]);
 await test.c.close();
 console.log(width,course,JSON.stringify(delta),'only explicit cosmetic preference changed');
 }
}
const restored=await pageFor(b,url,390,{...fixture(true),[appearance]:'abyss-crown'});
 await restored.p.locator('[data-trophy-open="home"]').tap();
 await restored.dlg.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await restored.dlg.getByRole('button',{name:'Crown Bell',exact:true}).getAttribute('aria-pressed'),'true');
 await restored.dlg.getByRole('button',{name:'Original',exact:true}).tap();
 assert.equal(await restored.dlg.getByRole('button',{name:'Original',exact:true}).getAttribute('aria-pressed'),'true');
 assert.deepEqual(await restored.p.evaluate(()=>trophyAudit),[['set',appearance]]);
 assert.deepEqual(withoutChoice(await restored.snap()),withoutChoice(restored.before));
 await restored.c.close();
 console.log('Reload restored only the earned appearance; switching back writes one separate cosmetic key.');

} finally { await b.close(); server.close(); await prior.close(); }

