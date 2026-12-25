import {popup,studio,fromPage,uuid,supported} from './protocol.js';
const panel=chrome.runtime.getURL('panel.html');

// No media goes through this worker. Derive tab/document identity from Chrome.
async function route(m,s) {
  if(m.type==='studio'&&s.url===popup) {
    const contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentUrls:[studio]});
    if(!contexts.length) await chrome.tabs.create({url:studio});
    else {
      const tab=await chrome.tabs.update(contexts[0].tabId,{active:true});
      await chrome.windows.update(tab.windowId,{focused:true});
    }
    return true;
  }
  if(m.type==='identity'&&fromPage(s)) return {tab:s.tab.id,doc:s.documentId};
  if(m.type==='pair'&&s.url===panel&&s.frameId>0&&s.tab?.id>=0&&s.documentId&&
     uuid(m.nonce)&&typeof m.doc==='string'&&/^[a-f0-9-]{32,36}$/i.test(m.doc)) {
    const tab=await chrome.tabs.get(s.tab.id);
    if(!supported(tab.url)||tab.pendingUrl) return false;
    return chrome.tabs.sendMessage(tab.id,{type:'pair',nonce:m.nonce,frame:s.frameId,doc:s.documentId},
      {documentId:m.doc});
  }
  return false;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(s.id!==chrome.runtime.id||!m||!['studio','identity','pair'].includes(m.type)) return;
  route(m,s).then(reply,()=>reply(false));
  return true;
});

// Only the paired panel's code asks for this after a worker transport failure.
// Keep file data on the direct channel between the panel and local document.
const recoveryURL=chrome.runtime.getURL('recovery.html');
let opening;
async function recoveryClient(){
  if(!await chrome.offscreen.hasDocument()){
    opening??=chrome.offscreen.createDocument({
      url:'recovery.html',reasons:['WORKERS'],
      justification:'Run the same packaged media worker locally when the embedded panel cannot start it.'
    }).finally(()=>{opening=null});
  }
  await opening;
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=clients.find(c=>c.url===recoveryURL);
  if(!client) throw Error('Recovery unavailable');
  return client;
}
self.addEventListener('message',e=>{
  if(e.source?.url!==panel||e.source.frameType!=='nested'||e.data?.type!=='media-port'||e.ports.length!==1) return;
  const port=e.ports[0];
  e.waitUntil(recoveryClient().then(client=>client.postMessage({type:'media-port'},[port])).catch(()=>{
    port.postMessage({type:'error',message:'hostError'});
    port.close();
  }));
});
