// The visible panel owns the job. Only its private MessagePort carries media.
const background=chrome.runtime.getURL('background.js');
let running=0, idle;
navigator.serviceWorker.addEventListener('message',e=>{
  if(e.source?.scriptURL!==background||e.data?.type!=='media-port'||e.ports.length!==1) return;
  const port=e.ports[0];
  let worker,done=false,watch;
  running++;
  clearTimeout(idle);
  function finish(data){
    if(done) return;
    done=true;
    clearTimeout(watch);
    worker?.terminate();
    worker=null;
    if(data) {
      try {port.postMessage(data)}
      catch {port.postMessage({type:'error',message:'transferError'})}
    }
    port.close();
    if(!--running) idle=setTimeout(()=>window.close(),15000);
  }
  function arm(ms=120000){
    clearTimeout(watch);
    watch=setTimeout(()=>finish({type:'error',message:'timeout'}),ms);
  }
  arm(10000);
  port.onmessageerror=()=>finish({type:'error',message:'transferError'});
  port.onmessage=({data:task})=>{
    if(task?.kind==='cancel') return finish();
    if(worker||!(task?.file instanceof File)||
      !(task.kind==='inspect'||(task.kind==='prepare'&&['obx','optimize'].includes(task.mode)))) {
      return finish({type:'error',message:'invalid'});
    }
    arm();
    try {
      worker=new Worker(new URL('./recovery-worker.js',import.meta.url),{type:'module'});
      worker.onerror=e=>{
        e.preventDefault();
        finish({type:'error',message:'moduleError'});
      };
      worker.addEventListener('messageerror',()=>finish({type:'error',message:'transferError'}));
      worker.onmessage=({data})=>{
        if(data.type==='progress'){arm();port.postMessage(data)}
        else finish(data);
      };
      worker.postMessage(task);
    } catch(e){
      finish({type:'error',message:e.name==='DataCloneError'?'transferError':'moduleError'});
    }
  };
  port.postMessage({type:'ready'});
});
