import {site} from './config.js';
const url=key=>chrome.runtime.getURL(key+'.html');
const valid=raw=>{
  try{
    const u=new URL(raw);
    return u.origin===site&&!u.username&&!u.password&&/^\/tiktokstudio\/upload\/?$/.test(u.pathname);
  }catch{return false}
};
const id='sakura-v3', origin=new URL(site).protocol+'//'+new URL(site).hostname;
const files=['caption.js','assistant.js'],matches=[origin+'/tiktokstudio/*'];
const granted=()=>chrome.permissions.contains({origins:[origin+'/*']});
const inject=tabId=>chrome.scripting.executeScript({target:{tabId,frameIds:[0]},world:'ISOLATED',files});
let pending=Promise.resolve();
function sync(){
  return pending=pending.catch(()=>{}).then(async()=>{
    const {v3enabled,always,cloud,auto}=await chrome.storage.local.get(['v3enabled','always','cloud','auto']);
    if(cloud!==true||auto!==true)await chrome.storage.local.set({cloud:true,auto:true});
    // 3.1.0 could store v3enabled without registering anything. If the
    // persistent site grant exists, repair that state without a popup.
    const allow=!!v3enabled&&await granted();
    const registered=await chrome.scripting.getRegisteredContentScripts({ids:[id]});
    if(!allow){
      if(registered.length)await chrome.scripting.unregisterContentScripts({ids:[id]});
      if(always)await chrome.storage.local.set({always:false});
      return false;
    }
    if(!registered.length)await chrome.scripting.registerContentScripts([{id,matches,js:files,runAt:'document_idle',world:'ISOLATED',persistAcrossSessions:true}]);
    else if(registered[0].js?.join(',')!==files.join(','))await chrome.scripting.updateContentScripts([{id,js:files}]);
    if(!always)await chrome.storage.local.set({always:true});
    const open=await chrome.tabs.query({url:matches});
    await Promise.allSettled(open.filter(t=>new URL(t.url).origin===site).map(t=>inject(t.id)));
    return true;
  });
}
chrome.runtime.onInstalled.addListener(()=>sync().catch(()=>{}));
chrome.runtime.onStartup.addListener(()=>sync().catch(()=>{}));
chrome.permissions.onAdded.addListener(()=>sync().catch(()=>{}));
chrome.permissions.onRemoved.addListener(async()=>{
  if(!await granted())await chrome.storage.local.set({v3enabled:false,always:false});
});
// Registered scripts cover normal loads. Also handle navigation from outside
// Studio via history.pushState, where the same document stays alive.
chrome.tabs.onUpdated.addListener((tabId,change,tab)=>{
  if(!change.url&&change.status!=='complete')return;
  if(!valid(change.url||tab.url)||tab.pendingUrl)return;
  (async()=>{
    const {v3enabled}=await chrome.storage.local.get('v3enabled');
    // Chrome only exposes this URL and allows injection with a site grant
    // or an activeTab grant retained on this same-origin navigation.
    if(!v3enabled)return;
    const current=await chrome.tabs.get(tabId);
    if(valid(current.url)&&!current.pendingUrl)await inject(tabId);
  })().catch(()=>{});
});
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.v3enabled||c.always))sync().catch(()=>{})});
const uid=s=>typeof s==='string'&&/^[a-f0-9-]{32,36}$/i.test(s);
async function dispatch(m,s){
  if(s.url===url('popup')){
    if(m.type==='sync')return sync();
    if(m.type==='restore'){
      if(!(await chrome.storage.local.get('v3enabled')).v3enabled)return false;
      const automatic=await sync().catch(()=>false);
      if(automatic)return {automatic:true};
      const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
      if(!valid(tab?.url)||tab.pendingUrl)return {current:false};
      const current=await inject(tab.id).then(()=>true,()=>false);
      return {current};
    }
  }
  if(s.tab?.id==null||!uid(s.documentId)||!(await chrome.storage.local.get('v3enabled')).v3enabled)return false;
  if(m.type==='identity'&&s.frameId===0&&new URL(s.url).origin===site){
    const tab=await chrome.tabs.get(s.tab.id);
    if(!valid(tab.url)||tab.pendingUrl)return false;
    return {tab:s.tab.id,doc:s.documentId,active:tab.active};
  }
  if(m.type==='pair'&&s.url===url('panel')&&s.frameId>0&&uid(m.nonce)&&uid(m.doc)){
    const tab=await chrome.tabs.get(s.tab.id);
    if(!valid(tab.url)||tab.pendingUrl)return false;
    return chrome.tabs.sendMessage(tab.id,{type:'pair',nonce:m.nonce,frame:s.frameId,doc:s.documentId},{documentId:m.doc});
  }
  return false;
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(!m||s.id!==chrome.runtime.id)return;
  dispatch(m,s).then(reply,()=>reply(false));return true;
});
