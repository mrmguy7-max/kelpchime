// A queue describes a threat, not merely a title or health factor. A familiar
// same-position opening across tiers is intentional; relocating or repeating
// precisely the same entire spawn schedule doesn't count as a new wave.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export const modes=['classic','surge','tempest'];
const script=(w,timing=true)=>w?.queue.map(q=>q.kind+':'+q.lane+(timing?':'+q.tick:'')).join('|');
export function auditDiversity(levels,levelFor){
 const repeats=[],thin=[],shared=[0,0];
 for(const l of levels){
  const courses=modes.map(mode=>levelFor(l.id,mode,3));
  for(const [tier,course] of courses.entries()){
   const memo=new Map(),prior=courses.slice(0,tier).map(c=>({id:modes[courses.indexOf(c)],waves:c.waves,index:new Map(c.waves.map((w,i)=>[script(w),i]))}));
   const lower=courses[tier-1],mode=modes[tier];
   if(lower){
    const shapes=new Set(lower.waves.map(w=>script(w,false))),count=course.waves.slice(lower.waves.length).filter(w=>!shapes.has(script(w,false))).length;
    if(count<6)thin.push({id:l.id,map:l.name,mode,differentThreats:count});
   }
   for(const [i,w] of course.waves.entries()){
    const signature=script(w),here={id:l.id,map:l.name,mode,wave:i+1};
    if(memo.has(signature))repeats.push({...here,repeatsMode:mode,repeatsWave:memo.get(signature)+1});
    else memo.set(signature,i);
    for(const prev of prior){
     if(signature===script(prev.waves[i])){if(prev.id===modes[tier-1])shared[tier-1]++;continue}
     if(prev.index.has(signature))repeats.push({...here,repeatsMode:prev.id,repeatsWave:prev.index.get(signature)+1});
    }
   }
  }
 }
 return {repeats,thin,identicalSamePositionSharedFromLowerTier:shared};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2),root=resolve(args.find(x=>!x.startsWith('--'))||'docs');
 const {levels,levelFor}=await import(pathToFileURL(resolve(root,'levels.js')));
 const found=auditDiversity(levels,levelFor);
 console.log(JSON.stringify(found,null,2));
 if(!args.includes('--report-only')&&(found.repeats.length||found.thin.length))process.exitCode=1;
}
