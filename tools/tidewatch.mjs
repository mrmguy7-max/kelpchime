// Assemble the review from a paid, fully replayable Classic intermission.
// The private branch reads neither the live chart nor the other review.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
export function stock(backend='parts'){
 const items=backend==='full'?['drum','dart','full0','full4','full5']:['drum','dart','ram'];
 const files={},rows={};
 let decoded=0;
 for(const item of items){
   const path='assets/seawork-'+item+'.webp';
   const folder=item.startsWith('full')?'../test-results/hardware/':'../study/cradle/';
   const file=new URL(folder+'seawork-'+item+'.webp',import.meta.url);
   const meta=JSON.parse(readFileSync(new URL(folder+'seawork-'+item+'.json',import.meta.url),'utf8'));
   decoded+=meta.width*meta.height*4;
   for(const [key,list] of Object.entries(meta.rows)){
     if(rows[key])throw Error('Duplicate part '+key);
     rows[key]=list.map(q=>q?[Object.keys(files).length,...q]:null);
     for(const p of list)if(p){
        assert(p[2]<192&&p[3]<176&&p.length>=10&&(p.length-4)%6===0);
        for(let j=4;j<p.length;j+=6){
           const [x,y,w,h,dx,dy]=p.slice(j,j+6);
           assert(w>0&&h>0&&dx>=0&&dy>=0&&dx+w<=p[2]&&dy+h<=p[3]&&x+w<meta.width&&y+h<meta.height)
        }
     }
   }
   files[path]=file;
 }
 return {files,data:{files:Object.keys(files),rows,decoded,backend}}
}
export function shield(Game){
 const g=new Game(8,undefined,'classic',{layout:null});
 assert(g.level.reefTrial);
 let queue=[];
 for(const [i,type,b] of [[3,'dart',1],[0,'ram',0],[2,'ram',1],[4,'dart',0]]){
   queue.push(()=>g.build(i,type),()=>g.upgrade(i),()=>g.upgrade(i,b),()=>g.upgrade(i,b));
 }
 for(let n=1;n<=14;n++){
    while(queue.length&&queue[0]())queue.shift();
    assert(g.start());let ticks=0;
    while(g.s.mode==='sail'){g.step();assert(++ticks<1800)}
    assert.deepEqual([g.s.wave,g.s.mode,g.s.life,g.s.uses],[n,'plan',6,0]);
 }
 assert.equal(queue.length,0);
 assert.deepEqual([g.s.money,g.refund(3)],[220,228]);
 // Redeploy off the inner gold point to give the right channel a specialist.
 assert(g.sell(3));assert(g.build(3,'ram'));assert(g.build(1,'dart'));
 assert(g.build(5,'dart'));assert(g.upgrade(5));
 assert.deepEqual([g.wave.name,g.s.money,g.s.life],['Shield wall',233,6]);
 assert.deepEqual(g.s.towers.map(t=>t?t.type+t.grade:null),
   ['ram4','dart0','ram5','ram0','dart4','dart1',null,null,null,null]);
 assert(Game.restore(g.s));
 return g.s
}
export function covers(name,src){
 if(name==='storage')return src.replaceAll("'kelpchime.lace-watch.","'kelpchime.shield-review.");
 // Earlier copy has a single-wave exit. Reuse that boundary, replacing
 // only the review wrapper's start, end and scene-specific language.
 if(name==='main'||name==='board'){
   src=src.replaceAll('wave>2','wave>14').replaceAll('wave!==2','wave!==14');
   if(name==='main'){
     const old="n+' of '+game.level.waves[2].queue.length+' stopped";
     if(!src.includes(old))throw Error('Missing watch-end count');
     // Jellypods release more swimmers. Report actual stops and escapes.
     src=src.replace(old,"n+' stopped · '+s.leaks.length+' escaped")
       .replaceAll('page=3;','page=0;')
       .replaceAll('original three towers','original six towers');
   }
 }
 if(name==='main'||name==='panels'){
   src=src.replaceAll('Lantern parade','Shield wall').replaceAll('Wave 3','Wave 15')
     .replaceAll('two waves','fourteen waves').replaceAll('three towers','six towers')
     .replaceAll('184 shells','233 shells');
 }
 return src
}
