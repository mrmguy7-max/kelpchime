/**
 * Small detection exercise, never a score. Each control and seed is a single
 * edit to a disposable copy of the game. Check the expected diagnostic as well
 * as the exit status so broken test setup cannot count as a successful catch.
 */
import {access,cp,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {serve} from './serve.mjs';
import {launch,contextFor,phone,watchPage} from '../tests/ui.mjs';
import {hit,paintedPads} from '../tests/controls.mjs';
import {currentCheckpoint,openWatch,clone} from '../tests/scenario.mjs';
import {packRuntimeSource} from './runtime-codec.mjs';
import {compactCss} from './min-css.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=await mkdtemp(join(tmpdir(),'kelpchime-check-'));
const shell=join(dir,'docs');
const cases=[
 ['scope','manifest.webmanifest','"start_url": "./"','"start_url": "/"','package','project-relative identity','start_url must resolve'],
 ['save identity','storage.js',`'kelpchime.v3.keeper'`,`'kelpchime.v3.keper'`,'storage','stable island and mode keys','kelpchime.v3.keper'],
 ['upgrade price','game.js','s.money-=price;','s.money+=price;','economy','all 30 ordinary masteries','437 !== 337'],
 ['wave clock','clock.js','dt*speed*HZ/1000','dt*speed*HZ/2000','rules','fixed step','165 !== 330'],
 ['manual pause','game.js',"if(this.paused||s.mode!=='sail') return;","if(s.mode!=='sail') return;",'rules','manual and system pause','tick: 2'],
 ['skipped final pay','game.js','const award=this.clearPay();','const award=s.wave+1===this.level.waves.length?0:this.clearPay();','economy','Drydock twelve fixed','68 !== 126'],
 ['ordinary hard sale','catalog.js','hp:140,refund:50','hp:140,refund:100','economy','all 30 ordinary masteries','45 !== 22'],
 ['wrong boss scale','game.js','*this.rules.hp/100','*(kind==="w"?100:this.rules.hp)/100','rules','regular health and both phases','10800 !== 12960'],
 ['cross-branch upgrade','game.js','rank(t)===3&&branch!==branchOf(t)','false','economy','all 30 ordinary masteries','true !== false'],
 ['failed keeper cleanup','storage.js','if(!this.save(s))return false','this.save(s)','custody','failed and silently discarded keeper','true !== false'],
 ['Freeplay countdown','clock.js',"s.mode==='plan'&&s.wave>0","s.mode==='plan'&&!s.free&&s.wave>0",'rules','Freeplay gives three seconds','false !== true'],
 ['fixed side outlet','rig.js','return Math.atan2(point.y-p.y,point.x-p.x)','return point.x<p.x?Math.PI:0','motion','continuous projection','distance(anchor,pose.tip)'],
 ['shove cap','tactics.js','maxShove(e.kind)-e.pushed','maxShove(e.kind)','rules','shared shove budget','46 !== 14'],
 ['multiple Deepwell marks','tactics.js','m.by===t.uid||m.site===index','m.by===t.uid','specialties','Deepwell cannot stack','11 !== 1'],
 ['touch registration','board.js','this.dx+x*this.zoom','this.dx+60+x*this.zoom','ui','aim','painted pad center must be inside its native hit target'],
 ['sound control','main.js',"key==='audio'?'muted':data.key","key==='audio'?'music':data.key" ,'ui','audio','mute did not persist'],
 ['touch through cancellation','main.js','consumeRelease&&e.detail','false&&e.detail','ui','cancel','canceled countdown launched']
];
const controls=[
 ['display copy','catalog.js','The strongest slow wins.','Only the strongest slow applies.','campaign','two affordable Harpoon-free'],
 ['equivalent payout','game.js','s.money+=award+interest;','s.money+=interest+award;','economy','Drydock twelve fixed'],
 ['manifest whitespace','manifest.webmanifest','"scope": "./"','"scope":  "./"','package','project-relative identity'],
 ['palette','style.css','#fa8252','#fa8650','ui','aim'],
 ['comment','main.js','function applyPrefs() {','\n// Apply preferences\nfunction applyPrefs() {','ui','audio'],
 ['identical delay','clock.js','delay=3000','delay=3*1000','ui','cancel']
];
let browser;
async function probe(file,task) {
  if(file!=='ui'){
    const res=spawnSync(process.execPath,['--test','--test-reporter=spec','--test-name-pattern='+task,'tests/'+file+'.test.mjs'],{cwd:dir,encoding:'utf8',env:{...process.env,NO_COLOR:'1'}});
    if(res.error)throw res.error;
    assert.ok(res.stdout.includes(task),'test not selected: '+task);
    return {pass:res.status===0,message:res.stdout+res.stderr};
  }
  browser??=await launch(process.argv.includes('webkit')?'webkit':'chromium');
  const {url,server}=await serve(0,shell);
  const ctx=await contextFor(browser,phone);
  try {
    const t=await watchPage(ctx,url,'probe');
    await t.offlineReady();
    if(task==='aim') {
      await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
      const [x,y]=(await paintedPads(t,0))[1];
      const box=await t.button('site','[data-id="1"]').boundingBox();
      assert.ok(box&&x>=box.x&&x<=box.x+box.width&&y>=box.y&&y<=box.y+box.height,
        'painted pad center must be inside its native hit target');
      await hit(t,0,2);
    }else if(task==='cancel'){
      const {game}=currentCheckpoint(0,1);game.start();
      let prior;
      while(game.s.mode==='sail'){prior=clone(game.s);game.step()}
      await openWatch(t,prior,{autoNext:true});await t.act('resume');
      await t.button('stopAuto').waitFor();
      // Ordinary touch cancellation is tested separately with native taps.
      // Deliberately exercise the otherwise engine-dependent compatibility
      // click after release, retargeted to the newly rendered Start button.
      // This negative probe must never silently pass because one engine did
      // not dispatch the extra click during a tap.
      await t.p.evaluate(()=>{
        const cancel=document.querySelector('[data-do=stopAuto]');
        const input={bubbles:true,pointerId:31,isPrimary:true,button:0,pointerType:'touch'};
        cancel.dispatchEvent(new PointerEvent('pointerdown',input));
        cancel.dispatchEvent(new PointerEvent('pointerup',input));
        const start=document.querySelector('[data-do=start]');
        if(!start)throw Error('fixture never rendered Start after cancellation');
        start.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
      });
      assert.equal((await t.state()).mode,'plan','canceled countdown launched');
      assert.equal(await t.button('start').count(),1,'no launch button after cancellation');
      await t.act('start');assert.equal((await t.state()).mode,'sail','a fresh deliberate gesture may still launch')
    }else {
      await t.act('audio');assert.equal((await t.log()).prefs.muted,true,'mute did not persist');
    }
    t.noErrors();
    return {pass:true};
  } catch (error) {return {pass:false,message:error.message}}
  finally {await ctx.close();server.close()}
}
async function run(row,benign) {
  const [name,source,from,to,file,task,reason]=row;
  const path=join(shell,source);
  const original=await readFile(path,'utf8');
  const js=source.endsWith('.js'),css=source.endsWith('.css');
  const editable=(js||css)&&join(root,js?'runtime-source':'shell-source',source);
  const hasEdit=editable&&await access(editable).then(()=>true,()=>false);
  const raw=hasEdit?await readFile(editable,'utf8'):original;
  assert.equal(raw.split(from).length,2,'source location changed: '+name);
  const mutated=raw.replace(from,to);
  if(hasEdit){ // Name changes and formatting in generated code do not change the probe.
    const encode=body=>js?packRuntimeSource(source,body):compactCss(body);
    assert.equal(await encode(raw),original,'authored fixture did not match exact output: '+name);
    await writeFile(path,await encode(mutated));
  }else await writeFile(path,mutated);
  try {
    // An edited build gets a real updated asset index. A stale file hash must
    // never be the reason a feature check flags a mutation.
    execFileSync(process.execPath,[join(dir,'tools/seal.mjs')],{stdio:'pipe'});
    const result=await probe(file,task);
    assert.equal(result.pass,benign,name+' unexpected result '+(result.message||''));
    if(!benign)assert.ok(result.message.includes(reason),'unexpected diagnostic '+name+': '+result.message);
    console.log(benign?'allowed':'detected',name);
  } finally {await writeFile(path,original)}
}
try {
  for(const item of ['docs','tests','tools','package.json'])await cp(join(root,item),join(dir,item),{recursive:true});
  const failures=[];
  for(const group of [controls,cases])for(const row of group) {
    try{await run(row,group===controls)}catch(e){failures.push([row[0],e.message.slice(0,520)])}
  }
  assert.deepEqual(failures,[],'every mutation needs its intended diagnostic');
  console.log(cases.length,'targeted defects detected,',controls.length,'benign controls passed');
} finally {
  await browser?.close();
  await rm(dir,{recursive:true,force:true});
}
