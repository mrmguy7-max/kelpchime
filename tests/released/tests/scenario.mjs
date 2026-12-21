// The same player actions drive both deterministic simulations and real button tests.
// d/b/k/p/a/e build Dart/Mortar/Kelp/Prism/Arc/Ember, + upgrades, x/y
// specialize, z masters the chosen branch, - sells,
// f/s/h choose First/Strong/Hunt. Pad numbers are one-based in this file and in the UI.
import {Game} from '../docs/game.js';

export function orders(text='') {
  return text.split(' ').filter(Boolean).map(token=>{
    const m=token.match(/^([dbkpae+xyzfsh-])(\d+)$/);
    if(!m) throw new Error('Unrecognized instruction '+token);
    const [,key,pad]=m,i=Number(pad)-1;
    if('dbkpae'.includes(key)) return ['build',i,{d:'dart',b:'bomb',k:'kelp',p:'lens',a:'arc',e:'ember'}[key]];
    if(key==='-') return ['sell',i];
    if('fsh'.includes(key)) return ['aim',i,{f:'First',s:'Strong',h:'Hunt'}[key]];
    return ['upgrade',i,key==='z'?undefined:key==='y'?1:0];
  });
}
export function scenario(id,script='',rings=[],strict=true,difficulty='classic') {
  const steps=script.split('|'), results=[];
  const game=new Game(id,undefined,difficulty);
  const s=game.s;
  while(s.mode==='plan') {
    const start=s.money;
    for(const [action,i,arg] of orders(steps[s.wave])) {
      if(!game[action](i,arg)&&strict) throw new Error(`Island ${id+1} wave ${s.wave+1}, ${s.money} shells left, cannot ${action} ${i+1} ${arg}`);
    }
    const reserve=s.money;
    const peals=rings[s.wave]||[];
    const n=s.wave;
    game.start();
    let ticks=0,pressure=1;
    while(s.mode==='sail') {
      if(peals.includes(ticks)) {
        if(!game.ring()&&strict) throw Error('Bell unavailable at tick '+ticks);
      }
      game.step();
      if(++ticks>4200) throw new Error('Wave timeout');
      for(const e of s.enemies) pressure=Math.min(pressure,game.left(e)/game.level.routes[e.lane].length);
    }
    results.push({n,start,reserve,ticks,pressure,life:s.life,leaks:s.leaks.join(''),
      receipt:s.receipt,money:s.money,kills:s.kills});
  }
  return {results,s};
}
