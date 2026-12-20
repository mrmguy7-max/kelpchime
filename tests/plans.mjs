// Tested, one-based site numbers. The routes use only pre-wave player actions,
// never a clock override, mid-wave purchases or perfect bell timing.
// See scenario.mjs for the short commands. Spoilers for all eighteen islands.
export const routes = [
  /* 01 */ 'd2 d5|+2|b4|x2|z2',
  /* 02 */ 'd3 b4|+3|k2|x3 +2|z3',
  /* 03 */ 'p1 d4|d6 +6|x6|+4 b7|z6 +1',
  /* 04 */ 'p4 b5|k3|k1 a2|+4 +2|y4',
  /* 05 */ 'd2 +2 b3|-2 -3 d6 +6 b7 p5|-6 -7 -5 d2 +2 x2 b3 p1|-2 -3 -1 d6 +6 x6 z6 k7|d2 +2 x2 b3|z2 +7',
  /* 06 */ 'b5 d3 +3|k1 d2|+5 +1|x1 e4|z1 +4|x4 z4',
  /* 07 */ 'b2 b6 +6 x6 d1|d7|+7|x7||z6',
  /* 08 */ 'a2 +2 x2 z2|p1|p4|+4|b5 y4 k3 +3|z4 d6 +6',
  /* 09 */ 'a5 +5 a4 +4|d1 +1|x4|x1 y5|z1 p3|z4 b7',
  /* 10 */ 'b2 e1 +1 +2|x2|x1 d4|z2|k3 z1 d5 +3|+5 y5 y3 z5',
  /* 11 */ 'b2 a6 +6 d5 d4|k3 +3|x6 +4|x3 +2|z6 b7|y4 z3 +7|x7 z4 +5',
  /* 12 */ 'p3 +3 k7 +7 y7|x3|z7|e1 b2|+2 y2 +1 z2|x1 z1 d5|z3 +5 a4',
  /* 13 */ 'k3 +3 x3 z3 k2|e4 +4|y4 +2|k6 b5 +6|y2 z2 e1|z4 +5 +1|y1 x5 z1',
  /* 14 */ 'a2 +2 x2 d1 +1 d3|z2|+3 e5|x3 b6 +5 d4|+6 y5 y1|z5 z3|+4 z1 y6 z6',
  /* 15 */ 'a5 a2 e7 +5 x5 +7||y7|p8|z5 z7|e3 d4|',
  /* 16 */ 'e4 d3 +3 d7 +7 x7|a6|z7 p5 d1|a8 +1 x3|+8 +6 y8|z8 x1 +5|z1 y5 +4',
  /* 17 */ 'd5 +5 e4 y5 z5 +4|b7 x4|+7 z4 b1 +1|p8 y1|z1 +8 y8 e6 +6|y6 y7 z7 a2 +2|z8 z6 x2 z2',
  /* 18 */ 'd7 k3 a5 +7 +5 b1|y7 +3 y5|z5 +1|x3 z7|y1 z3 z1|p2 +2 y2 e8|+8 z2 x8 z8|'
];

export const alternatives = [
  /* 01 */ 'b2|d4|+2|x2|z2',
  /* 02 */ 'b2 d1|k7|+2|x2|z2',
  /* 03 */ 'p4 b5|b1|k7|+1 x1|z1',
  /* 04 */ 'd5 a2 +2|k4|a3|p1 +5 +4|+1 +3',
  /* 05 */ 'a2 +2|a6 +6 k7|x2|x6 +7|z2|z6 x7',
  /* 06 */ 'a1 a5|+5 +1|y5 d4|z5|b2 x1 k3|z1',
  /* 07 */ 'd5 +5 y5 b6 z5|k7||d1 +6|+7|e2',
  /* 08 */ 'a2 +2 p7|d1 x2|b3 +3|y3|e5 z3|+1 y1 z2',
  /* 09 */ 'b4 +4 x4|a3 k5|+3 d1|+1 d2 +5|z4 x1|e7 z1 +2',
  /* 10 */ 'b1 d2 +1 +2 d3|x1|b5 +5|k4 z1|x2 z2 +3|y5 y3 z3',
  /* 11 */ 'd2 a6 +6 p5|x6 +2|k3 y2|z6 +3|z2|+5 y3 z3 d7|x5 +7 x7',
  /* 12 */ 'e5 a1 a2 +5|x5|z5|p3 +1 y1|z1 +3 +2|x3 x2 b4|z2 z3',
  /* 13 */ 'a2 e4 +2 y2 +4|x4|z4 k3|+3 y3 d1 +1|p5 +5|x1 z3 x5 b6|z5 z1',
  /* 14 */ 'a1 +1 x1 p2 d4|+4 a6|e5 +6|+5 z1|+2 x5 y2|z5 z2|e7 x4 b3 +7',
  /* 15 */ 'p5 +5 x5 z5|b7 d8|a2|+8|+2 y8 d4|+4|z8',
  /* 16 */ 'k4 e3 +4 k2 d7 +7|x7 +2|z7|b8 b5 +5|y4 y5 p6|x2 +6 y6|+3 z6',
  /* 17 */ 'k5 +5 y5 z5 d3 e4|k1 b2 +4|+2 y2 z2|y4 +3 k7|+1 z4 x3 x1 z1|+7 z3 x7 z7 e8|+8 p9 +9 x9 y8',
  /* 18 */ 'b8 d5 +5 x5 z5|p7 +7 d3|y7 +8 +3|y8 z8|z7 y3 z3|e4 +4 x4 p2|+2 y2 z4 k1 +1|z2 y1 z1 e6'
];

export const surge = [
  /* 01 */ 'd6 +6|d1|+1|x6|y1',
  /* 02 */ 'b1 d7|+1|+7|x1 d3|z1',
  /* 03 */ 'd6 +6 y6|b1|+1 d2|x1|+2 z1',
  /* 04 */ 'a2 +2 k5|b4|x2|+5|y5 +4 y4',
  /* 05 */ 'd4 +4 x4|p6|z4|+6|x6 p2|+2 x2',
  /* 06 */ 'd5 +5 y5|k1 +1|x1|z1 b2|e3 e4|+2 x2',
  /* 07 */ 'e1 b5 +5 x5 d6|+6|a2|+1||y6 d7',
  /* 08 */ 'd7 a2 +2 p1 +1|x2|b5 +5|x5|z5 +7 d3|y1 z2',
  /* 09 */ 'a4 +4 y4|b5 +5|y5|z4 k2|z5|+2 y2 e6',
  /* 10 */ 'b1 +1 y1|z1|a3 p5|+3 y3 d4|+4 z3|+5 k2 y5 +2',
  /* 11 */ 'd6 b5 +6 x6 d2|z6|+2 b7|+7 y7|k3 +3 x3|b4 x2 z3|a1 z7',
  /* 12 */ 'b2 +2 y2 z2|d3 k7|+7 y7|a5 z7|+3 +5 y3 p6|+6 k1 x6|+1 z6 z3',
  /* 13 */ 'd2 +2 x2 z2 e1|e3 +3|+1|y1 z1 a4|+4 y4 a5 d6|x3 z3 +6|+5 z4 y6',
  /* 14 */ 'a1 +1 x1 z1|e5 d7|+5 y5|+7 y7 d3 +3|z7 z5|e2 +2 x2|p4 +4 y4 z2',
  /* 15 */ 'd5 +5 y5 e7 z5|a2|+2 e3 +7|x2|y7|a8 b6|+8 d4',
  /* 16 */ 'a7 +7 y7 z7|k4 +4 d8|+8 x4|z4|p6 +6 y6 y8|z6 a5 +5|y5 z8',
  /* 17 */ 'k5 +5 y5 z5 d3 e4|k1 b2 +4|+2 y2 z2|y4 +3 k7|+1 z4 x3 x1 z1|+7 z3 x7 z7 e8|+8 p9 +9 x9 y8',
  /* 18 */ 'p6 d5 +5 x5 z5|b1 +1 d7|+7 y7|z7 +6 y1 k3|z1 p2 k8|+8 y8 +2 +3 x3 a4|z8 +4 y4 y2|z3 z2 x6'
];

export const tempest = [
  /* 01 */ 'd2|b6|b1|+1|+6',
  /* 02 */ 'd2 +2|b1|+1|x1 k3|y2',
  /* 03 */ 'k6 b4 +4|+6|p1|x4 b7|z4',
  /* 04 */ 'a2 +2 a4|+4|p5|y4 k3|x2 +5',
  /* 05 */ 'a2 +2|a6 +6 k7|x2|x6 +7|z2|z6 x7',
  /* 06 */ 'b5 +5 k1|a3|x5 +1|y1|z1 z5|a2 +3',
  /* 07 */ 'd6 b2 +6 x6 z6|+2|k7|+7||p3 d1',
  /* 08 */ 'p5 a2 +2 x2|z2|+5 k3|e1 a7|y5 +1|d6 z5',
  /* 09 */ 'a5 +5 a4 +4|x4|x5|z4 d2|z5 +2 k1|+1 y2 x1',
  /* 10 */ 'e1 +1 x1|z1|a2 +2|x2 z2|b3 +3 y3|z3 p5 +5',
  /* 11 */ 'd6 +6 x6 z6|k3 +3|p7 a1|x3 k5|z3 +5 +1|+7 y7|x1 k2 z7 +2',
  /* 12 */ 'e7 +7 x7 z7|e2|p5 e1|d4 +2 x2|z2 a6|+5 k3 +3 y3 x5|z5 +1 z3',
  /* 13 */ 'a2 +2 y2 z2|e3 +3|a4 +4|x3 z3|x4 z4 d5|+5 x5 z5|p1 +1 y1 b6',
  /* 14 */ 'a1 +1 x1 z1|e5 d7|+5 y5|+7 y7 d3 +3|z7 z5|e2 +2 x2|p4 +4 y4 z2',
  /* 15 */ 'd5 +5 x5 z5 b8|+8|y8 z8|k7 +7|y7||z7',
  /* 16 */ 'a7 +7 y7 z7|k4 +4 d8|+8 x4|z4|p6 +6 y6 y8|z6 a5 +5|y5 z8',
  /* 17 */ 'b5 k2 e3 +2 e1 +5 d6|+3 y2|+1 x5 z2 +6|k4 e8 z5 +4|+8 y8 x4 p7 d9|+7 x1 y3 z1|z4 +9 x6 y7 z7',
  /* 18 */ 'k5 +5 x5 z5 b8|a1 +8 e3|b7 +7 +3|x7 y8|y3 z7 z8|+1 y1 z1 p2|+2 y2 z2|p4 z3 +4 y4 e6'
];
export const campaigns={classic:routes,surge,tempest};
