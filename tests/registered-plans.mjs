import {certificate,additions} from './plans.mjs';
// Verified new-layout alternatives are discrete and paid by the normal game.
// Original routes still run the original plans and fixtures independently.
const named={
 '2/tempest/1':[['d4 p5 k3 D2 B6 p7 k1 D8',0],['D4 p5 k3 D2 B6 p7 k1 D8',0]],
 '2/tempest/2':[['d4 p5 k3 D2 B6 p7 k1 D8',0],['D4 p5 k3 D2 B6 p7 k1 D8',0]],
 '6/surge/2':[['b6 k3 d5 E2 r7 b1 k4',2],['K6 D5 P2 b3 E7 K1 D4',2]],
 '9/tempest/2':[['B4 P5 k3 E1 H2',2]],
 '14/tempest/1':[['Q8 P5 k7 b2 E4 Q6 P3 k1',3]],
 '14/tempest/2':[['Q8 P5 k7 b2 E4 Q6 P3 k1',3]],
 '17/classic/1':[['B7 k5 B8 P2 A4 h3 e1 k6',2]],
 '17/surge/1':[['e7 k5 B8 P2 A4 h3 e1 k6',2]],
 '17/surge/2':[['e7 k5 B8 P2 A4 h3 e1 k6',2]],
 '17/tempest/2':[['B7 k5 A8 P2 B4 h3 e1 k6',2]],
 '21/tempest/2':[['b6 k9 A7 P3 H10',2],['b6 k9 K7 p3 H10',2]]
};
export function registeredPlans(id,mode,revision){
 const tide=id===7&&mode!=='classic'?[['A6 a7 K2 D3 P5 b1 E4',3],['a7 a6 D2 D3 P5 b1 E4',3]]:[];
 return [...(named[id+'/'+mode+'/'+revision]??[]),...tide,certificate(id,mode),...(additions[id]?.plans??[])];
}
export const refit=(id,mode,revision)=>id===17&&mode==='tempest'&&revision===2?
 [['sell',7],['build',7,'lens'],['upgrade',7],['upgrade',7,1],['upgrade',7,1]]:[];
