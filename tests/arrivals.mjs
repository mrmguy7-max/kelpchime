// Isolated local phone review. Wait for real enemies to reach an exit.
// No movement, render, timing, health, targeting or hit-test changes. Read
// the finished game canvas at CSS pixel density, never draw annotations on it.
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {serve} from '../tools/serve.mjs';
import {levels} from '../docs/levels.js';
import {runKey} from '../docs/storage.js';
import {record as capture} from './traffic.mjs';
import {checkpoint} from './scenario.mjs';
import {launch,contextFor,watchPage,phone} from './ui.mjs';
const folder='test-results/arrivals-'+(process.env.KELP_ROUND||'check');
mkdirSync(folder,{recursive:true});
const request=process.argv.slice(2);
const board=await serve(0,process.env.KELP_WEB),b=await launch();
const audit=[],size=process.env.KELP_SIZE?.split('x').map(Number),profile=size?{width:size[0],height:size[1]}:phone;
async function instrument(p,lane){
 await p.evaluate(async ({lane,filmOnly,pixels})=>{
   const {Board}=await import('./board.js'),{SwimLayer}=await import('./swim.js');
   const sample=SwimLayer.prototype.sample,draw=Board.prototype.draw;
   const canvas=document.querySelector('#board'),traces=[],saved=new Map();
   window.arrivals={traces,saved,done:false,path:[],faces:[]};
   let frame=[],last=null,firstId=null;
   SwimLayer.prototype.sample=function(id,alpha){
     const result=Reflect.apply(sample,this,[id,alpha]);
     if(result)frame.push({id,lane:this.history.get(id).lane,x:result.x,y:result.y,d:result.d});
     return result
   };
   const snap=(name,game,s,head,more={})=>{
     if(saved.has(name))return;
     if(filmOnly)saved.set(name,null);
     else{
     const out=document.createElement('canvas');
     out.width=canvas.width;out.height=canvas.height;
     out.getContext('2d').drawImage(canvas,0,0);
     saved.set(name,out);
     }
     traces.push({name,tick:s.tick,life:s.life,leaks:s.leaks.length,lane:head?.lane,swimmer:head?.id,
       x:head?.x,y:head?.y,remaining:head?game.level.routes[head.lane].length-head.d:null,
       crowd:frame.length,...more})
   };
   Board.prototype.draw=function(...args){
     frame=[];const result=Reflect.apply(draw,this,args);
     const {game}=this,s=game.s;
     if(arrivals.done||s.mode!=='sail'&&s.mode!=='lost'&&!last)return result;
     const length=q=>game.level.routes[q.lane].length;
     const ordered=frame.filter(q=>lane===null||q.lane===lane).sort((a,b)=>length(a)-a.d-(length(b)-b.d));
     if(firstId===null&&ordered.length&&length(ordered[0])-ordered[0].d<110)firstId=ordered[0].id;
     const head=(firstId===null?ordered[0]:ordered.find(q=>q.id===firstId));
     if(head){
       const left=length(head)-head.d;arrivals.left=left;
       if(head.d/length(head)>.32)snap('turn',game,s,head);
       if(head.d/length(head)>.61)snap('busy',game,s,head);
       if(left<115)arrivals.path.push({tick:s.tick,id:head.id,x:head.x,y:head.y,remaining:left});
       for(const n of [94,67,53,43,35,27,19,12,6])if(left<n)snap(String(n),game,s,head);
       // Independent ports can leak at different times. A hit at the other
       // destination must not invalidate the remaining approach samples.
       if(pixels&&left<75&&s.life>0&&!this.effects.some(e=>e.kind==='leak'&&e.port?.lanes.includes(head.lane))){
         const gate=this.ports?.find(p=>p.lanes.includes(head.lane));
         if(gate){
           const b=this.base.getContext('2d'),m=b.getTransform();
           const x=Math.round(m.e+m.a*(gate.x-4*gate.sx)),y=Math.round(m.f+m.d*(gate.y-11*gate.sy));
           const box=[x,y,Math.round(8*m.a*gate.sx),Math.round(6*m.d*gate.sy)];
           const u=b.getImageData(...box).data,v=this.ctx.getImageData(...box).data;
           let changed=0;
           for(let i=0;i<u.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(u[i+k]-v[i+k])))>6)changed++;
           let past=0,outer=0;
           if(game.level.id===22&&left<24){
             // Include the stone immediately behind the outer jamb and
             // every pixel of the aspect-ratio margin. At 390px the
             // margin can be absent. At 320px it reveals the old bug.
             const side=head.lane?-1:1,edge=m.e+(gate.x+side*29)*m.a;
             const a=side<0?0:Math.ceil(edge),z=side<0?Math.floor(edge):this.base.width;
             if(z>a){
               const area=[a,Math.floor(m.f+m.d*(gate.y-13)),z-a,Math.floor(m.d*26)];
               const u=b.getImageData(...area).data,v=this.ctx.getImageData(...area).data;
               for(let i=0;i<u.length;i+=4)if(Math.max(Math.abs(u[i]-v[i]),Math.abs(u[i+1]-v[i+1]),Math.abs(u[i+2]-v[i+2]))>8)past++;
               outer=u.length/4;
             }
           }
           arrivals.faces.push({left,changed,area:u.length/4,past,outer})
         }
       }
       last={...head,left,life:s.life};
     }else if(firstId!==null&&last?.id===firstId&&last.left<35&&last.life>s.life){
       const contacts=this.effects.filter(e=>e.kind==='leak'&&e.port?.lanes.includes(last.lane));
       snap('leak',game,s,last,{sourceLife:last.life,ended:s.mode,contact:contacts.length,
          visible:contacts.some(e=>e.age<e.ttl),motion:this.motion});
       arrivals.done=true
     }
     return result
   }
 },{lane,filmOnly:!!process.env.KELP_FILM_ONLY,pixels:!!process.env.KELP_PIXEL})
}
async function run(spec){
 const [idStr,waveStr,lanestr,variant]=spec.split('-');
 const id=Number(idStr),wave=Number(waveStr)||1,lane=lanestr==='x'||!lanestr?null:Number(lanestr),l=levels[id];
 const c=await contextFor(b,profile,true);
 const t=await watchPage(c,board.url,'arrival-'+spec),p=t.p;
 try{
  await t.offlineReady();await c.setOffline(true);await t.unlock(id);await t.offlineReady();
  if(wave>1){
    const {state}=checkpoint(id,wave,'classic',null,false);
    await p.evaluate(([key,state])=>localStorage.setItem(key,JSON.stringify({schema:state.layout?4:3,state})),[runKey(id),state]);
    await p.reload();await t.ready();await t.offlineReady()
  }
  if(process.env.KELP_REDUCED||process.env.KELP_CONTRAST){
    await t.act('settings');
    for(const [key,value] of [['muted',false],['reduced',!!process.env.KELP_REDUCED],['contrast',!!process.env.KELP_CONTRAST]]){
      const btn=t.button('toggle','[data-key="'+key+'"]');
      if((await btn.getAttribute('aria-checked'))!==String(value))await btn.tap();
      assert.equal(await btn.getAttribute('aria-checked'),String(value));
    }
    await t.act('dismiss');
  }
  await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});await t.button('start').waitFor();
  assert.equal(await p.locator('#hud h2').innerText(),l.name);assert.equal((await t.state(id)).wave,wave-1);
  if(wave>1)for(const [i,unit] of (await t.state(id)).towers.entries())if(unit)await t.issue(['sell',i]);
  if(id===21&&wave===2){
    await t.issue(['build',6,'dart']);await t.issue(['upgrade',6]);
    // A real sale, rebuild and inspection of the risky lower-right emplacement.
    await t.issue(['build',9,'bomb']);await t.site(10);await t.act('cancel');
    await t.issue(['sell',9]);assert.equal((await t.state(id)).towers[9],null);
    if(variant){
      await t.issue(['build',9,variant]);await t.issue(['upgrade',9]);await t.issue(['upgrade',9,0]);
      assert.ok((await t.state(id)).towers[9].grade>=2)
    }
    await p.screenshot({path:folder+'/'+spec+'-plan.png',scale:'css'})
  }
  await t.speed(Number(process.env.KELP_SPEED||2));
  const money=await t.money(),life=await t.life();
  if(process.env.KELP_REDUCED||process.env.KELP_CONTRAST){
    const prefs=(await t.log()).prefs;
    assert.ok(prefs.muted);assert.equal(prefs.reduced,!!process.env.KELP_REDUCED);assert.equal(prefs.contrast,!!process.env.KELP_CONTRAST);
  }
  await instrument(p,lane);
  await t.act('start');
  if(await t.panel('empty').isVisible())await t.act('launch');
  await t.button('ring').waitFor();
  if(process.env.KELP_RING){
     await p.waitForFunction(()=>window.arrivals?.left>0,null,{timeout:12000});await t.act('ring');
     await p.waitForTimeout(115);
     await p.screenshot({path:folder+'/'+spec+'-ring-full.png',scale:'css'});
     assert.equal(await t.life(),life)
  }
  let film;
  if(process.env.KELP_CAPTURE){
    await p.waitForFunction(()=>arrivals.left<290,null,{timeout:60000});
    film=await capture(c,p,id,'-arrival-'+process.env.KELP_ROUND+'-'+spec)
  }
  await p.waitForFunction(()=>arrivals.done||document.querySelector('#sheet[open][data-panel="report"], #battle:not([hidden]) button[data-do="start"]'),null,{timeout:70000});
  if(film){await p.waitForTimeout(940);await film()}
  else await p.screenshot({path:folder+'/'+spec+'-breach-full.png',scale:'css'});
  const info=await p.evaluate(()=>({path:arrivals.path,faces:arrivals.faces,traces:arrivals.traces,done:arrivals.done,keys:[...arrivals.saved.keys()]}));
  if(!process.env.KELP_FILM_ONLY)for(const k of info.keys){
   const raw=await p.evaluate(k=>arrivals.saved.get(k).toDataURL().split(',')[1],k);
   writeFileSync(folder+'/'+spec+'-'+k+'.png',Buffer.from(raw,'base64'))
  }
  const last=info.traces.at(-1);
  const record={id,name:l.name,spec,profile,money,life,wave,prefs:(await t.log()).prefs,...info};
  if(process.env.KELP_REDUCED){assert.equal(last.motion,false);assert.ok(record.prefs.muted&&record.prefs.reduced)}
  assert.equal(last.contact,1);assert.equal(last.visible,true);
  writeFileSync(folder+'/'+spec+'.json',JSON.stringify(record,null,2)+'\n');
  assert.ok(info.done&&last.name==='leak'&&last.life<last.sourceLife&&last.remaining<35,spec+' '+JSON.stringify(last));
  if(process.env.KELP_PIXEL){
    const changed=Math.max(...info.faces.map(f=>f.changed));
    console.log('Foreground audit',spec,info.faces.length,'frames, worst visible changes at bronze core',changed,'active contacts',last.contact);
    assert.ok(info.faces.length>0);
    if(id===22){
      const outer=info.faces.filter(f=>f.outer);
      assert.ok(outer.length>0);
      const worst=Math.max(...outer.map(f=>f.past));
      console.log('Beyond side return',outer.length,'frames, worst',worst);
      if(process.env.KELP_PEEK)assert.ok(worst>0,'known edge leak was not detected');
      else assert.equal(worst,0,'a swimmer reappeared past the outer wall');
    }
    if(process.env.KELP_NEGATIVE)assert.ok(changed>0,'the old paint-order defect escaped detection');
    else assert.equal(changed,0,'swimmer drew over a solid bronze bell');
    assert.equal(last.contact,1);assert.equal(last.visible,true)
  }
  assert.ok(info.keys.includes('27'));t.noErrors();audit.push(record);
  console.log(spec,l.name,'lane',last.lane,'last gap',last.remaining.toFixed(2),'at',last.x.toFixed(1),last.y.toFixed(1),
   'hearts',last.sourceLife,'→',last.life,'·',info.keys.length,'drawn frames')
 }catch(e){await t.screenshot('failed',true);throw e}
 finally{await c.close()}
}
try{
 for(const spec of (request.length?request:['2','3','21','21-2-1','21-2-1-chorus']))await run(spec)
}finally{board.server.close();await b.close()}
