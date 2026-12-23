// Browser-only fixture. Use the app read-only custody and also assert physical bytes.
import assert from 'node:assert/strict';
export function ordinaryWatch(t,key){return t.p.evaluate(k=>localStorage.getItem(k),key)}
export async function effectiveLoomSlot(t,key){
 return t.p.evaluate(async k=>{
  const {LoomCustody}=await import(new URL('loom-custody.js',location.href).href);
  const {KEY}=await import(new URL('storage.js',location.href).href);
  return JSON.parse(new LoomCustody(localStorage,KEY).getItem(k));
 },key)
}
export async function effectiveLoomWatch(t,key){return (await effectiveLoomSlot(t,key))?.state}
export async function finishLoomQuote(t,press,key,branch,crown=false){
 const earlier=await ordinaryWatch(t,key),source=await effectiveLoomWatch(t,key),price=await t.money();
 assert(source&&source.towers.some(x=>x?.type==='loom'));
 await t.button('loomApply').waitFor();
 if(!crown){
  assert.equal(await t.button('loomApply').isEnabled(),false,'no paid branch until legal pair');
  await press('loomHint');
  assert.match(await t.p.locator('#loomDraftStatus').innerText(),/second anchor/i);
  await press('loomStep','[data-id="1"]');await press('loomHint');
 }
 assert.match(await t.p.locator('#loomDraftStatus').innerText(),/Anchor 1:.*Anchor 2:/);
 assert(await t.button('loomApply').isEnabled());
 assert.equal(await t.money(),price,'preview does not spend before Apply');
 assert.deepEqual(await effectiveLoomWatch(t,key),source,'preview must not commit before Apply');
 await press('loomApply');assert.equal(await t.button('loomApply').count(),0);
 assert.equal(await ordinaryWatch(t,key),earlier,'custom upgrade did not overwrite earlier compatible bytes');
 const changed=await effectiveLoomWatch(t,key);
 const loom=changed?.towers.find(x=>x?.type==='loom');
 assert.equal(loom?.grade,crown?4+branch:2+branch);
 assert.equal(loom?.loomV1.points.length,2);
 assert.notDeepEqual(loom.loomV1.points[0],loom.loomV1.points[1]);
 return changed
}

