// The controlling service worker is the authority for its versioned manifest.
export function monitorOffline(display) {
  const sw=navigator.serviceWorker;
  let checking=false,again=false,started=false;
  const show=(label,detail,ready=false,missing=[])=>display({label,detail,ready,missing});
  async function audit(repair=false) {
    if(!sw||!window.isSecureContext||!window.caches) {
      show(['ត្រូវការអ៊ីនធឺណិត','Internet needed'],
        ['សូមបើកតាម HTTPS ឬ localhost ក្នុងកម្មវិធីរុករកដែលអនុញ្ញាតឱ្យប្រើ Service Worker និងរក្សាទុកឯកសារបណ្ដោះអាសន្ន។',
         'Use HTTPS or localhost in a browser that allows service workers and cache storage.']);
      return;
    }
    if(checking) { again=true; return; }
    checking=true;
    try {
      if(!started||repair&&!sw.controller) {
        const reg=await sw.register(new URL('../sw.js',import.meta.url),{scope:'./',updateViaCache:'none'});
        started=true;
        const observe=worker=>worker?.addEventListener('statechange',()=>{
          if(worker.state==='redundant'&&!sw.controller) {
            started=false;
            show(['មិនទាន់រួចរាល់','Not ready'],
              ['មិនអាចរក្សាទុកឯកសារចាំបាច់មួយបានទេ។ សូមភ្ជាប់អ៊ីនធឺណិតឡើងវិញ ហើយពិនិត្យឯកសារកម្មវិធី។',
               'A required file could not be cached. Reconnect and check the app files.']);
          }
          if(worker.state==='activated') audit();
        });
        observe(reg.installing);
        reg.addEventListener('updatefound',()=>observe(reg.installing));
      }
      if(!sw.controller || sw.controller.scriptURL!==new URL('../sw.js',import.meta.url).href) {
        show(['កំពុងរៀបចំ…','Setting up…'],
          ['កំពុងរង់ចាំឱ្យ Service Worker គ្រប់គ្រងទំព័រនេះ។ បន្ទាប់ពីដំឡើងរួច សូមផ្ទុកទំព័រឡើងវិញ បើចាំបាច់។',
           'Waiting for the service worker. Reload this page after installation if needed.']);
        return;
      }
      const controller=sw.controller;
      const result=await new Promise((resolve,reject)=>{
        const channel=new MessageChannel();
        const timeout=setTimeout(()=>{ channel.port1.close(); reject(new Error('ការពិនិត្យឯកសារបណ្ដោះអាសន្នបានអស់ពេល។')); },16000);
        channel.port1.onmessage=({data})=>{ clearTimeout(timeout); channel.port1.close(); resolve(data); };
        controller.postMessage({kind:'audit',repair:!!repair},[channel.port2]);
      });
      if(controller!==sw.controller) { again=true;return; }
      if(result.ready) {
        show(['ប្រើបានក្រៅបណ្ដាញ','Offline ready'],
          ['ឯកសារកម្មវិធីទាំង '+result.count+' ត្រូវបានផ្ទៀងផ្ទាត់រួចរាល់។ អ្នកអាចប្រើផ្ទាំងនេះដោយគ្មានអ៊ីនធឺណិតបាន។',
           `All ${result.count} app files verified. This tab is ready for offline use.`],true);
      } else {
        show(['មិនទាន់រួចរាល់','Not ready'],
          ['សូមបន្តដំណើរការម៉ាស៊ីនមេលើឧបករណ៍របស់អ្នក។ ពិនិត្យឯកសារខាងក្រោមក្នុងថតដែលបានពន្លា រួចចុច «ពិនិត្យឯកសារសម្រាប់ប្រើក្រៅបណ្ដាញ»។ '+(result.missing||[]).map(key=>key==='Cache unavailable'?'មិនអាចប្រើឃ្លាំងផ្ទុកបណ្ដោះអាសន្នបានទេ។':key).join(', '),
           'Keep the local server running. Check these files, then press “Check offline files”. '+(result.missing||[]).join(', ')],false,result.missing);
      }
    } catch {
      started=false;
      show(['ត្រូវការអ៊ីនធឺណិត','Internet needed'],
        ['មិនអាចផ្ទៀងផ្ទាត់ការរក្សាទុកសម្រាប់ប្រើក្រៅបណ្ដាញបានទេ។ សូមពិនិត្យសិទ្ធិរបស់កម្មវិធីរុករក ទំហំផ្ទុកទំនេរ និងឯកសារនៅលើឧបករណ៍។',
         'Unable to verify offline storage. Check browser permissions, free space and local files.']);
    } finally {
      checking=false;
      if(again) { again=false; queueMicrotask(()=>audit()); }
    }
  }
  sw?.addEventListener('controllerchange',()=>audit());
  sw?.addEventListener('message',event=>{ if(event.data?.kind==='incomplete') audit(); });
  window.addEventListener('pageshow',()=>audit());
  window.addEventListener('online',()=>audit(true));
  window.addEventListener('offline',()=>audit());
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) audit(navigator.onLine); });
  setInterval(()=>{ if(!document.hidden) audit(false); },60000);
  audit(true);
  return ()=>audit(true);
}
