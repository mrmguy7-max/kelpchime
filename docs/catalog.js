// One balance table feeds combat, the guide, placement previews and upgrade quotes.
// Times are integer 30 Hz simulation ticks. Costs are shells.
export const HZ = 30, LIFE = 6;
export const types = ['dart','bomb','kelp','lens'];
export const gear = {
  dart: {
    name:'Dart', color:'#ffd35b', cost:45, price:[50,80], tag:'Rapid',
    info:'Picks off fast swimmers. Thick shells deflect small hits.',
    branches:['Twinshot','Windlass'],
    notes:['Fires at two different targets.','Rapid fire with longer reach.'],
    levels:[
      {range:104,power:10,delay:12},
      {range:114,power:16,delay:10},
      {range:117,power:18,delay:9,shots:2},
      {range:137,power:17,delay:6}
    ]
  },
  bomb: {
    name:'Mortar', color:'#ff855b', cost:70, price:[65,100], tag:'Splash',
    info:'A slow, explosive shell catches clustered swimmers. Time the bell to bunch them up.',
    branches:['Wildfire','Depth bomb'],
    notes:['Scorches a much wider area.','Heavy impact crushes armor.'],
    levels:[
      {range:109,power:28,delay:39,radius:44},
      {range:117,power:42,delay:36,radius:49},
      {range:124,power:53,delay:29,radius:74},
      {range:120,power:92,delay:38,radius:43,pierce:true}
    ]
  },
  kelp: {
    name:'Kelp', color:'#61edba', cost:55, price:[50,80], tag:'Slow',
    info:'Pulses hit every swimmer in reach. Slows buy time for nearby towers. The strongest slow wins.',
    branches:['Undertow','Salt bloom'],
    notes:['Slows by 62% in a larger area.','Marks targets for 40% more damage.'],
    levels:[
      {range:83,power:5,delay:32,slow:.36},
      {range:92,power:9,delay:30,slow:.44},
      {range:108,power:11,delay:26,slow:.62},
      {range:99,power:15,delay:28,slow:.4,mark:true}
    ]
  },
  lens: {
    name:'Prism', color:'#d8b5ff', cost:85, price:[80,105], tag:'Pierce',
    info:'A long beam ignores armor. Starts on Strong to pick out the toughest creature in reach.',
    branches:['Split ray','Sunspire'],
    notes:['Splits into two full beams.','One very powerful boss beam.'],
    levels:[
      {range:132,power:52,delay:45,pierce:true},
      {range:143,power:84,delay:40,pierce:true},
      {range:148,power:97,delay:35,pierce:true,shots:2},
      {range:165,power:180,delay:37,pierce:true}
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
  h:{name:'Old Hull', hp:560, speed:32, armor:6, reward:18, harm:6, size:23, boss:true, info:'A colossal hermit crab. Drops Sprats at each third of its shell. Stops the bell in one hit.'},
  w:{name:'The Soundless', hp:3600, speed:29, armor:9, reward:0, harm:6, size:27, boss:true, info:'Each time its shell cracks it calls escorts from other channels and recharges your bell. Train a Sunspire on its armor.'}
};

export const regions = [
  {name:'The Greencoast',title:'The first watch',story:'The little Blinks have gone quiet. Now they’re swimming for the bells.'},
  {name:'Ember Reefs',title:'The red shallows',story:'The shoals are moving against the tide. Something is calling them home.'},
  {name:'Aurora Sound',title:'The long night',story:'One last voice beneath the ice. Ring the twelve bells together.'}
];
