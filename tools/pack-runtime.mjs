// Keep editable sources outside the offline shell. Use pinned Terser with
// conservative transforms; do not rename properties or change art and audio.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {packRuntimeSource} from './runtime-codec.mjs';
import {packCoast} from './pack-coast.mjs';
import {compactCss} from './min-css.mjs';
const check=process.argv.includes('--check');
await packCoast(check);
for(const file of ['style.css','tower-drawer.css','trophy-stage.private.css']){
 const before=await readFile(new URL('../shell-source/'+file,import.meta.url),'utf8');
 const out=new URL('../docs/'+file,import.meta.url),after=compactCss(before);
 if(check){if(await readFile(out,'utf8')!==after)throw Error('Stale stylesheet: '+file)}
 else await writeFile(out,after)
}

const source=new URL('../runtime-source/',import.meta.url), output=new URL('../docs/',import.meta.url);
let saved=0;
for(const file of (await readdir(source)).sort()){
 if(!/^[a-z][\w-]*(?:\.private)?\.js$/.test(file))throw Error('Unexpected runtime source: '+file);
 const original=await readFile(new URL(file,source),'utf8'),where=new URL(file,output);
 const bytes=await packRuntimeSource(file,original);
 saved+=Buffer.byteLength(original)-Buffer.byteLength(bytes);
 if(check){
  if(await readFile(where,'utf8')!==bytes)throw Error('Stale runtime shell: '+file);
 }else await writeFile(where,bytes);
}
console.log('Deterministic runtime pack saved '+saved+' bytes');
