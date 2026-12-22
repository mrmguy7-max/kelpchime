// Validation certificates for one no-bell defense per map and difficulty.
// This drives only tests and never ships with the app.
import {plan,run} from '../tools/bench.mjs';
import {twinId} from '../docs/twin-cove.js';
// Pin every pad explicitly. Later changes to the heuristic search cannot
// silently move towers in a saved test route or loosen a balance check.
export const campaigns={
  classic:[
    ['d2 b5 k1 u4 d3',2], // 1
    ['k3 b4 s2 k6 b7 s1 k5',2], // 2
    ['B4 p5 k3 D2 B6 p7 k1 D8',2], // 3
    ['A4 P7 k5 b2 A6 P3 k1 b8',2], // 4
    ['D4 d3 k7 b6 p2 u5 D1',2], // 5
    ['b3 k5 a4 E2 b1 k6',2], // 6
    ['b6 k3 P5 E2 r7 b1 k4',2], // 7
    ['k2 d7 b6 k3 d5 b4 k1',0], // 8
    ['H4 A2 Q1 P7 k3 b9 E6 s5 H8 A10',2], // 9
    ['H4 Q3 P5 k1 b2',2], // 10
    ['A6 P7 k3 E2 A9 P5 k4 E8 A1',2], // 11
    ['Q1 P2 k6 b5 E7 s3 Q4',2], // 12
    ['H4 A2 Q5 P6 b1 E3',2], // 13
    ['H2 A3 P4 k7 E5 s1 H6',2], // 14
    ['Q8 P5 k7 b2 E4 Q6 P3 k1',2], // 15
    ['H7 A8 P6 k4 b5 s3 H2 A1',2], // 16
    ['H5 A2 Q4 P6 k9 b7 E1 s3 H8',2], // 17
    ['H7 A5 Q8 P2 k4 b3 E1 s6',2], // 18
  ],
  surge:[
    ['d2 b5 k1 u4 d3',2], // 1
    ['k3 b4 s2 k6 b7 s1 k5',2], // 2
    ['B4 p5 k3 D2 B6 p7 k1 D8',2], // 3
    ['A4 P7 k5 b2 A6 P3 k1 b8',2], // 4
    ['a4 a3 K7 P6 s2 a5 a1',2], // 5
    ['b3 k5 a4 E2 b1 k6',2], // 6
    ['b6 k3 P5 E2 r7 b1 k4',2], // 7
    ['A7 a6 K2 D3 P5 b1 E4',2], // 8
    ['H7 k6 e5 S9 P4 U3 H2 k8 e10 S1',4], // 9
    ['b4 k3 P5 E1 b2',2], // 10
    ['A6 P7 k3 E2 A9 P5 k4 E8 A1',2], // 11
    ['Q1 P2 k6 b5 E7 s3 Q4',2], // 12
    ['H4 e6 P2 H5 e1 P3',2], // 13
    ['H2 A3 P4 k7 E5 s1 H6',2], // 14
    ['Q8 P5 k7 b2 E4 Q6 P3 k1',2], // 15
    ['H7 A8 P6 k4 b5 s3 H2 A1',2], // 16
    ['H5 A2 Q4 P6 k9 b7 E1 s3 H8',2], // 17
    ['A7 a5 K8 D4 P2 b3 E1 A6',2], // 18
  ],
  tempest:[
    ['d2 b5 k1 u4 d3',2], // 1
    ['k3 b4 s2 k6 b7 s1 k5',2], // 2
    ['B4 p5 k3 D2 B6 p7 k1 D8',2], // 3
    ['A4 P7 k5 b2 A6 P3 k1 b8',2], // 4
    ['a4 a3 K7 P6 s2 a5 a1',2], // 5
    ['H3 A5 k4 b2 E1 s6',2], // 6
    ['K6 D5 P2 b3 E7 K1 D4',2], // 7
    ['A7 a6 K2 D3 P5 b1 E4',2], // 8
    ['D7 k5 k6 S9 P4 U3 H2 k8 e10 S1',2], // 9
    ['B4 p3 k1 E2 h5',2], // 10
    ['k6 P7 a3 E2 r9 k4 P5 a8 E1',2], // 11
    ['Q1 P2 k6 b5 E7 s3 Q4',2], // 12
    ['a4 q2 E6 D5 P1 B3',2], // 13
    ['H2 A3 P4 k7 E5 s1 H6',2], // 14
    ['Q8 P5 k7 b2 E4 Q6 P3 k1',2], // 15
    ['H7 A8 P6 k4 b5 s3 H2 A1',2], // 16
    ['H5 A2 Q4 P6 k9 b7 E1 s3 H8',2], // 17
    ['e7 k5 B8 P2 A4 h3 e1 k6',2], // 18
  ],
};
// Two reviewed opening plans per addition. Far Moorings has a separate
// perfect defense on both harder modes. Keep the two tighter wins as controls.
export const additions={
 18:{plans:[["d5 b4 k8 S9 U7",0],["s8 d4 K5 b3 u9",0]],encore:["B7 D3 S2 U6 B1",2]},
 19:{plans:[["D4 d9 k1 b3 p8 u10",0],["D4 s9 k1 D10 B3 P5",0]],encore:["P8 B3 a7 k11 d2",2]},
 20:{plans:[["b8 k5 P7 a6 E4",2],["H8 k5 p7 A6",0]],encore:["D1 B4 E9 A10 S2",2]},
 21:{plans:[["H7 a9 D6 D8 P5",3],["H7 a9 D6 Y8 P5",3]],encore:["H10 B2 S4 P3 D1",2],surge:["b6 k9 A7 p3 H10",2],tempest:["b6 k9 A7 p3 H10",2]},
 22:{plans:[["b6 k5 P9 a2 E8 b3 k7",2],["b6 k5 P9 T2 E8 b3 a7",2]],encore:["H4 P10 E1",2]},
 23:{plans:[["q4 e11 k8 P9 h1 p6 b5",0],["b4 q11 P9 K8 e7 q2 E5",0]],encore:["q2 P3 e7 B10",2],otherEncore:["q1 P3 e6 B10",2]},
};
// Paid openings tuned to the longer lower cove. Stock formations remain
// in campaigns[] and are still exercised against the old course.
export const covePlan=['A4 B7 k5 b2 A6 P3 k1 b8',2],coveAlt=['A4 D7 k5 b2 A6 P3 k1 b8',2];
export function certificate(id,mode='classic',layout){
 if(id===twinId&&layout!==null)return covePlan;
 return campaigns[mode][id]??additions[id]?.[mode]??additions[id]?.plans[0]
}
export function orders(id,difficulty='classic',details,layout){
 const [sequence,n,variant=0]=details??certificate(id,difficulty,layout);
 return plan(id,sequence,n,variant===0?2:variant===1?6:.7,variant*3,99,layout)
}
export const trial=(id,difficulty='classic',details,options={})=>run(id,difficulty,orders(id,difficulty,details,options.layout),{trace:true,...options});
