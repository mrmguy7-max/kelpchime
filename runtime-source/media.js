import {covePainting} from './twin-cove.js';
import {portraitMaps} from './portrait-coast.js';
// Map IDs own their artwork and scores independently of chapter order.
const scenes={
 brass:{region:0,title:'Sunlit Brass'},fleet:{region:1,title:'Saltglass'},
 sea:{region:1,title:'Saltglass'},reef:{region:2,title:'Prism Reef'},
 rift:{region:3,title:'Lantern Rift'},trench:{region:3,title:'Violet Trench'}
};
// Stable ID, song/scene key, world, painting, musical palette, coral.
const records=[
 [0,'kitewater-reach','brass','0',0],
 [1,'gullhook','brass','1',0],
 [2,'iron-narrows','brass','2',0],
 [3,'twin-inlets','brass','3',0],
 [4,'ferry-switch','fleet','4',1],
 [5,'drift-fleet','fleet','5',1],
 [6,'drydock','sea','6',1],
 [7,'tide-moorings','sea','7',1],
 [8,'lace-reef','reef','8',2,'lace'],
 [9,'spiral-watch','reef','9',2,'spiral'],
 [10,'three-sisters','reef','10',2,'sisters'],
 [11,'pearl-beds','reef','11',2,'pearl'],
 [12,'sunken-kiln','rift','12',3],
 [13,'glass-bell','rift','13',3],
 [14,'tollwater','rift','14',3],
 [15,'echo-strait','trench','15',3],
 [16,'stormwall','trench','16',3],
 [17,'last-peal','trench','17',3],
 [18,'slackwater-steps','brass','18',0],
 [19,'breakwater-mouth','brass','19',0],
 [20,'convoy-wake','fleet','20',1],
 [21,'far-moorings','sea','21',1],
 [22,'countercurrent-arch','reef','22',2,'arch'],
 [23,'lantern-nursery','reef','23',2,'nursery']
];
// A missing master is a packaging error. Never count a shared palette as music.
const recordings={
 0:['assets/music0.mp3','Kitewater (Voyage)','approved'],
 1:['assets/scores/gullhook.mp3','Gulls on the Turn','approved'],
 2:['assets/scores/iron-narrows.mp3','Haul Through the Narrows','master'],
 3:['assets/scores/twin-inlets.mp3','Two Sides of the Tide','master'],
 4:['assets/music1.mp3','Saltglass Drift','approved'],
 5:['assets/scores/drift-fleet.mp3','A Wake of Bright Sails','master'],
 6:['assets/scores/drydock.mp3','Wood and Waiting','master'],
 7:['assets/scores/tide-moorings.mp3','The Buoys Return','master'],
 8:['assets/music2.mp3','Lace Reef (Voyage)','approved'],
 9:['assets/scores/spiral-watch.mp3','Around the Old Watch','master'],
 10:['assets/scores/three-sisters.mp3','Three Reefs, One Light','master'],
 11:['assets/scores/pearl-beds.mp3','A Place for Pearls','master'],
 12:['assets/music3.mp3','Hush Trench','approved'],
 13:['assets/scores/glass-bell.mp3','A Light Inside the Glass','master'],
 14:['assets/scores/tollwater.mp3','The Water Keeps Count','master'],
 15:['assets/scores/echo-strait.mp3','The Far Bank Answers','master'],
 16:['assets/scores/stormwall.mp3','Where the Tide Breaks','master'],
 17:['assets/scores/last-peal.mp3','One Light Left Standing','master'],
 18:['assets/scores/slackwater-steps.mp3','Steps Below the Jetty','audition'],
 19:['assets/scores/breakwater-mouth.mp3','Two Lights in the Mouth','audition'],
 20:['assets/scores/convoy-wake.mp3','Lines of Sail','approved'],
 21:['assets/scores/far-moorings.mp3','Beyond the Last Boat','approved'],
 22:['assets/scores/countercurrent-arch.mp3','Where the Currents Cross','audition'],
 23:['assets/scores/lantern-nursery.mp3','Little Lights Below','audition']
};
const media=new Map(records.map(([id,key,world,painting,palette,fringe])=>{
 const {region,title}=scenes[world];
 if(!Object.hasOwn(recordings,id))throw Error('Missing score for island '+id);
 const [source,song,status]=recordings[id];
 const track=Object.freeze({id,key,source,title:song,palette,status});
 const scene=Object.freeze({region,key,world,title,painting:painting===null?null:'assets/boards/'+painting+'.webp',fringe:fringe??null});
 return [id,Object.freeze({region,track,scene})]
}));
export function mediaFor(id){
 const match=media.get(id);
 if(!match)throw Error('No scene or track policy for map '+id);
 return match
}
// One active painting per island. Old save geometries never request art
// here; archived art lives in the pinned prior package and original Git history.
export const allNativeMaps=records.every(([id])=>Object.hasOwn(portraitMaps,id));
export const paintedAssets=Object.freeze(records.map(([id])=>
 portraitMaps[id]?.painting??(id===3?covePainting:media.get(id).scene.painting)).filter(Boolean));
export const recordedAssets=Object.freeze([...new Set([...media.values()].map(m=>m.track.source))]);
