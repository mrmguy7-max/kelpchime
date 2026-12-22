// Make a private, single-file play copy. The released PWA never uses this
// wrapper. It reads no public keeper and has no worker, install hook or host.
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,extname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {stock,shield,covers} from './tidewatch.mjs';
import {recordedAssets,paintedAssets,mediaFor} from '../docs/media.js';
const later=process.argv.includes('--cradle');
const pilot=process.argv.includes('--lace')||later;
const layered=(later||process.argv.includes('--parts'))&&!process.argv.includes('--earlier');
if(later)globalThis.KELP_LACE=true;
const {opening,keepWatchAsset,oneWatch}=await import('./lace.mjs');
const bundleArt=layered?stock(process.argv.includes('--full')?'full':'parts'):null;
const bank=later?shield((await import('../docs/game.js')).Game):pilot?opening():null;
const root=fileURLToPath(new URL('../docs/',import.meta.url));
// Large directional studies stay outside the campaign's offline pack.
const plates=fileURLToPath(new URL('../study/plates/',import.meta.url));
const data=p=>readFileSync(bundleArt?.files[p]||(p.startsWith('assets/deck-')?plates+p.slice(7):root+p));
const read=p=>data(p).toString('utf8');
const out=resolve(process.argv[2]||'test-results/Kelpchime-v3-Private.html');
if(!out.endsWith('.html')||out.startsWith(root))throw Error('Use a separate private HTML output');
const suffix={'.webp':'image/webp','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const uri=p=>'data:'+suffix[extname(p)]+';base64,'+data(p).toString('base64');
const pack={};
const extra=layered?Object.keys(bundleArt.files).map(p=>p.slice(7)):pilot?readdirSync(plates).filter(x=>/^deck-(ram|dart|lens)\.webp$/.test(x)):[];
for(const path of [...readdirSync(root+'assets',{recursive:true}),...extra].sort()){
 const key='assets/'+path.replaceAll('\\','/');
 if(pilot?!keepWatchAsset(key):key.startsWith('assets/deck-'))continue;
 if(/\.(webp|mp3)$/.test(key))pack[key]=uri(key);
}
const tracks=pilot?[mediaFor(8).track.source]:recordedAssets;
const paintings=pilot?[mediaFor(8).scene.painting]:paintedAssets;
if(Object.keys(pack).filter(file=>file.endsWith('.mp3')).length!==tracks.length)throw Error('Unexpected music in private copy');
if([...tracks,...paintings].some(file=>!pack[file])||Object.keys(pack).filter(file=>file.endsWith('.webp')).length!==28+paintings.length+extra.length+(pilot?0:2))throw Error('Unexpected private asset inventory');
const seen=new Set(),working=new Set(),mods=new Map(),need=new Map();
const deps=/^import\s*\{([^}]+)\}\s*from\s*['"]\.\/([A-Za-z-]+)\.js['"];?/gm;
function visit(name){
 if(working.has(name))throw Error('Circular import '+name);
 if(seen.has(name))return;
 working.add(name);
 let code=read(name+'.js').replace(deps,(_,keys,source)=>{
   visit(source);
   if(!need.has(source))need.set(source,new Set());
   for(const key of keys.split(',').map(x=>x.trim()).filter(Boolean)){
    if(!/^\w+$/.test(key))throw Error('Unsupported import '+key);
    need.get(source).add(key)
   }
   return 'const {'+keys+'}=modules.'+source+';'
 });
 code=code.replace(/^export (?=(?:async )?(?:function|const|class|let) )/gm,'');
 if(/^(?:import|export)\b/m.test(code))throw Error('Unlinked module '+name);
 if(name==='storage')code=code.replaceAll("'kelpchime.","'kelpchime.private-review.");
 if(name==='panels'){
   code=code.replace('export function installView(h) {','function installView(h) {')
     .replace('function installView(h) {', "function installView(h) {\n  if(h.private)return topOfSheet('Private copy','Kelpchime · v3')+'<section class=\"inset rules\"><h3>Ready offline</h3><p>The boards, portraits, effects and music are part of this single file. Keep it together and open it in a browser that can run local HTML.</p><h3>Your chart</h3><p>This preview keeps its own progress if the browser allows it. Open the same file in the same browser to resume. Moving the file may give it separate storage. The installed game stays unchanged.</p><p>Third-party typefaces are licensed under the SIL Open Font License. The license text is included in this file.</p></section>';")
     .replace('Install & offline play','About this private copy')
 }
 if(name==='main')code=code.replace("window.harbor.status().installed?'Offline play':'Install'","'Private copy'");
 if(pilot)code=oneWatch(name,code);
 if(later)code=covers(name,code);
 mods.set(name,code);seen.add(name);working.delete(name)
}
visit('main');
const bundle=["'use strict';","const modules={};",
  "window.harbor={status:()=>({installed:false,private:true,cached:true})};"];
if(pilot)bundle.push('window.KELP_LACE=true;window.KELP_WATCH='+JSON.stringify(bank)+';');
if(bundleArt)bundle.push('window.KELP_CRAFT='+JSON.stringify(bundleArt.data)+';');
for(const [name,code] of mods){
  bundle.push('modules.'+name+'=(()=>{\n'+code+'\nreturn {'+[...need.get(name)||[]].join(',')+'};\n})();')
}
const program=bundle.join('\n');
new Script(program);
if(!program.includes(later?'kelpchime.shield-review.v3.keeper':pilot?'kelpchime.lace-watch.v3.keeper':'kelpchime.private-review.v3.keeper')||pilot&&program.includes('kelpchime.private-review.')||program.includes("'kelpchime.v3.")||
   program.includes('serviceWorker.register')||program.includes('navigator.sendBeacon'))throw Error('Preview scope leak');
const css=read('style.css').replace(/url\(\.\/(assets\/[^)]+)\)/g,(_,file)=>'url('+uri(file)+')');
const licenses=['dm-sans','fraunces'].map(font=>read('assets/'+font+'-LICENSE.txt')).join('\n');
const app='(()=>{\nwindow.KELP_PACK='+JSON.stringify(pack)+';\n'+program+'\n})();';
const html=read('index.html').replace('Defend the bell towers of the Shore, Surface, Reef and Abyss.',later?'Play Shield wall in Lace Reef.':pilot?'Play the Lantern parade in Lace Reef.':'Defend the bell towers of the Shore, Surface, Reef and Abyss.').replace(/<title>[^<]*<\/title>/,pilot?'<title>Kelpchime · Lace Reef</title>':'<title>Kelpchime · Private v3</title>')
 .replace('<meta charset="utf-8">','<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src data:; img-src data:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">')
 .replace(/^\s*<(?:link|script) [^\n]+/gm,'')
 .replace('</head>',()=>'<link rel="icon" href="'+uri('assets/icon-192.png')+'">\n<style>'+css+'</style>\n</head>')
 .replace('>Tower Defense<',pilot?'>Lace Reef · Private watch<':'>Private v3<')
 .replace('</body>',()=>'<script>'+app.replaceAll(/<\/script/gi,'<\\/script')+'</script>\n<script type="text/plain" id="font-licenses">'+licenses+'</script>\n</body>');
if(/<(?:script|link)\s+[^>]*?(?:src|href)="(?!data:)/.test(html))throw Error('External reference in page');
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,html,{flag:'w'});
console.log(out,Buffer.byteLength(html),'bytes',mods.size,'linked modules',Object.keys(pack).length,'embedded game assets');
console.log(createHash('sha256').update(html).digest('hex'));
