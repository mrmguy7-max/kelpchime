import {minify} from 'terser';

const illustration=new Set(['anchor-geometry.js','anchor-engine-bridge.js','anchor-draft.js','loom-atlas.js','loom-atlas-codec.js','loom-atlas-data.js','loom-board.js','loom-controller.js','loom-custody.js','loom-experiment.js','wake.js','moorings.js','terrain.js','mechanisms.js','poster.js','sprites.js','ink.js','artwork.js','survey.js','loom-preview.js','panels.js','main.js','board.js','storage.js','tactics.js','controls.js','trophy-stage.private.js','trophy-projection.private.js','master-watch.js','master-slots.js','master-editor.js','trophy-reward.private.js','trophy-challenge.private.js','chart.js','keel-custody.js','late-art.js','map-registration.js','levels.js','picker.js','ports.js','tower-drawer.js','game.js','rig.js','bosses.js','scores.js','chimes.js','sound.js','swim.js','map-layout.js','routes.js','navigation.js','islands.js','install.js','media.js','keel.js','catalog.js','additions.js','icons.js','practice.js','scripts.js','twin-cove.js','clock.js']);
// Keep behavior, properties and exports. Save modest headroom on bounded
// modules without unsafe assumptions or changing the main combat pack.
const compact=new Set(['wake.js','moorings.js','terrain.js','poster.js','storage.js','panels.js']);
// Explicit first-pass eligibility for the standard safe transform.
const standardCompact=new Set(['anchor-geometry.js','anchor-engine-bridge.js','anchor-draft.js','loom-atlas.js','loom-atlas-codec.js','loom-atlas-data.js','loom-board.js','loom-controller.js','loom-custody.js','loom-experiment.js','additions.js','icons.js','practice.js','scripts.js','twin-cove.js','clock.js','main.js','board.js','controls.js','mechanisms.js','master-editor.js','chart.js','rig.js','late-art.js','ports.js','trophy-projection.private.js','install.js','sprites.js','sound.js','artwork.js','chimes.js','ink.js','picker.js','master-slots.js','trophy-stage.private.js','master-watch.js','loom-preview.js','media.js','trophy-challenge.private.js','routes.js']);

export async function packRuntimeSource(file,original){
 const compress=standardCompact.has(file)?{passes:1,unsafe:false}:compact.has(file)?{defaults:false,booleans:true,conditionals:true,dead_code:true,evaluate:true,join_vars:true,sequences:12,comparisons:true}:false;
 const r=await minify(original,{module:true,compress,mangle:illustration.has(file)?{toplevel:true,reserved:file==='main.js'?['applyPrefs','key','data','consumeRelease']:file==='board.js'?['x','y']:file==='storage.js'?['s']:file==='tactics.js'?['m','t','index','e']:file==='game.js'?['s','price','award','interest','kind','branch','t']:file==='rig.js'?['point','p']:file==='clock.js'?['delay']:[]}:false,
   format:{comments:/@license|@preserve|copyright|^!/i}});
 if(!r.code)throw Error('Empty runtime output: '+file);
 // Do not spend every offline module's bytes on an identical provenance
 // banner. Editable originals still live in runtime-source and --check
 // requires deterministic regeneration from them.
 const final=await minify(r.code,{module:true,mangle:false,compress:{passes:1,unsafe:false},
  format:{comments:/@license|@preserve|copyright|^!/i}});
 if(!final.code)throw Error('Empty second-pass runtime output: '+file);
 return final.code+'\n';
}
