// One balance table feeds combat, the guide, placement previews and upgrade quotes.
// Times are integer 30 Hz simulation ticks. Costs are shells.
export const HZ = 30, LIFE = 6;
export const types = ['dart','bomb','kelp','lens','arc','ember'];
// The campaign and every live watch are bound to one of these IDs.
// Classic credits new spending in ordinary planning. All modes allow special refits.
export const difficulties={
  classic:{name:'Classic',hp:100,refund:80,planCredit:true},
  surge:{name:'Surge',hp:120,refund:70,planCredit:false},
  tempest:{name:'Tempest',hp:140,refund:50,planCredit:false}
};
export function saleRule(id) {
  const d=difficulties[id];
  return d.planCredit?'100% on new spending before launch and '+d.refund+'% on deployed spending.':
    d.refund+'% on ordinary sales, even before launch.';
}
export const gear = {
  dart: {
    name:'Dart', color:'#ffd35b', cost:45, price:[50,80,110], tag:'Rapid',
    info:'Picks off fast swimmers. Thick shells deflect small hits.',
    branches:['Twinshot','Windlass'],
    notes:['Fires at two different targets.','Rapid fire with longer reach.'],
    crowns:['Broadside','Needle'],
    perks:['Three darts per volley, each at a different target.','Fast armor-piercing darts with extra reach.'],
    levels:[
      {range:104,power:10,delay:12},
      {range:114,power:16,delay:10},
      {range:117,power:18,delay:9,shots:2},
      {range:137,power:17,delay:6},
      {range:127,power:23,delay:8,shots:3},
      {range:151,power:23,delay:5,pierce:true}
    ]
  },
  bomb: {
    name:'Mortar', color:'#ff855b', cost:70, price:[65,100,135], tag:'Splash',
    info:'A slow, explosive shell catches clustered swimmers. Time the bell to bunch them up.',
    branches:['Wildfire','Depth bomb'],
    notes:['Scorches a much wider area.','Heavy impact crushes armor.'],
    crowns:['Caldera','Wrecker'],
    perks:['A huge blast catches whole schools up to 89 away.','Pierces armor. Stuns one for 0.5s. Deals 92 to neighbors.'],
    levels:[
      {range:109,power:28,delay:39,radius:44},
      {range:117,power:42,delay:36,radius:49},
      {range:124,power:53,delay:29,radius:74},
      {range:120,power:92,delay:38,radius:43,pierce:true},
      {range:134,power:74,delay:27,radius:89},
      {range:127,power:139,delay:34,radius:51,pierce:true,stun:15,splash:92}
    ]
  },
  kelp: {
    name:'Kelp', color:'#61edba', cost:55, price:[50,80,115], tag:'Slow',
    info:'Pulses hit every swimmer in reach. Slows buy time for nearby towers. The strongest slow wins.',
    branches:['Undertow','Salt bloom'],
    notes:['Slows by 62% in a larger area.','Marks targets for 40% more damage.'],
    crowns:['Stillwater','Red tide'],
    perks:['A broad pulse slows the entire school by 72%.','Each mark adds 60% to incoming damage, even burns.'],
    levels:[
      {range:83,power:5,delay:32,slow:.36},
      {range:92,power:9,delay:30,slow:.44},
      {range:108,power:11,delay:26,slow:.62},
      {range:99,power:15,delay:28,slow:.4,mark:40},
      {range:120,power:18,delay:24,slow:.72},
      {range:108,power:20,delay:24,slow:.45,mark:60}
    ]
  },
  lens: {
    name:'Prism', color:'#d8b5ff', cost:85, price:[80,105,145], tag:'Pierce',
    info:'A long beam ignores armor. Starts on Strong to pick out the toughest creature in reach.',
    branches:['Split ray','Sunspire'],
    notes:['Splits into two full beams.','One very powerful boss beam.'],
    crowns:['Light fan','Daybreak'],
    perks:['Lances three targets with full power beams.','One piercing beam. Deals 50% extra damage to bosses.'],
    levels:[
      {range:132,power:52,delay:45,pierce:true},
      {range:143,power:84,delay:40,pierce:true},
      {range:148,power:97,delay:35,pierce:true,shots:2},
      {range:165,power:180,delay:37,pierce:true},
      {range:154,power:119,delay:33,pierce:true,shots:3},
      {range:174,power:276,delay:35,pierce:true,bossBonus:1.5}
    ]
  },
  arc: {
    name:'Arc', color:'#7cdeff', cost:65, price:[60,95,125], tag:'Chain',
    info:'Lightning jumps between three swimmers, even across lanes or beyond the ring. Spread out, they take fewer hits.',
    branches:['Fishnet','Live coil'],
    notes:['Links five nearby targets.','Stuns two, ignoring armor.'],
    crowns:['Sky net','Thunderhead'],
    perks:['Links seven targets, jumping up to 112 between hits.','Stuns three targets for 0.4s and pierces their armor.'],
    levels:[
      {range:100,power:16,delay:24,links:3,jump:76},
      {range:108,power:26,delay:22,links:3,jump:83},
      {range:114,power:33,delay:21,links:5,jump:95},
      {range:115,power:40,delay:24,links:2,jump:84,pierce:true,stun:7},
      {range:121,power:43,delay:20,links:7,jump:112},
      {range:124,power:54,delay:24,links:3,jump:91,pierce:true,stun:12}
    ]
  },
  ember: {
    name:'Ember', color:'#ffae7a', cost:75, price:[65,95,130], tag:'Burn',
    info:'Bolts keep burning for two seconds, bypassing armor and blocking all healing. Fresh hits renew the burn.',
    branches:['Flare','Smelter'],
    notes:['Sets a group on fire.','Strips armor while burning.'],
    crowns:['Bonfire','Crucible'],
    perks:['Spreads a stronger burn to everyone within 61 of impact.','Melts armor and deals 120 burn damage over two seconds.'],
    levels:[
      {range:116,power:20,delay:27,burn:6},
      {range:120,power:31,delay:25,burn:9},
      {range:124,power:35,delay:24,burn:10,radius:43},
      {range:130,power:54,delay:22,burn:14,strip:true,pierce:true},
      {range:129,power:44,delay:22,burn:15,radius:61},
      {range:138,power:80,delay:20,burn:20,strip:true,pierce:true}
    ]
  }
};

export const beasts = {
  b:{name:'Blink', hp:39, speed:51, reward:3, harm:1, size:13, info:'Follows the current. A Dart at the inside bend can hit it twice.'},
  f:{name:'Flick', hp:31, speed:91, reward:3, harm:1, size:12, info:'Sprints through short lanes. Try a Kelp tower near the exit.'},
  s:{name:'Sprat', hp:16, speed:69, reward:1, harm:1, size:9, info:'Tiny fish travel in shoals. Mortars and Kelp clear the whole pack.'},
  c:{name:'Ironclaw', hp:111, speed:38, armor:8, reward:6, harm:2, size:16, info:'Its shell blocks 8 damage per hit. Prism beams go straight through.'},
  j:{name:'Jellypod', hp:91, speed:44, reward:5, harm:3, size:16, info:'Splits into three Sprats when popped. Leave a second line of defense.'},
  m:{name:'Mender', hp:80, speed:49, reward:5, harm:2, size:15, info:'Heals nearby swimmers every two seconds. Aim at support with Hunt.'},
  r:{name:'Razorfin', hp:94, speed:64, reward:5, harm:2, size:15, info:'Dashes every three seconds unless slowed or stunned. Kelp stops its burst.'},
  o:{name:'Pearlback', hp:201, speed:45, armor:5, reward:8, harm:3, size:18, info:'Regrows a quarter of its shell every three seconds. Ember blocks this healing. A concentrated burst also works.'},
  h:{name:'Old Hull', hp:560, speed:32, armor:6, reward:18, harm:6, size:23, boss:true, info:'A colossal hermit crab. Drops Sprats at each third of its shell. Stops the bell in one hit.'},
  w:{name:'The Soundless', hp:10800, speed:29, armor:9, reward:0, harm:6, size:25, boss:true, info:'Each time its shell cracks it calls escorts from other channels and recharges your bell. Train Daybreak on its armor.'}
};

export const regions = [
  {name:'The Greencoast',title:'The first watch',story:'The little Blinks have gone quiet. Now they’re swimming for the bells.'},
  {name:'Ember Reefs',title:'The red shallows',story:'The shoals are moving against the tide. Something is calling them home.'},
  {name:'Aurora Sound',title:'The long night',story:'The northern shoals are turning to glass. A pearl glows beneath the ice.'},
  {name:'Lantern Deep',title:'The lost fleet',story:'Past the glass bell, the deepest currents remember one last song. Light all eighteen beacons.'}
];
