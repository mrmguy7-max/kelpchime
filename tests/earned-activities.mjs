// Authentic-shaped ranked fixtures: a one-star clear suffices, independently
// in each difficulty. No side mode writes to these keeper records.
import {KEY} from '../docs/storage.js';
export function earnedActivities(){
 const chart=()=>({stars:Array(24).fill(1),last:0,passage:{version:1,through:null}});
 return {schema:3,selected:'classic',charts:{classic:chart(),surge:chart()},prefs:{muted:true}}
}
export const activityStore=()=>({getItem:key=>key===KEY?JSON.stringify(earnedActivities()):null});
export const installEarnedActivities=c=>c.addInitScript(([key,data])=>{
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data));
},[KEY,earnedActivities()]);
