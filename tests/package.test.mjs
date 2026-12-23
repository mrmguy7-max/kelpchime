import test from 'node:test';
import {recordedAssets,paintedAssets} from '../docs/media.js';
import {nonAudioLimit,verifyNonAudioSize,coreLimit,isCoreAsset,verifyCoreSize} from '../tools/offline-budget.mjs';
import {strongArt,originalTracks} from './late-art-manifest.mjs';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const docs=fileURLToPath(new URL('../docs/',import.meta.url));
const asset=name=>readFile(join(docs,name));
const source=async name=>String(await asset(name));
const digest=data=>createHash('sha256').update(data).digest('hex');
const manifest=JSON.parse(await source('manifest.webmanifest'));
test('project-relative identity and launch, explicit standalone display and local icons',async()=>{
  for(const key of ['id','scope','start_url']) {
    assert.equal(manifest[key],'./',key+' must resolve to this Pages project');
    assert.equal(new URL(manifest[key],'https://host.invalid/a/game/manifest.webmanifest').pathname,'/a/game/');
  }
  assert.equal(manifest.display,'standalone');
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
  assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose==='any'));
  assert.ok(manifest.icons.some(i=>i.sizes==='192x192'&&i.purpose==='any'));
  for(const icon of [...manifest.icons,{src:'./assets/apple-touch.png',sizes:'180x180'}]) {
    assert.ok(icon.src.startsWith('./assets/'));
    const png=await asset(icon.src);
    assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
  }
  const html=await source('index.html'),setup=await source('install.js');
  assert.ok(html.includes('href="./manifest.webmanifest"'));
  assert.ok(html.includes('href="./assets/apple-touch.png"'));
  assert.match(setup,/register\(\s*(['"])\.\/sw\.js\1,\s*\{\s*scope:\s*(['"])\.\/\2/);
});
test('the offline non-audio limit accepts the last whole byte at 10.10 MiB and rejects the next byte',()=>{
  assert.equal(nonAudioLimit,10590617);
  assert.equal(verifyNonAudioSize(nonAudioLimit),nonAudioLimit);
  assert.throws(()=>verifyNonAudioSize(nonAudioLimit+1),/10\.10 MiB limit/);
});
test('the independent offline core gate rejects its boundary while retaining the full shell cap',()=>{
  assert.equal(coreLimit,731136);
  assert.equal(verifyCoreSize(coreLimit-1),coreLimit-1);
  assert.throws(()=>verifyCoreSize(coreLimit),/below 714 KiB/);
  assert.throws(()=>verifyCoreSize(coreLimit+1),/below 714 KiB/);
});
test('every local runtime file is integrity-pinned, routes are relative and no remote code loads',async()=>{
  const sw=await source('sw.js');
  const table=JSON.parse(sw.match(/const SHELL=(\{[\s\S]+?\n\});/)[1]);
  const ls=(await readdir(docs,{recursive:true,withFileTypes:true})).filter(v=>v.isFile())
    .map(f=>join(f.parentPath,f.name).slice(docs.length).replaceAll('\\','/'))
    .filter(path=>!['.nojekyll','sw.js'].includes(path)).sort();
  assert.deepEqual(Object.keys(table),ls);
  let size=0,core=0,audio=0;
  for(const file of ls) {
    const data=await asset(file);size+=data.length;
    if(isCoreAsset(file))core+=data.length;
    if(file.endsWith('.mp3')){
      audio+=data.length;
      assert.ok(data.length<=1664*1024,'song exceeds 1.625 MiB budget '+file)
    }
    assert.equal(createHash('sha256').update(data).digest('base64'),table[file],file);
    if(/\.(css|html|js)$/.test(file)) {
      const text=String(data);
      assert.doesNotMatch(text,/https?:\/\//);
      assert.doesNotMatch(text,/(?:href|src)=["']\//);
      for(const [,path] of text.matchAll(/(?:from ['"]|(?:href|src)=["']|url\(\s*['"]?)(\.\/[\w.-]+(?:\/[\w.-]+)*)/g)){
        assert.ok(table[path.slice(2)],'missing dependency '+path);
      }
    }
  }
  verifyCoreSize(core);
  // Preserve the original 13 MiB denominator for four scores, and account
  // explicitly for each additional unique recording. No unbound media.
  const songs=ls.filter(p=>p.endsWith('.mp3'));
  assert.deepEqual(songs,[...recordedAssets].sort());
  assert.equal(new Set(songs.map(song=>table[song])).size,songs.length);
  verifyNonAudioSize(size-audio);
  assert.ok(size<13*1024*1024+(songs.length-4)*1664*1024,'offline budget exceeded');
  assert.equal(ls.filter(p=>/^assets\/music[0-3]\.mp3$/.test(p)).length,4);
  assert.equal(ls.filter(p=>/^assets\/guide\//.test(p)).length,30);
  assert.deepEqual(ls.filter(p=>/^assets\/late\//.test(p)),Object.keys(strongArt).filter(p=>p.includes('/late/')));
  for(const [f,[,,hash]]of Object.entries(strongArt))assert.equal(digest(await asset(f)),hash,'approved art '+f);
  assert.deepEqual(Object.keys(originalTracks),songs);
  for(const [f,hash]of Object.entries(originalTracks))assert.equal(digest(await asset(f)),hash,'unchanged song '+f);
  const paintings=ls.filter(p=>/^assets\/boards\//.test(p)).sort();
  assert.deepEqual(paintings,[...paintedAssets].sort());
  assert.equal(paintings.length,24,'one offline current painting per island');
  if(ls.includes('assets/boards/twin-inlets-cove.webp'))
    assert.equal(digest(await asset('assets/boards/twin-inlets-cove.webp')),'50ea197905280ec049eb1477bb28bdb80abba1e9dae6c97c865dda4d34ecaab5');
  for(const file of recordedAssets)assert.ok(ls.includes(file),file);
  for(const [id,hash] of [
   [0,'e7fc9a42e6f252473ac703d9b14a1e8b0f29cfbd7f30eecf7b2e6d275aae5223'],
   [1,'34e8b69ec55c026a478519916a0ebdb7bfb36baa90d55fa55090b125e1bc9b6f'],
   [2,'bdf47213620878398f7d728395de9f4e2b0b3fcb5aba6f9b22bbb0bf4ec2345c'],
   [3,'f79ccceece7ba8a4fc3db348e2e952e3a7282e959eddbc546008d6c538b69e78'],
   [4,'ee3b5c3f6078a94ccbf87fce6b1f9669d9405e64a03f4acb3dcfdb55362084b7'],
   [5,'52846c29f9f1fc1f7c344ac431f249294bfb91e48d52ac0dad8edf4de59261c2'],
   [6,'619670d7b43868c5c5e0f171b8d9eaf176a28df9981a6c9b08faec930391aa8c'],
   [7,'7b62c915b129b8979424f8748c0c40b36df7e95e1fafeab76ef22ac57512c33d'],
   [8,'a1331227c6ee0decee70f62455c3a2e9fc87f1878eae0658351a3aa39637a568'],
   [9,'773cb80c676e4e3782dc49a800830ebace7d2a00bfccef0d389fe7ded2dbfa1d'],
   [10,'9c7d206ad69ff0d69fca8d9a3364348787ea32334786a941d9fec4d1cc064f18'],
   [11,'21a150f826c9bb837c0cb27f26ccdaf7e13692465140de4e6bb547a8d418493c'],
   [12,'b3bb130f6a221809109fe9f136d5093e6a40fba3ca2bf3a663f0df7f224f851e'],
   [13,'378ac0c7e7c0f01b24870d54c59382129a88aeb085187d192901320dda1de464'],
   [14,'dac30221a97cdae34334c4177f75b155b217495ed25d294bd7d54bb2b3f65e70'],
   [15,'465695c3d224a65064c89fa69f1ae530ca61711746a4bbf587153025604ef43d'],
   [16,'8124d06bae202c92c0391b71dd72c2ebab15e3eb7773de125c73113fb0db386a'],
   [17,'4dd9fe1fa8ca9c9fb879b3c9c4ab8f9e2dd5a8b2d80b5bdc800d796e01b2bb3b'],
   [18,'bc9ee17354ac10dee2515f1ec8ccef9bd60772446dc9326596c9e615e9adf490'],
   [19,'b6bb68e2a2e5f25b5ca1554fcc65279f4093ce4013d09fa7e4de09a7e6c8b708'],
   [20,'c2d0d508dcf840dda51622ab3c392203768ddece2ae0e56a6629d4184075d10b'],
   [21,'f16eb5eb68e6fd7b48decd63a0cb7467b1073fc0a952d09e33b619bf6178e5c4'],
   [22,'1b978042119a024b824784a3987272fdf2838efd4418444274e07fdcb8e1b44f'],
   [23,'878fb9a1da0daab68713afca85415c04884ba17831de793b28ef009fe45fe3eb']
  ]){
    const path='assets/boards/'+id+'.webp';
    if(ls.includes(path))assert.equal(digest(await asset(path)),hash,'unchanged art for remaining interim island '+id);
  }
  console.log(core,'bytes of application, fonts and icons,',size,'bytes including sound and art,',audio,'bytes for',songs.length,'recordings');
});
