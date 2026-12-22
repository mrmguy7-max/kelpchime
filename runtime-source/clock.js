import {HZ} from './catalog.js';
// At most a quarter-second of catch-up. Background time never counts as a turn.
export class WaveClock {
  previous=null;
  fraction=0;
  reset() {this.previous=null;this.fraction=0}
  suspend(){this.previous=null}
  frame(now,running,speed,advance) {
    if(!running) {this.reset();return 0}
    const dt=this.previous===null?0:Math.max(0,Math.min(250,now-this.previous));
    this.previous=now;
    this.fraction+=dt*speed*HZ/1000;
    const count=Math.floor(this.fraction+1e-9);
    this.fraction-=count;
    for(let i=0;i<count;i++)if(advance()===false)break;
    return dt/1000;
  }
}

// Only a new wave clear can arm a launch. Both campaign and Freeplay
// start manually. No claim survives a retry, reload, pause or background.
export class NextWave {
  constructor(delay=3000){this.delay=delay;this.cancel()}
  cancel(){this.claim=null;this.seconds=0}
  get countdown(){return this.claim?this.seconds:null}
  delayFor(prefs){return prefs.autoDelay===0?0:this.delay}
  eligible(g,prefs,blocked){
    const s=g?.s;
    return !!(s&&s.mode==='plan'&&s.wave>0&&s.wave<g.level.waves.length&&
      s.receipt?.wave===s.wave&&!s.rewound&&prefs.autoNext&&!g.paused&&!blocked&&s.towers.some(Boolean))
  }
  rest(g,prefs,blocked,now){
    this.cancel();
    if(!this.eligible(g,prefs,blocked))return false;
    const delay=this.delayFor(prefs);
    this.claim={game:g,id:g.s.runId,wave:g.s.wave,free:g.s.free,delay,at:now+delay};
    this.seconds=Math.ceil(delay/1000);return true
  }
  // Editing can hold an existing claim, never create one. Start the
  // selected delay afresh when the player closes a paused editor.
  get held(){return this.claim?.at===null}
  hold(hold,now){
    if(!this.claim||this.held===hold)return;
    this.claim.at=hold?null:now+this.claim.delay;
    this.seconds=Math.ceil(this.claim.delay/1000)
  }
  update(g,prefs,blocked,now){
    const x=this.claim;
    if(!x)return false;
    if(x.game!==g||x.id!==g?.s.runId||x.wave!==g.s.wave||x.free!==g.s.free||
      x.delay!==this.delayFor(prefs)||!this.eligible(g,prefs,blocked)){
      this.cancel();return false
    }
    if(this.held)return false;
    // Even Instant crosses a frame boundary. Never launch directly inside
    // Game.step(), a tap handler, or the transaction that closed an editor.
    this.seconds=x.delay?Math.max(0,Math.ceil((x.at-now)/1000)):0;
    if(this.seconds)return false;
    this.cancel();return true
  }
}
export const editing=sel=>!!sel&&(sel.index!=null||!!sel.type);
export function sailing(game,prefs,sel,blocked=false){
 return !!game&&!blocked&&!game.paused&&game.s.mode==='sail'&&!(editing(sel)&&prefs.pauseEdit)
}
// A quote is bound to the actual tower and exact displayed refund. If a
// live defense moved to free refit, the next tap displays the new terms.
export const quote=(g,i)=>({uid:g.s.towers[i]?.uid,cash:g.refund(i),wave:g.s.wave,free:g.freeRefit});
export function confirm(g,i,previous){
 const now=quote(g,i);
 if(!previous||!now.uid||now.uid!==previous.uid)return 'stale';
 if(now.cash!==previous.cash||now.wave!==previous.wave||now.free!==previous.free)return 'quote';
 return g.sell(i)?'sold':'stale'
}
