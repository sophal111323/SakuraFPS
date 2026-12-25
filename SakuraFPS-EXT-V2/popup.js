import {$,init,prefs,t,save} from './common.js';
import {supported} from './protocol.js';
const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
const toggles=['enabled','autoProcess','autoAttach'];
const field=key=>$(key==='enabled'?'enable':key);
let status='connecting';
function render(){
  for(const key of toggles) field(key).checked=prefs[key];
  $('caption').checked=prefs.caption;
  $('copy').hidden=!prefs.caption;
  $('page').textContent=!supported(tab?.url)?
    t('ទំព័រនេះមិនគាំទ្រ។ សូមបើក TikTok Studio ហើយចុចរូប SakuraFPS ម្ដងទៀត។','Unsupported page. Open TikTok Studio, then click SakuraFPS again.'):
    !prefs.enabled?t('ជំនួយការបានបិទ។','Assistant disabled.'):
    status==='ready'?t('ប្រើប្រអប់ស្វាយ SakuraFPS លើទំព័របង្ហោះ។','Use the purple SakuraFPS picker on the upload page.'):
    status==='failed'?t('ភ្ជាប់មិនបាន។ សូមពិនិត្យទំព័រ ហើយបើក Popup វិញ។','Unavailable. Check the upload page and reopen this popup.'):
    t('កំពុងភ្ជាប់…','Connecting…');
}
async function activate(){
  if(!prefs.enabled||!supported(tab?.url)) return;
  status='connecting';
  render();
  try {
    const current=await chrome.tabs.get(tab.id);
    if(!current.active||!supported(current.url)||current.pendingUrl) throw Error();
    const [frame]=await chrome.scripting.executeScript({
      target:{tabId:tab.id,frameIds:[0]},world:'ISOLATED',files:['content/assistant.js']
    });
    status=frame?.result===true?'ready':'failed';
  } catch {status='failed'}
  render();
}
await init(render);
for(const key of toggles) field(key).onchange=async()=>{
  prefs[key]=field(key).checked;
  await save({[key]:prefs[key]});
  if(key==='enabled') await activate();
};
$('open').onclick=async()=>{
  if(await chrome.runtime.sendMessage({type:'studio'})) window.close();
};
$('caption').onchange=()=>save({caption:$('caption').checked});
$('copy').onclick=async()=>{
  try {await navigator.clipboard.writeText('#SakuraFPS');$('copy').textContent=t('បានចម្លង','Copied')}
  catch {$('copy').textContent=t('ចម្លងដោយដៃ #SakuraFPS','Copy manually #SakuraFPS')}
};
await activate();
