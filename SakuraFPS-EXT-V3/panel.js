import {createCredit} from './credit-ui.js';
import {site,api} from './config.js';
import {Client,pause} from './api.js';
const $=id=>document.getElementById(id),bar=document.querySelector('progress');
const labels=[...document.querySelectorAll('[data-en]')].map(el=>[el,el.textContent]);
const messages={
  idle:['រួចរាល់','Ready'],pair:new URL(api).protocol==='http:'?
    ['បើក SakuraFPS-Connect.cmd រួចបញ្ចូលកូដថ្មីក្នុងផ្ទាំង SakuraFPS។','Run SakuraFPS-Connect.cmd and enter the new code in the SakuraFPS popup.']:
    ['បើក SakuraFPS ដើម្បីភ្ជាប់ API ឡើងវិញ','Pair again in the extension popup'],
  consent:['បើកការកែច្នៃលើម៉ាស៊ីនមេ និងការភ្ជាប់ស្វ័យប្រវត្តិក្នុង SakuraFPS','Opt in to both cloud processing and automatic attachment in SakuraFPS'],
  reserve:['កំពុងរង់ចាំប្រអប់ទទួលវីដេអូទំនេរ','Waiting for a stable empty uploader'],
  create:['កំពុងភ្ជាប់ API','Creating job'],upload:['កំពុងផ្ញើទៅ SakuraFPS','Uploading to SakuraFPS'],
  queued:['កំពុងរង់ចាំជួរ','Queued'],inspect:['កំពុងពិនិត្យវីដេអូ','Inspecting original'],processing:['កំពុងកែច្នៃ','Processing'],
  download:['កំពុងទទួល MP4','Receiving MP4'],verify:['កំពុងផ្ទៀងផ្ទាត់ MP4','Verifying MP4'],
  ready:['MP4 រួចរាល់','MP4 ready'],waiting:['កំពុងរង់ចាំ TikTok · សូមរក្សាផ្ទាំងនេះឱ្យបើក','Waiting for TikTok · Keep this tab visible'],
  accepted:['ឃើញការបង្ហោះ។ សូមពិនិត្យ និងចុច Post ដោយខ្លួនឯង។','Upload detected. Check Studio and click Post yourself.'],
  rejected:['TikTok មិនទទួល MP4។ ពិនិត្យ Studio មុនប្រើឯកសារទាញយក។','Rejected. Inspect Studio before using the verified download.'],
  unknown:['មិនអាចបញ្ជាក់បាន។ ពិនិត្យ Studio មុនប្រើឯកសារទាញយក។','Could not confirm. Inspect Studio before using the verified download.'],
  draft:['TikTok មានវីដេអូមិនទាន់រក្សាទុក។ ចុច Continue នៅខាងលើដើម្បីបន្តការងារចាស់។ ចុច Discard តែបើអ្នកចង់លុបវាចោល។ ពេលទម្រង់ទំនេរ អ្នកអាចជ្រើសវីដេអូថ្មីបាន។','TikTok has an unsaved video. Use Continue above to resume it. Use Discard only if you want to delete it. You can select a new video when the uploader is empty.'],busy:['ប្រអប់បង្ហោះកំពុងប្រើ','Uploader busy or occupied'],
  missing:['រកមិនឃើញប្រអប់ទទួលវីដេអូ','No supported uploader found'],ambiguous:['មិនអាចកំណត់ប្រអប់តែមួយ','Ambiguous upload target'],
  hidden:['ផ្ទាំងមិនសកម្ម','Tab hidden'],spent:['សូមប្រើទម្រង់ទំនេរថ្មី','Use a fresh empty form'],
  account:['សូមបើកផ្ទាំងចំហៀង ឬម៉ឺនុយ Profile ក្នុង TikTok Studio ដើម្បីបង្ហាញគណនីរបស់អ្នក។ SakuraFPS នឹងពិនិត្យម្ដងទៀតដោយស្វ័យប្រវត្តិ។','Open the TikTok Studio sidebar or profile menu so your account is visible. SakuraFPS will check again automatically.'],
  accounts:['មានសញ្ញាគណនីច្រើន។ បិទម៉ឺនុយប្ដូរគណនី ហើយពិនិត្យគណនីដែលកំពុងប្រើ។','Multiple account indicators. Close the account switcher and check the active profile.'],changed:['គណនី ឬទម្រង់បានប្ដូរ','Account or form changed'],
  invalid:['លទ្ធផលមិនត្រឹមត្រូវ','Result verification failed'],backend:['ពិនិត្យការតភ្ជាប់ API ឬសាកពេលក្រោយ','API unavailable or busy'],
  media:['ពិនិត្យទម្រង់វីដេអូ សំឡេង និងឯកសារដើម','Invalid, oversized or previously processed media'],
  worker:['ការកែច្នៃបរាជ័យ','Server processing failed'],size:['ទំហំឯកសារមិនត្រឹមត្រូវ','File size outside limits'],
  expired:['ការងារផុតកំណត់','Job expired'],canceled:['បានបោះបង់','Canceled']
};
let availability='reserve';
let configured=false, expiryTimer;
let port,job,closed=false,auth,pref={},lang=0;
const permitted=()=>pref.v3enabled&&pref.cloud!==false&&pref.auto!==false&&auth?.origin===api&&auth.expires>Date.now();
const send=(type,extra={})=>port.postMessage({type,id:job?.id,...extra});
const credit=createCredit(send);
// This view only consumes the existing job's stage and measured fraction.
// No simulated progress, timers, pipeline callbacks or media operations.
const scene=$('sf-scene'),arc=$('sf-arc'),percent=$('sf-percent'),number=$('sf-number');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let lastStage,numberMotion;
function renderMotion(active,state,language){
  const body=document.body;
  if(!active){
    scene.hidden=true;
    body.removeAttribute('data-motion');
    numberMotion?.cancel();
    lastStage=undefined;
    return;
  }
  const done=state==='ready'||state==='waiting';
  const measured=bar.hasAttribute('value');
  const value=measured?Math.floor(bar.value*100):null;
  const changed=lastStage!==state;
  const next=done?'done':'busy';
  if(body.dataset.motion!==next)body.dataset.motion=next;
  scene.hidden=false;
  bar.setAttribute('aria-label',language?'Stage progress':'វឌ្ឍនភាពដំណាក់កាល');
  // Each transfer and the compressor have distinct counters. Never animate
  // backwards from the previous stage's 100%, or guess progress in the queue.
  scene.toggleAttribute('data-measured',measured);
  scene.toggleAttribute('data-smooth',measured&&!changed&&value>=Number(number.textContent));
  percent.hidden=!measured;
  if(measured){
    arc.setAttribute('stroke-dashoffset',String(100-bar.value*100));
    if(value!==Number(number.textContent)||!number.textContent||changed){
      number.textContent=String(value);
      if(!reducedMotion.matches&&(!numberMotion||numberMotion.playState!=='running'||changed)){
        numberMotion?.cancel();
        numberMotion=number.animate([{transform:'translateY(3px)',opacity:.68},{transform:'none',opacity:1}],
          {duration:160,easing:'cubic-bezier(.2,.7,.3,1)'});
      }
    }
  }else arc.removeAttribute('stroke-dashoffset');
  lastStage=state;
}
function render(){
  const state=job?.state||(availability?'blocked':'idle'),stage=job?.label||availability||(permitted()?'idle':!auth||auth.expires<=Date.now()?'pair':'consent');
  document.body.dataset.state=state;
  document.documentElement.lang=lang?'en':'km';$('lang').textContent=lang?'ខ្មែរ':'English';
  for(const [el,km] of labels)el.textContent=lang?el.dataset.en:km;
  $('mode').disabled=!!job;$('pick').hidden=!!job;$('pick').disabled=!!availability||!permitted();
  $('status').textContent=(messages[stage]||messages.invalid)[lang];
  $('reconnect').hidden=!!job||stage!=='pair';
  $('cancel').hidden=!job||job.final||job.claimed;
  $('reset').hidden=!job?.final;
  $('save').hidden=!job?.url||!job.final||state==='accepted';
  document.body.toggleAttribute('data-note',stage!=='idle');
  document.body.toggleAttribute('data-review',!!job?.claimed);
  if(!job?.claimed)document.body.removeAttribute('data-options');
  const online=permitted(),enabled=!!(pref.cloud!==false&&pref.auto!==false&&pref.v3enabled);
  const phase=job?.final?state:job?.claimed?'waiting':!online?'paused':availability?'blocked':job?'running':'active';
  if(port&&!closed)send('indicator',{phase,enabled,lang,percent:Number.isFinite(job?.fraction)?Math.floor(job.fraction*100):null});
  bar.hidden=!job||job.final;
  if(Number.isFinite(job?.fraction)){
    bar.value=job.fraction;
  }else bar.removeAttribute('value');
  credit.render(job,lang,pref);
  renderMotion(!!job&&!job.final&&!job.claimed,state,lang);
}
function stage(j,state,fraction,label=state){
  if(job!==j||j.final)return;
  Object.assign(j,{state,fraction,label});render();
}
function finish(j,state,label=state){
  if(job!==j||j.final)return;
  clearTimeout(j.timer);j.client?.dispose();j.source=null;
  Object.assign(j,{state,label,final:true,fraction:null});render();
}
function release(){
  if(!job)return;
  clearTimeout(job.timer);job.client?.dispose();
  if(job.url)URL.revokeObjectURL(job.url);
  $('save').removeAttribute('href');send('release');job=null;render();
}
function cancel(){
  if(!job||job.claimed)return;
  release();document.body.setAttribute('data-note','');$('status').textContent=messages.canceled[lang];
}
function select(files){
  if(!port||closed||job||availability||document.hidden||!permitted())return render();
  if(files.length!==1||!files[0].size||files[0].size>134217728){document.body.setAttribute('data-note','');$('status').textContent=messages.size[lang];return}
  const j=job={id:crypto.randomUUID(),mode:$('mode').value,source:files[0]};
  credit.selected(j);
  stage(j,'reserve');send('reserve',{mode:j.mode});
  j.timer=setTimeout(()=>finish(j,'blocked','missing'),15000);
}
async function run(j){
  clearTimeout(j.timer);
  const session=auth;
  const client=j.client=new Client(session,(state,n)=>stage(j,state,n));
  const safe=j.source.name.replace(/\.[^.]*$/,'').replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,60)||'video';
  const name=safe+(j.mode==='obx'?'_SakuraFPS.mp4':'_SakuraFPS_Optimize.mp4');
  try{
    const output=await client.process(j.source,j.mode);
    if(j!==job||j.final)return;
    client.dispose();j.source=null;
    $('save').href=j.url=URL.createObjectURL(output);$('save').download=name;
    stage(j,'ready',1);await pause(350);
    if(j!==job||j.final)return;
    if(!permitted())return finish(j,'blocked','pair');
    stage(j,'waiting');j.sent=true;
    send('attach',{file:output,size:output.size,name,review:!!j.review});
    j.timer=setTimeout(()=>finish(j,'unknown'),135000);
  }catch(e){
    if(e.message==='pair'&&j===job&&!j.final){
      // The local service can restart before the browser token expires.
      // Drop the failed selection; never replay it after pairing.
      const current=(await chrome.storage.session.get('auth')).auth;
      if(j!==job||j.final)return;
      if(current?.token===session.token)await chrome.storage.session.remove('auth');
      if(job===j)release();
      await refresh();
      return;
    }
    finish(j,'failed',messages[e.message]?e.message:'invalid');
  }
}
function reply({data:m}){
  if(m?.type==='layout'){
    document.body.dataset.layout=m.zone?'zone':'inline';
    return;
  }
  if(m?.type==='availability'){
    availability=m.reason;
    render();
    return;
  }
  const j=job;
  if(!j||m?.id!==j.id)return;
  if(m.type==='creditEnd'||m.type==='creditView'||(m.type==='options'&&j.review&&['accepted','unknown'].includes(j.state)))return credit.reply(m);
  if(m.type==='options'&&j.claimed&&j.final&&['unknown','rejected'].includes(j.state)){
    document.body.toggleAttribute('data-options',m.open===true);
    return;
  }
  if(j.final)return;
  if(m.type==='blocked'){
    if(['draft','account','accounts'].includes(m.reason)&&!j.url){
      availability=m.reason;
      release(); // A blocked selection must never replay when the context clears.
      return;
    }
    return finish(j,'blocked',m.reason);
  }
  if(m.type==='reserved'&&j.state==='reserve'&&!j.client)return run(j);
  if(j.sent&&m.type==='claimed'){j.claimed=true;render();return}
  if(j.sent&&['unknown','accepted','rejected'].includes(m.type))finish(j,m.type);
}
$('lang').onclick=()=>chrome.storage.local.set({lang:lang?'km':'en'});
$('mode').onchange=()=>chrome.storage.local.set({v31method:$('mode').value});
$('reconnect').onclick=async e=>{
  e.stopPropagation();
  if(!e.isTrusted||!port||closed||job)return;
  try{await chrome.action.openPopup()}
  catch{$('status').textContent=lang?'Click the SakuraFPS icon in the browser toolbar and pair.':'ចុចរូប SakuraFPS នៅរបារខាងលើ រួចបញ្ចូលកូដភ្ជាប់។'}
};
$('drop').onclick=e=>{
  if(!e.isTrusted||job||availability||!permitted()||e.target.closest('#cancel,#reset,#save'))return;
  $('file').click();
};
$('file').onchange=e=>{if(e.isTrusted&&e.target.files.length)select([...e.target.files]);e.target.value=''};
for(const name of ['dragenter','dragover','dragleave','drop'])window.addEventListener(name,e=>{
  e.preventDefault();e.stopPropagation();if(name==='dragleave'&&e.relatedTarget)return;
  document.body.classList.toggle('drag',!job&&!availability&&permitted()&&(name==='dragover'||name==='dragenter'));
  if(name==='drop'&&e.isTrusted)select([...e.dataTransfer.files]);
});

$('cancel').onclick=cancel;$('reset').onclick=release;
window.onkeydown=e=>{if(e.key==='Escape')cancel()};
window.onpagehide=()=>{closed=true;if(!job?.claimed||!job.review)release();port?.close()};
async function refresh(){
  pref=await chrome.storage.local.get({v3enabled:false,cloud:true,auto:true,lang:'km',v31method:'obx',captionCredit:false,captionMention:false});
  if(!configured){
    $('mode').value=pref.v31method==='optimize'?'optimize':'obx';
    configured=true;
  }
  const next=(await chrome.storage.session.get('auth')).auth;
  // The API needs at least 30 seconds left to accept a new job.
  const cutoff=job?0:31000;
  auth=next?.origin===api&&next.expires>Date.now()+cutoff?next:null;
  lang=Number(pref.lang==='en');
  clearTimeout(expiryTimer);
  if(auth)expiryTimer=setTimeout(refresh,auth.expires-Date.now()-cutoff+100);
  if(!permitted()&&!job?.claimed)cancel();
  render();
}
window.addEventListener('message',async function bind(e){
  if(closed||port||e.origin!==site||e.source!==parent||window===top||e.data?.type!=='sakura-bind'||e.ports.length!==1)return;
  const {nonce,doc}=e.data;
  const paired=await chrome.runtime.sendMessage({type:'pair',nonce,doc}).catch(()=>false);
  if(!paired||closed||port)return;
  window.removeEventListener('message',bind);
  port=e.ports[0];port.onmessage=reply;
  chrome.storage.onChanged.addListener(refresh);
  await refresh();send('ready');
  // Supply the isolated badge with the bundled font without exposing a new web resource.
  fetch('fonts/kantumruy-pro-khmer.woff2').then(r=>r.arrayBuffer()).then(bytes=>{
    if(!closed)port.postMessage({type:'badgeFont',bytes},[bytes]);
  }).catch(()=>{});
  new ResizeObserver(()=>send('height',{value:document.body.offsetHeight+5})).observe(document.body);
});
