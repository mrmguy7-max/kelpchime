import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {oldKeelKey} from '../docs/keel-custody.js';
import {stockOrders as orders,stockTrial as trial} from './stock-save-fixture.mjs';
import {memory} from './score-keel-fixture.mjs';

export const exactTrophyWorker='af8d9599b5d22ee8';
export const appearance='kelpchime.v3.appearance.bell';
export const oldBattleKey=runKey(0,'surge');
export const vessel={classic:{id:4,mode:'classic',post:1},
 original:{id:12,mode:'tempest',post:1},advancement:{id:17,mode:'tempest',post:0},quota:{id:17,mode:'tempest',post:2}};
export async function oldTrophy(source,worker=process.env.KELP_TROPHY_WORKER||exactTrophyWorker){
 const docs=resolve(source),contents=await readFile(join(docs,'sw.js'),'utf8');
 assert.equal(contents.match(/const RELEASE="([^"]+)"/)?.[1],worker);
 const js=name=>import(pathToFileURL(join(docs,name)).href);
 const [{LogBook},{Game},{trophyProjection},{bellChoice,chooseBell}]=await Promise.all([
    js('storage.js'),js('game.js'),js('trophy-projection.private.js'),js('trophy-reward.private.js')
 ]);
 return {LogBook,Game,trophyProjection,bellChoice,chooseBell,docs,worker};
}
export function waves(g,last=g.level.waves.length-1){
 const q=orders(g.s.id,g.s.difficulty);
 while(g.s.wave<last&&g.s.mode==='plan'){
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}
  assert(g.start());while(g.s.mode==='sail')g.step();
 }
 assert.equal(g.s.mode,'plan');return g
}
export function seedTrophy(kind,total,Reader=LogBook,Engine=Game){
 const {id,mode,post}=vessel[kind],prior=trial(id,mode).game;
 assert.equal(prior.s.mode,'won');
 prior.s.runId=kind==='quota'?'prior-17':'trophy-prior-win-'+kind;
 const receipt={id,...prior.s.receipt,runId:prior.s.runId};
 const oldDocket=levels.map(l=>l.ordinal<levels[id].ordinal?3:0);oldDocket[id]=3;
 const temp=mode==='tempest'?oldDocket.slice():Array(24).fill(0);
 for(const i of [12,13,14,15,16])temp[i]=3;
 temp[17]=total===18?3:2;
 const dossier={last:id,wins:{[id]:prior.s},receipt,passage:{version:1,through:null},probes:{}};
 const disk=memory(),stable={version:1,through:null};
 disk.setItem(KEY,JSON.stringify({schema:3,selected:mode,prefs:{muted:true,speed:2,autoNext:false,pauseEdit:false},
   charts:{classic:{stars:mode==='classic'?oldDocket:Array(24).fill(0),passage:stable,
       ...(mode==='classic'?dossier:{})},
     surge:{stars:Array(24).fill(0),last:0,passage:stable},
     tempest:{...(mode==='tempest'?dossier:{}),stars:temp,passage:stable,probes:{
       practice:{stars:Array(24).fill(3)},rescue:{stars:Array(24).fill(3)},bonus:{stars:Array(24).fill(3)}
     }}}}));
 disk.setItem('kelpchime.v3.side.practice','{"stars":[3,3,3,3,3,3]}');
 disk.setItem('kelpchime.v3.side.rescue','{"stars":[3,3,3,3,3,3]}');
 disk.setItem('kelpchime.v3.side.bonus','{"stars":[3,3,3,3,3,3]}');
 const book=new Reader(disk);
 const optional=book.freeWatch(id);
 assert(optional?.start());for(let i=0;i<95;i++)optional.step();assert(book.checkpoint(optional));
 const g=waves(new Game(id,undefined,mode));g.s.runId=kind==='quota'?'prior-replay-17':'late-arrival-'+kind;
 assert(book.checkpoint(Engine.restore(g.s)));
 const battle=new Game(0,undefined,'surge');battle.s.runId='trophy-older-combat';
 assert(battle.build(1,'dart'));assert(battle.start());for(let i=0;i<62;i++)battle.step();
 assert(battle.s.mode==='sail');assert(Game.restore(battle.s));
 disk.setItem(oldBattleKey,JSON.stringify({schema:3,state:battle.s}));
 const normal=runKey(id,mode),free=runKey(id,mode,true),side=oldKeelKey(normal),extra=oldKeelKey(free);
 const preserve=new Map([[normal,disk.getItem(normal)],[free,disk.getItem(free)],[oldBattleKey,disk.getItem(oldBattleKey)]]);
 return {disk,g,id,mode,post,receipt,preserve,normal,free,side,extra,prior,optional};
}

export function fitKeel(g,kind,post){
 if(kind==='classic'){
  for(const [i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 }else if(g.s.towers[post])assert(g.sell(post));
 assert(g.s.money>=825);assert(g.build(post,'keel'));
 for(const b of [0,1,1])assert(g.upgrade(post,b));
 return g
}
