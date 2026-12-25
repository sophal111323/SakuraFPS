import {upload,modeOk} from './protocol.js';
export const $=id=>document.getElementById(id);
export const states={
  ready:['រួចរាល់','Ready'],inspect:['កំពុងពិនិត្យ','Inspecting'],prepare:['កំពុងរៀបចំ','Processing'],
  completed:['បានបញ្ចប់','Completed'],failed:['បរាជ័យ','Failed'],canceled:['បានបោះបង់','Canceled'],
  sending:['កំពុងផ្ទេរ','Transferring']
};
export const prefs={lang:'km',mode:'obx',enabled:false,autoProcess:false,autoAttach:false,caption:false};
export const t=(km,en)=>prefs.lang==='en'?en:km;
export const mode=()=>document.querySelector('input[name=method]:checked').value;
export const setMode=m=>{if(modeOk(m)) document.querySelector('input[value="'+m+'"]').checked=true};
export const save=data=>chrome.storage.local.set(data);
export function init(render) {
  const labels=Array.from(document.querySelectorAll('[data-en]'),el=>[el,el.textContent]);
  const update=values=>{
    for(const k of Object.keys(prefs)) if(typeof values[k]===typeof prefs[k]) prefs[k]=values[k];
    document.documentElement.lang=t('km','en');
    $('lang').textContent=t('English','ខ្មែរ');
    $('lang').lang=t('en','km');
    for(const [el,km] of labels) el.textContent=t(km,el.dataset.en);
    if(!$('methods').disabled) setMode(prefs.mode);
    render();
  };
  $('lang').onclick=()=>save({lang:t('en','km')});
  $('methods').onchange=()=>save({mode:mode()});
  $('upload').onclick=()=>chrome.tabs.create({url:upload});
  $('site').onclick=()=>chrome.tabs.create({url:'https://sakurafps.vercel.app/'});
  for(const b of document.querySelectorAll('.help')) b.onclick=()=>{
    $('help').open=true;
    $('help').querySelector('summary').focus();
  };
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local') update(Object.fromEntries(Object.entries(changes).map(([k,v])=>[k,v.newValue])));
  });
  return chrome.storage.local.get(prefs).then(update);
}
