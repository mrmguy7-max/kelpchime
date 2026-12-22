// Catch the one-shot browser event before the game imports finish loading.
(() => {
  let offer=null, registration=null, busy=false, installing=false;
  const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  let installed=standalone(), hint='', cached=false, offline='Preparing offline play…', update=false;
  const changed=()=>window.dispatchEvent(new Event('harborchange'));
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();offer=e;hint='';changed();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true;offer=null;hint='Installed. Open Kelpchime from your Home Screen.';changed();
  });
  function query(worker) {
    return new Promise(resolve=>{
      const msg=new MessageChannel();
      const done=ok=>{clearTimeout(timer);msg.port1.close();resolve(ok)};
      const timer=setTimeout(()=>done(false),5500);
      msg.port1.onmessage=e=>done(e.data?.complete===true);
      worker.postMessage('KELPCHIME_CHECK',[msg.port2]);
    });
  }
  function claimed() {
    // A slow first install can finish after the initial timeout. Recheck only
    // when this game's worker takes control, even while the panel stays open.
    const worker=navigator.serviceWorker.controller;
    if(!cached&&worker?.scriptURL===new URL('./sw.js',location.href).href)prepare();
  }
  async function prepare(force=false) {
    if(busy)return;
    if(!('serviceWorker' in navigator)||!isSecureContext) {
      offline='Offline play needs a browser with service workers on HTTPS.';changed();return;
    }
    busy=true;changed();
    try {
      navigator.serviceWorker.addEventListener('controllerchange',claimed);
      const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      if(registration!==reg) {
        registration=reg;
        const watch=()=>{
          const w=reg.installing;
          if(w)w.addEventListener('statechange',()=>{
            if(reg.waiting&&reg.active) {update=true;changed()}
          });
        };
        reg.addEventListener('updatefound',watch);watch();
      }
      if(force&&navigator.onLine&&!reg.installing)await reg.update();
      const ready=await Promise.race([navigator.serviceWorker.ready,
        new Promise((_,fail)=>setTimeout(()=>fail(new Error('Offline setup timed out')),15000))]);
      if(ready.scope!==reg.scope)throw Error('Unexpected scope');
      cached=await query(ready.active);
      update=!!reg.waiting;
      if(!cached&&force&&navigator.onLine) {
        const channel=new MessageChannel();
        cached=await new Promise(resolve=>{
          const timer=setTimeout(()=>resolve(false),15000);
          channel.port1.onmessage=e=>{clearTimeout(timer);resolve(!!e.data?.complete);channel.port1.close()};
          ready.active.postMessage('KELPCHIME_REPAIR',[channel.port2]);
        });
      }
    } catch {
      try {
        const active=navigator.serviceWorker.controller;
        if(active&&active.scriptURL===new URL('./sw.js',location.href).href)cached=await query(active);
      } catch {cached=false}
    } finally {
      busy=false;
      offline=cached?'Ready offline':'Offline copy incomplete. Connect to the internet, then retry.';
      changed();
    }
  }
  async function install() {
    if(installing||installed)return;
    const prompt=offer;
    offer=null;installing=true;
    try {
      if(prompt) {
        const result=await prompt.prompt();
        const choice=result?.outcome||((await prompt.userChoice)?.outcome);
        if(!installed)hint=choice==='accepted'?'Request accepted. Check your Home Screen.':
          'Install dismissed. Use the browser menu below or try again when offered.';
      } else if(typeof navigator.install==='function') {
        await navigator.install();
        if(!installed)hint='Check your Home Screen for Kelpchime.';
      } else hint='No install prompt yet. Use the browser menu below or reopen this page in Chrome.';
    } catch {
      if(!installed)hint='Install did not finish. You can try again from the browser menu below.';
    } finally {installing=false;changed()}
  }
  window.harbor={
    status:()=>({cached,offline,installed:installed||standalone(),busy,installing,hint,update,
      canPrompt:!!offer||typeof navigator.install==='function'}),
    retry:()=>prepare(true),install
  };
  window.addEventListener('online',()=>{if(!cached)prepare(true)});
  window.addEventListener('pageshow',()=>{if(registration?.waiting){update=true;changed()}});
  prepare();
})();
