// Custody tests model pre-resize releases. A fresh campaign intentionally
// defaults to another geometry and physical key, so use the released route.
import {Game as CurrentGame} from '../docs/game.js';
import {additions,campaigns,orders} from './plans.mjs';
import {sail,spend} from './scenario.mjs';

export class StockGame extends CurrentGame {
 constructor(id,emit,mode,options={}) {
  super(id,emit,mode,{...options,layout:null});
 }
}

export function stockOrders(id,mode='classic',details=campaigns[mode][id]??additions[id]?.[mode]??additions[id]?.plans[0]){
 // The custody fixtures pin every placement in the certificate. Refuse
 // to silently select a site based on the current geometry's reach.
 if(details[0].split(' ').some(step=>!/^\w\d+$/.test(step)))throw Error('Stock custody plans require fixed sites');
 return orders(id,mode,details);
}

export function stockTrial(id,mode='classic',details){
 const game=new StockGame(id,undefined,mode),q=stockOrders(id,mode,details);
 while(game.s.mode==='plan'){spend(game,q);sail(game)}
 return {game};
}
