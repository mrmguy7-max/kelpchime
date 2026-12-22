// Print a small set of audited runtime modules compactly, without optimizing
// their expressions or renaming symbols. The editable sources are outside the
// offline tree. All code remains ES modules; asset and audio bytes are untouched.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {minify} from 'terser';

const source=new URL('../runtime-source/',import.meta.url), output=new URL('../docs/',import.meta.url);
let saved=0;
for(const file of (await readdir(source)).sort()){
 if(!/^[a-z][\w-]*(?:\.private)?\.js$/.test(file))throw Error('Unexpected runtime source: '+file);
 const original=await readFile(new URL(file,source),'utf8'),where=new URL(file,output);
 const r=await minify(original,{module:true,compress:false,mangle:false,
   format:{comments:/@license|@preserve|copyright|^!/i}});
 if(!r.code)throw Error('Empty runtime output: '+file);
 const bytes='// Generated from runtime-source/'+file+' by npm run pack:runtime.\n'+r.code+'\n';
 saved+=Buffer.byteLength(original)-Buffer.byteLength(bytes);
 if(process.argv.includes('--check')){
  if(await readFile(where,'utf8')!==bytes)throw Error('Stale runtime shell: '+file);
 }else await writeFile(where,bytes);
}
console.log('Formatting-only runtime pack saved '+saved+' bytes');
