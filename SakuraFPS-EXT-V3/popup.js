import './caption.js';
import {site,api} from './config.js';
const $=id=>document.getElementById(id);
const local=chrome.storage.local,session=chrome.storage.session;
const p=await local.get({v3enabled:false,cloud:true,auto:true,lang:'km',always:false,captionCredit:false,captionMention:false});
if(!p.cloud||!p.auto){p.cloud=p.auto=true;local.set({cloud:true,auto:true});}
const sync=type=>chrome.runtime.sendMessage({type});
let temporary=false,declined=false;
async function restore(){
  // Opening the action already gives activeTab on the current page.
  // The worker can finish mounting even after the popup closes.
  const state=await sync('restore').catch(()=>null);
  p.always=!!state?.automatic;
  temporary=!!state?.current;
}
if(p.v3enabled)await restore();
const t=(k,e)=>p.lang==='km'?k:e;
const labels=[...document.querySelectorAll('[data-en]')].map(el=>[el,el.textContent]);
$('origin').textContent=api;
const msg=text=>$('status').textContent=text;
function draw(){
  document.documentElement.lang=p.lang;
  $('lang').textContent=t('English','ខ្មែរ');
  for(const [el,km] of labels)el.textContent=t(km,el.dataset.en);
  for(const name of ['cloud','auto'])$(name).checked=p[name];
  for(const key of ['captionCredit','captionMention'])$(key).checked=p[key]===true;
  $('creditFlag').textContent=p.captionCredit===true?t('បើក','On'):t('បិទ','Off');
  $('creditPreview').textContent=globalThis.sakuraCaption.compose('',p.captionMention===true).preview;
  const automatic=p.v3enabled&&p.always;
  $('enable').setAttribute('aria-checked',String(!!p.v3enabled));
  $('current').hidden=p.v3enabled||!declined;
  $('activation').textContent=automatic?t('បើកស្វ័យប្រវត្តិ · TikTok Studio','On · Auto-open in TikTok Studio'):
    temporary?t('បើកតែលើផ្ទាំងនេះ','On · This tab only'):
    p.v3enabled?t('បើក · ចូល TikTok Upload','On · Visit TikTok Upload'):
    declined?t('សូមអនុញ្ញាតសិទ្ធិ TikTok','Allow TikTok site access'):
    t('បិទ · TikTok Studio','Off · TikTok Studio');
  document.body.dataset.automatic=automatic?'yes':'no';
  document.body.dataset.enabled=p.v3enabled?'yes':'no';
  session.get('auth').then(({auth})=>{
    const ok=auth?.expires>Date.now()+31000&&auth.origin===api;
    document.body.dataset.paired=ok?'yes':'no';
    msg(ok?t('បានភ្ជាប់រហូតដល់ ','Paired until ')+new Date(auth.expires).toLocaleTimeString():new URL(api).protocol==='http:'?
      t('បើក SakuraFPS-Connect.cmd ហើយដាក់កូដនៅខាងលើក្នុង ៥ នាទី។','Run SakuraFPS-Connect.cmd and enter the code above within 5 minutes.'):
      t('សូមភ្ជាប់ API ជាមុន','Pair with the API first'));
  });
}
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  for(const key of ['captionCredit','captionMention','lang']){
    if(changes[key])p[key]=changes[key].newValue;
  }
  draw();
});
for(const key of ['captionCredit','captionMention'])$(key).onchange=e=>{
  if(e.isTrusted)local.set({[key]:e.target.checked});
};
Object.assign(p,await local.get(['captionCredit','captionMention','lang']));
draw();
$('lang').onclick=()=>{p.lang=t('en','km');local.set({lang:p.lang});draw()};
for(const name of ['cloud','auto'])$(name).onchange=()=>{p[name]=$(name).checked;local.set({[name]:p[name]})};
$('pair').onclick=async()=>{
  const code=$('code').value.trim();$('code').value='';$('pair').disabled=true;
  try{
    const r=await fetch(api+'/api/v1/pair',{method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
    if(r.status===401)return msg(t('កូដមិនត្រឹមត្រូវ ឬផុតកំណត់។ សូមប្រើកូដថ្មី។','Invalid or expired code. Use a new one-time code.'));
    if(!r.ok)throw Error();
    const {token,expires}=await r.json();
    if(!/^[a-f0-9]{64}$/.test(token)||!(expires>Date.now()))throw Error();
    await session.set({auth:{token,expires,origin:api}});draw();
  }catch{msg(new URL(api).protocol==='http:'?
    t('មិនអាចភ្ជាប់ API បាន។ បើក SakuraFPS-Connect.cmd រួចសាកម្ដងទៀត។','Cannot reach the API. Run SakuraFPS-Connect.cmd and try again.'):
    t('ពិនិត្យកូដ និងការតភ្ជាប់ API','Check API connection and pairing code'))}
  finally{$('pair').disabled=false}
};
async function toggle(onlyHere=false){
  $('enable').disabled=$('current').disabled=true;
  try{
    if(p.v3enabled){
      // Stop the assistant without discarding pairing or explicit preferences.
      await local.set({v3enabled:false,always:false});
      p.v3enabled=p.always=temporary=declined=false;
      await sync('sync');
    }else{
      if(!onlyHere){
        const u=new URL(site),origins=[u.protocol+'//'+u.hostname+'/*'];
        const allowed=await chrome.permissions.request({origins}).catch(()=>false);
        if(!allowed){declined=true;draw();return}
      }
      await local.set({v3enabled:true});
      p.v3enabled=true;
      await restore();
      if(!p.always&&!temporary){
        await local.set({v3enabled:false,always:false});
        p.v3enabled=false;declined=true;draw();
        $('activation').textContent=t('សូមពិនិត្យសិទ្ធិ និងបើកផ្ទាំង TikTok Upload មុនសាកម្ដងទៀត។','Check site access and open a TikTok Upload tab before retrying.');
        return;
      }
      declined=false;
    }
    draw();
  }catch{
    draw();
    $('activation').textContent=t('សូមបើក SakuraFPS ឡើងវិញ។','Please reopen SakuraFPS.');
  }finally{
    $('enable').disabled=$('current').disabled=false;
  }
}
$('enable').onclick=()=>toggle();
$('current').onclick=()=>toggle(true);
$('enable').disabled=false;
$('open').onclick=()=>chrome.tabs.create({url:site+'/tiktokstudio/upload'});
