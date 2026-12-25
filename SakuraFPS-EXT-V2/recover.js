// Worker-like local endpoint. The background receives a port but never the File.
export function recoveryWorker(){
  const {port1,port2}=new MessageChannel();
  let stopped=false,task,watch;
  const endpoint={
    terminate(){
      if(stopped) return;
      stopped=true;
      clearTimeout(watch);
      task=null;
      port1.postMessage({kind:'cancel'});
      port1.close();
    },
    postMessage(value){
      task=value;
      watch=setTimeout(()=>error('hostError'),12000);
      connect().catch(()=>error('hostError'));
    }
  };
  function error(message){
    if(!stopped) endpoint.onmessage({data:{type:'error',message}});
  }
  async function connect(){
    const service=navigator.serviceWorker?.controller||
      (await navigator.serviceWorker?.getRegistration())?.active;
    if(stopped) return;
    if(!service||service.scriptURL!==chrome.runtime.getURL('background.js')) return error('hostError');
    service.postMessage({type:'media-port'},[port2]);
  }
  port1.onmessageerror=()=>error('transferError');
  port1.onmessage=({data})=>{
    if(stopped) return;
    clearTimeout(watch);
    if(data.type==='ready'&&task){
      try {port1.postMessage(task);task=null}
      catch {error('transferError')}
    } else endpoint.onmessage({data});
  };
  return endpoint;
}
