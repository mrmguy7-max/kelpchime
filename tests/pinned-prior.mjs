
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join,resolve,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {promisify} from 'node:util';
import {serve} from '../tools/serve.mjs';

const commit='da1a1fa5f845f4ffaf2560105824f0c6dde159dd',tree='ece1b8c5eb01c65b23ad272769933ed438cda3d5';
const worker='598a3ca1d2bad559f9d035565ea8aaeac475df7efb8ee033cfd0ec535979ae9b';
const exec=promisify(execFile),parent=resolve(tmpdir());
export async function pinnedPrior(){
 let scratch,local;
 const close=async()=>{
  if(local)await new Promise(done=>local.server.close(done));
  if(scratch){
   const inside=relative(parent,resolve(scratch));
   assert(inside.startsWith('kelp-pinned-da1-')&&!inside.includes('/')&&!inside.includes(String.fromCharCode(92)));
   await rm(scratch,{recursive:true,force:true})
  }
 };
 try{
  let docs=process.env.KELP_PINNED_DA1_DOCS;
  if(!docs){
   assert.equal((await exec('git',['rev-parse',commit+'^{tree}'])).stdout.trim(),tree);
   scratch=await mkdtemp(join(parent,'kelp-pinned-da1-'));
   const tar=join(scratch,'docs.tar');
   await exec('git',['archive','--format=tar','--output='+tar,commit,'docs']);
   await exec('tar',['-xf',tar,'-C',scratch]);
   docs=join(scratch,'docs')
  }
  const hash=createHash('sha256').update(await readFile(resolve(docs,'sw.js'))).digest('hex');
  assert.equal(hash,worker,'wrong historical release fixture');
  local=await serve(0,docs);
  return {...local,docs,close};
 }catch(e){await close();throw e}
}
