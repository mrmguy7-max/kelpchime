// Historic golden paths run on their original geometry in the current app.
// Fresh layout mechanics stay independently gated rather than rewriting history.
import {levels as current,levelFor as currentFor} from '../docs/levels.js';
import {StockGame as Game} from './stock-save-fixture.mjs';
import {plan as revisedPlan,run as revisedRun} from '../tools/bench.mjs';
import {orders as revisedOrders,trial as revisedTrial} from './plans.mjs';
import {checkpoint as revisedCheckpoint} from './scenario.mjs';
export {Game};
export const levelFor=(id,mode,revision,free,seed)=>currentFor(id,mode,revision,free,seed,null);
export const levels=current.map(l=>levelFor(l.id,'classic'));
export const orders=(id,mode,details)=>revisedOrders(id,mode,details,null);
export const trial=(id,mode,details,options)=>revisedTrial(id,mode,details,{...options,layout:null});
export const plan=(id,sequence,opening,lean,spin,limit)=>revisedPlan(id,sequence,opening,lean,spin,limit,null);
export const run=(id,mode,queue,options)=>revisedRun(id,mode,queue,{...options,layout:null});
export const checkpoint=(id,wave,mode,sequence,buy)=>revisedCheckpoint(id,wave,mode,sequence,buy,null);
