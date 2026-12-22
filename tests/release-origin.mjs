import assert from 'node:assert/strict';
import {readFile,rename,symlink} from 'node:fs/promises';
import {resolve} from 'node:path';

export async function pointRelease(mount,source){
  const target=mount+'.next';
  await symlink(resolve(source),target,'dir');
  await rename(target,mount)
}
export async function releaseOf(docs){
  const code=await readFile(resolve(docs,'sw.js'),'utf8');
  const id=code.match(/^const RELEASE="([a-f0-9]{16})"/m)?.[1];
  assert.ok(id,'A sealed release worker is required');return id
}
export async function assertWorker(player,release){
  const reply=await player.p.evaluate(async()=>{
    const channel=new MessageChannel();
    return new Promise(resolve=>{
      const stop=setTimeout(()=>{channel.port1.close();resolve(null)},6000);
      channel.port1.onmessage=e=>{clearTimeout(stop);channel.port1.close();resolve(e.data)};
      navigator.serviceWorker.controller.postMessage('KELPCHIME_CHECK',[channel.port2])
    })
  });
  assert.deepEqual(reply,{complete:true,release})
}
