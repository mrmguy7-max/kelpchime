// Scope the cache, fetch handler and cleanup to this game on a shared Pages origin.
const BASE=self.registration.scope;
const PREFIX='kelpchime-shell@'+BASE+'#';
const NAME=PREFIX+RELEASE;
const href=path=>new URL(path,BASE).href;
const files=Object.keys(SHELL).map(href);
const allowed=new Set(files);

async function populate() {
  const cache=await caches.open(NAME);
  // addAll is atomic. Integrity pins the entire release even if the edge is mid-rollout.
  await cache.addAll(Object.entries(SHELL).map(([path,hash])=>new Request(href(path),{
    cache:'reload',credentials:'same-origin',integrity:'sha256-'+hash
  })));
}
self.addEventListener('install',event=>event.waitUntil(populate()));
// Do not take over existing tabs with a new version in the middle of a watch.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==NAME).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  url.search='';url.hash='';
  const key=url.href===BASE?href('index.html'):url.href;
  if(!allowed.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(NAME);
    const hit=await cache.match(key);
    if(hit)return hit;
    return fetch(event.request);
  })());
});
self.addEventListener('message',event=>{
  if(!event.ports[0])return;
  if(event.data==='KELPCHIME_RESET_WINDOW'){
    event.waitUntil((async()=>{
      const here=c=>{const u=new URL(c.url);u.search='';u.hash='';return u.href===BASE||u.href===href('index.html')};
      let answer=null;
      try {
        const windows=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(here);
        if(windows.some(c=>c.id===event.source?.id))answer=windows.length===1;
      }catch{}
      event.ports[0].postMessage({onlyGameWindow:answer});
    })());
    return
  }
  if(!['KELPCHIME_CHECK','KELPCHIME_REPAIR'].includes(event.data))return;
  event.waitUntil((async()=>{
    let complete=false;
    try {
      if(event.data==='KELPCHIME_REPAIR')await populate();
      const cache=await caches.open(NAME);
      const urls=new Set((await cache.keys()).map(request=>request.url));
      complete=files.every(url=>urls.has(url));
    } finally {
      event.ports[0].postMessage({complete,release:RELEASE});
    }
  })());
});
