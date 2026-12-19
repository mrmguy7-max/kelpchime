import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const docs=fileURLToPath(new URL('../docs/',import.meta.url));
const asset=name=>readFile(join(docs,name));
const source=async name=>String(await asset(name));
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
  assert.ok(setup.includes("register('./sw.js',{scope:'./'"));
});
test('every local runtime file is integrity-pinned, routes are relative and no remote code loads',async()=>{
  const sw=await source('sw.js');
  const table=JSON.parse(sw.match(/const SHELL=(\{[\s\S]+?\n\});/)[1]);
  const ls=(await readdir(docs,{recursive:true,withFileTypes:true})).filter(v=>v.isFile())
    .map(f=>join(f.parentPath,f.name).slice(docs.length).replaceAll('\\','/'))
    .filter(path=>!['.nojekyll','sw.js'].includes(path)).sort();
  assert.deepEqual(Object.keys(table),ls);
  let size=0;
  for(const file of ls) {
    const data=await asset(file);size+=data.length;
    assert.equal(createHash('sha256').update(data).digest('base64'),table[file],file);
    if(/\.(css|html|js)$/.test(file)) {
      const text=String(data);
      assert.doesNotMatch(text,/https?:\/\//);
      assert.doesNotMatch(text,/(?:href|src)=["']\//);
      for(const [,path] of text.matchAll(/(?:from ['"]|(?:href|src)=["']|url\()(\.\/[\w.-]+(?:\/[\w.-]+)*)/g)){
        assert.ok(table[path.slice(2)],'missing dependency '+path);
      }
    }
  }
  assert.ok(size<512*1024,'asset budget over 512 KiB');
});
