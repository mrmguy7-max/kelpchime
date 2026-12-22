import {certificate,additions} from './plans.mjs';
// Verified new-layout alternatives are discrete and paid by the normal game.
// Original routes still run the original plans and fixtures independently.
const portraitTwin=[['B6 K4 d5 P8 a2 A7 R3 D1',2],['a6 k4 P8 d5 r2 P3 D1 B7',2]];
const latestRegional={"9/classic/1":[["H4 Q3 P5 k1 b2",2]],"9/surge/1":[["B4 P5 k3 E1 H2",2],["b3 k5 P4 E1 b2",2]],"9/surge/2":[["B4 P5 k3 E1 H2",2],["b3 k5 P4 E2 b1",2]],"9/tempest/1":[["B4 p2 k1 E5 h3",2]],"9/tempest/2":[["B4 P5 k3 E1 H2",2]],"15/classic/1":[["H7 A8 P6 k4 b5 s3 H2 A1",2]],"15/surge/1":[["H7 A8 P6 k4 b5 s3 H2 A1",2]],"15/surge/2":[["H7 A8 P6 k4 b5 s3 H2 A1",2]],"15/tempest/1":[["H7 A8 P6 k4 b5 s3 H2 A1",2]],"15/tempest/2":[["H7 P8 P6 k4 b5 E3 H2 A1",2],["H7 A8 P6 k4 b5 s3 H2 A1",2]],"22/classic/1":[["b9 k5 P3 a2 E7 b6 k8",2]],"22/surge/1":[["b5 k9 P6 a3 E7 b2 k8",2]],"22/surge/2":[["b10 k9 P6 a3 E8 b1 k7",2]],"22/tempest/1":[["b10 k9 P6 a4 E1 b3 k8",2]],"22/tempest/2":[["b10 k9 P6 a1 E5 b4 k7",2]],"10/classic/1":[["A6 P7 k3 E2 A9 P5 k4 E8 A1",2]],"10/surge/1":[["A6 P7 k3 E2 A9 P5 k4 E8 A1",2]],"10/surge/2":[["A6 P7 k3 E2 A9 P5 k4 E8 A1",2]],"10/tempest/1":[["k6 P7 a3 E2 r9 k4 P5 a8 E1",2]],"10/tempest/2":[["k6 P7 a3 E2 r9 k4 P5 a8 E1",2]],"16/classic/1":[["H5 A2 Q4 P6 k9 b7 E1 s3 H8",2]],"16/surge/1":[["H5 A2 Q4 P6 k9 b7 E1 s3 H8",2]],"16/surge/2":[["H5 A2 Q4 P6 k9 b7 E1 s3 H8",2]],"16/tempest/1":[["H5 A2 Q4 P6 k9 b7 E1 s3 H8",2]],"16/tempest/2":[["H5 A2 Q4 P6 k9 b7 E1 s3 H8",2]],"23/classic/1":[["q4 e11 k8 P9 h1 p6 b5",0]],"23/surge/1":[["q4 e11 k8 P9 h1 p6 b5",0]],"23/surge/2":[["q4 e11 k8 P9 h1 p6 b5",0]],"23/tempest/1":[["b4 q11 P9 K8 e7 q2 E5",0]],"23/tempest/2":[["b4 q11 P9 K8 e7 q2 E5",0]],"12/classic/1":[["H4 A2 Q5 P6 b1 E3",2]],"12/surge/1":[["H4 e6 P2 H5 e1 P3",2]],"12/surge/2":[["H4 e6 P2 H5 e1 P3",2]],"12/tempest/1":[["a4 q2 E6 D5 P1 B3",2]],"12/tempest/2":[["a4 q2 E6 D5 P1 B3",2]],"14/classic/1":[["Q8 P5 k7 b2 E4 Q6 P3 k1",2]],"14/surge/1":[["Q8 P5 k7 b2 E4 Q6 P3 k1",2]],"14/surge/2":[["Q8 P5 k7 b2 E4 Q6 P3 k1",2]],"14/tempest/1":[["Q8 P5 k7 b2 E4 Q6 P3 k1",3]],"14/tempest/2":[["Q8 P5 k7 b2 E4 Q6 P3 k1",3]],"17/classic/1":[["B7 k5 B8 P2 A4 h3 e1 k6",2]],"17/surge/1":[["e7 k1 B8 P2 A5 h3 e4 k6",2]],"17/surge/2":[["e7 k8 B5 P2 A4 h6 e1 k3",2]],"17/tempest/1":[["e7 k1 B8 P2 A6 h4 e3 k5",2]],"17/tempest/2":[["B7 k5 A8 P2 B4 h3 e6 k1",2]],"1/tempest/1":[["b4 d8 d2 k3 K5 S6 b7",3]],"1/tempest/2":[["b4 d8 d2 k3 K5 S6 b7",3]]};
const saltglass={"21/classic/1":[["H7 a9 D6 D8 P5",3]],"21/surge/1":[["b6 k9 A7 p3 H10",2]],"21/surge/2":[["b6 k9 A7 p3 H10",2]],"21/tempest/1":[["b6 k9 A7 p3 H10",2]],"21/tempest/2":[["b6 k9 K7 p3 H10",2]],"7/classic/1":[["k2 d7 b6 k3 d5 b4 k1",0]],"7/surge/1":[["A6 a7 K2 D3 P5 b1 E4",2]],"7/surge/2":[["A6 a7 K2 D3 P5 b1 E4",2]],"7/tempest/1":[["a5 a6 D7 D3 P2 b1 E4",3]],"7/tempest/2":[["a5 a6 A7 A3 P2 e4 d1",3]]};
const drydock={"6/classic/1":[["b6 k3 P5 E2 r7 b1 k4",2]],"6/surge/1":[["b1 k6 P8 E2 r7 b4 k3",2]],"6/surge/2":[["b6 k3 d5 E2 r7 b1 k4",2]],"6/tempest/1":[["K6 D5 P2 b3 E7 K1 D4",2]],"6/tempest/2":[["K6 D5 P2 b3 E7 K1 D4",2]]};
const ironAndDrift={"2/classic/1":[["B4 p5 k3 D2 B6 p7 k1 D8",2]],"2/surge/1":[["B4 p5 k3 D2 B6 p7 k1 D8",2]],"2/surge/2":[["B4 p5 k3 D2 B6 p7 k1 D8",2]],"2/tempest/1":[["d4 p5 k3 D2 B6 p7 k1 D8",0]],"2/tempest/2":[["d4 p5 k3 D2 B6 p7 k1 D8",0]],"5/classic/1":[["b3 k4 a1 E2 b5 k6",2]],"5/surge/1":[["b6 k7 a4 E2 b5 k3",2]],"5/surge/2":[["b6 k5 a7 E2 b1 k4",2]],"5/tempest/1":[["H5 A7 k4 b1 E6 s2",2]],"5/tempest/2":[["H5 A4 k6 b7 E1 s3",2]]};
const named={
 '4/tempest/1':[['a4 a3 A7 p6 k5',3]],
 '1/surge/1':[['k4 b3 s2 k6 b7 s1 k5',2]],
 '1/surge/2':[['k4 b3 s2 k6 b7 s1 k5',2]],
 '8/classic/1':[["H9 A7 Q4 P2 k3 b8 E6 s5 H10 A1",2]],
 '8/surge/1':[["H7 k6 e5 S9 P4 U3 H2 k8 e10 S1",4]],
 '8/surge/2':[["H7 k6 e5 S9 P4 U3 H2 k8 e10 S1",4]],
 '8/tempest/1':[["D7 k5 k6 S9 P4 U3 H2 k8 e10 S1",2]],
 '8/tempest/2':[["D7 k5 k6 S9 P4 U3 H2 k8 e10 S1",2]],
 '11/classic/1':[["Q1 P2 k6 b5 E7 s3 Q4",2]],
 '11/surge/1':[["Q2 P3 k6 b1 E7 s4 Q5",2]],
 '11/surge/2':[["Q1 P2 k3 b5 E6 s7 Q4",2]],
 '11/tempest/1':[["Q1 P4 k5 b6 E7 s3 Q2",2]],
 '11/tempest/2':[["Q1 P2 k7 b5 E3 s6 Q4",2]],
 '13/classic/1':[["H2 A3 P4 k7 E5 s1 H6",2]],
 '13/surge/1':[["H2 A3 P4 k7 E5 s1 H6",2]],
 '13/surge/2':[["H2 A3 P4 k7 E5 s1 H6",2]],
 '13/tempest/1':[["H2 A3 P4 k7 E5 s1 H6",2]],
 '13/tempest/2':[["H2 A7 P5 k3 E4 s1 H6",2]],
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
 if(id===18)return [['d5 b4 k8 S9 U7',0],certificate(id,mode),...(additions[id]?.plans??[])];
 if(id===19)return [['D4 d9 k1 b3 p8 u10',0],certificate(id,mode),...(additions[id]?.plans??[])];
 const tide=id===7&&mode!=='classic'?[['A6 a7 K2 D3 P5 b1 E4',3],['a7 a6 D2 D3 P5 b1 E4',3]]:[];
 return [...(id===3?portraitTwin:[]),...(ironAndDrift[id+'/'+mode+'/'+revision]??[]),...(drydock[id+'/'+mode+'/'+revision]??[]),...(saltglass[id+'/'+mode+'/'+revision]??[]),...(latestRegional[id+'/'+mode+'/'+revision]??[]),...(named[id+'/'+mode+'/'+revision]??[]),...tide,certificate(id,mode),...(additions[id]?.plans??[])];
}
// Glass Bell's one heart and narrow two-lane course make its earned encore
// loadout a separate choice; test actual paid salvage rather than adding money.
export const refit=(id,mode,revision)=>id===4&&mode==='tempest'&&revision===1?
 [['sell',2],['build',2,'lens'],['upgrade',2,0],['upgrade',2,1],['upgrade',2,1]]:
 id===6&&mode==='tempest'&&revision===2?
 [['sell',4],['build',4,'dart'],['upgrade',4,0],['upgrade',4,0],['upgrade',4,0]]:
 id===7&&mode==='classic'?
 [['build',0,'lens'],['upgrade',0,0],['upgrade',0,1],['upgrade',0,1]]:
 id===7&&mode==='tempest'&&revision===2?
 [['sell',0],['build',0,'bomb'],['upgrade',0,0],['upgrade',0,0],['upgrade',0,0]]:id===17&&mode==='surge'&&revision===1?
 [['sell',0],['build',0,'shoal'],['upgrade',0,0],['upgrade',0,1],['upgrade',0,1]]:
 id===22&&mode==='tempest'&&revision===1?
 [['sell',7],['build',7,'dart'],['upgrade',7,0],['upgrade',7,0],['upgrade',7,0]]:
 id===19&&mode==='tempest'&&revision===1?
 [['sell',8],['build',8,'kelp'],['upgrade',8,0],['upgrade',8,0],['upgrade',8,0]]:
 id===13&&mode==='tempest'?
 (revision===1?[['sell',0],['build',0,'kelp'],['upgrade',0,0],['upgrade',0,0],['upgrade',0,0]]:
 [['sell',0],['build',0,'lens'],['upgrade',0,0],['upgrade',0,1],['upgrade',0,1]]):
 id===17&&mode==='tempest'&&revision===2?
 [['sell',7],['build',7,'lens'],['upgrade',7],['upgrade',7,1],['upgrade',7,1]]:[];
