/**
 * Small detection exercise, never a score. Each control and seed is a single
 * edit to a disposable copy of the game. Check the expected diagnostic as well
 * as the exit status so broken test setup cannot count as a successful catch.
 */
import {cp,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {serve} from './serve.mjs';
import {launch,contextFor,phone,watchPage} from '../tests/ui.mjs';
import {hit} from '../tests/controls.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=await mkdtemp(join(tmpdir(),'kelpchime-check-'));
const shell=join(dir,'docs');
const cases=[
  ['scope','manifest.webmanifest','"start_url": "./"','"start_url": "/"','package','project-relative identity','start_url must resolve'],
  ['save identity','storage.js',"'kelpchime.keeper'","'kelpchime.keper'",'storage','stable keys','kelpchime.keper'],
  ['upgrade price','game.js','s.money-=price;','s.money+=price;','rules','wallet debits','105 !== 5'],
  ['clock','clock.js','dt*speed*HZ/1000','dt*speed*HZ/2000','rules','real frame cadence','30 !== 60'],
  ['pause','game.js',"if(this.paused||s.mode!=='sail') return;","if(s.mode!=='sail') return;",'rules','pause freezes combat','tick: 230'],
  ['balance','catalog.js','hp:3600','hp:999999','campaign','The Last Peal','perfect route failed'],
  ['tap alignment','board.js','this.dx+x*this.zoom','this.dx+60+x*this.zoom','ui','aim','must hit exactly one site'],
  ['sound control','main.js',"key==='audio'?'muted':data.key","key==='audio'?'music':data.key",'ui','audio','mute did not persist']
];
const controls=[
  ['display copy','catalog.js','The strongest slow wins.','Only the strongest slow applies.','campaign','The Last Peal'],
  ['manifest whitespace','manifest.webmanifest','"scope": "./"','"scope":  "./"','package','project-relative identity'],
  ['palette','style.css','#fa8252','#fa8650','ui','aim'],
  ['comment','main.js','function applyPrefs() {','// Apply preferences\nfunction applyPrefs() {','ui','audio']
];
let browser;
async function probe(file,task) {
  if(file!=='ui'){
    const res=spawnSync(process.execPath,['--test','--test-reporter=spec','--test-name-pattern='+task,'tests/'+file+'.test.mjs'],{cwd:dir,encoding:'utf8',env:{...process.env,NO_COLOR:'1'}});
    if(res.error)throw res.error;
    assert.ok(res.stdout.includes(task),'test not selected: '+task);
    return {pass:res.status===0,message:res.stdout+res.stderr};
  }
  browser??=await launch();
  const {url,server}=await serve(0,shell);
  const ctx=await contextFor(browser,phone);
  try {
    const t=await watchPage(ctx,url,'probe');
    await t.offlineReady();
    if(task==='aim') {
      await t.act('go');await hit(t,0,2);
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
  assert.equal(original.split(from).length,2,'source location changed: '+name);
  await writeFile(path,original.replace(from,to));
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
  for(const c of controls)await run(c,true);
  for(const s of cases)await run(s,false);
  console.log(cases.length,'targeted defects detected,',controls.length,'benign controls passed');
} finally {
  await browser?.close();
  await rm(dir,{recursive:true,force:true});
}
