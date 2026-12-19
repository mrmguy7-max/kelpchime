import {HZ} from './catalog.js';
// At most a quarter-second of catch-up. Background time never counts as a turn.
export class WaveClock {
  previous=null;
  fraction=0;
  reset() {this.previous=null;this.fraction=0}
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
