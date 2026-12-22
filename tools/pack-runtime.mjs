// Keep editable sources outside the offline shell. Preserve operators,
// control flow, exports and every art/audio file. Only the audited illustration
// modules get lexical symbol shortening; property/method names never change.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {minify} from 'terser';

const source=new URL('../runtime-source/',import.meta.url), output=new URL('../docs/',import.meta.url);
const illustration=new Set(['wake.js','moorings.js','terrain.js','mechanisms.js','poster.js','sprites.js','ink.js','artwork.js','survey.js','loom-preview.js']);
let saved=0;
for(const file of (await readdir(source)).sort()){
 if(!/^[a-z][\w-]*(?:\.private)?\.js$/.test(file))throw Error('Unexpected runtime source: '+file);
 const original=await readFile(new URL(file,source),'utf8'),where=new URL(file,output);
 const r=await minify(original,{module:true,compress:false,mangle:illustration.has(file)?{toplevel:true}:false,
   format:{comments:/@license|@preserve|copyright|^!/i}});
 if(!r.code)throw Error('Empty runtime output: '+file);
 const bytes='// Generated from runtime-source/'+file+' by npm run pack:runtime.\n'+r.code+'\n';
 saved+=Buffer.byteLength(original)-Buffer.byteLength(bytes);
 if(process.argv.includes('--check')){
  if(await readFile(where,'utf8')!==bytes)throw Error('Stale runtime shell: '+file);
 }else await writeFile(where,bytes);
}
console.log('Deterministic runtime pack saved '+saved+' bytes');
