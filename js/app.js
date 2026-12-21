import {mediaLabel} from './khmer.js';
import {initLanguage,localize,setCopy,workerCopy} from './language.js';
import {monitorOffline} from './offline.js';

const $=id=>document.getElementById(id);
const method=()=>document.querySelector('input[name="method"]:checked').value;
const short=n=>Number.isFinite(n)?Number(n.toFixed(3)).toString():localize('មិនស្គាល់','Unknown');
const size=n=>n<1e6?short(n/1000)+' KB':short(n/1e6)+' MB';
const resolution=m=>m.width+' × '+m.height;
const rate=m=>m.variable?localize('ប្រែប្រួល','Variable'):short(m.fps)+' FPS';
const duration=seconds=>{
  if(!Number.isFinite(seconds)) return localize('មិនស្គាល់','Unknown');
  const ms=Math.round(seconds*1000);
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+
    (ms%1000?'.'+String(ms%1000).padStart(3,'0').replace(/0+$/,''):'');
};
let source,info,result,active,shareFile,offlineMissing=[],failedOBX=false;
let sourceURL='',resultURL='';
function message(km,en=km,error=false) {
  setCopy('status',km,en);
  $('status').classList.toggle('error',error);
}
function setPlayer(which,file,previous) {
  const video=$(which);
  video.pause();
  video.removeAttribute('src');
  video.load();
  if(previous) URL.revokeObjectURL(previous);
  $(which==='output'?'output-note':'source-note').hidden=true;
  if(!file) return '';
  const url=URL.createObjectURL(file);
  video.muted=true;
  video.src=url;
  return url;
}
for(const [id,note] of [['original','source-note'],['output','output-note']]) {
  $(id).addEventListener('error',()=>{
    if(!$(id).hasAttribute('src')) return;
    $(note).hidden=false;
    if(id==='original' && info && !info.obxProblem) {
      setCopy(note,'មិនអាចមើលវីដេអូជាមុនបានទេ។ អ្នកនៅតែអាចចុច «ចាប់ផ្ដើម» បាន។','Preview unavailable. You can still press Start.');
    } else setCopy(note,'កម្មវិធីរុករកនេះមិនអាចចាក់វីដេអូជាមុនបានទេ។ សូមពិនិត្យថាកម្មវិធីចាក់វីដេអូគាំទ្រកូឌិកនេះឬអត់។','This browser cannot preview the video. Check that your player supports this codec.');
  });
  $(id).addEventListener('play',()=>$(id==='output'?'original':'output').pause());
}
function metadata(m) {
  const list=$('metadata');
  list.replaceChildren();
  $('quick').textContent=resolution(m)+' · '+rate(m)+' · '+size(m.size);
  for(const [key,value] of [
    [localize('កម្រិតភាពច្បាស់','Resolution'),resolution(m)],[localize('អត្រាហ្វ្រេម','Frame rate'),rate(m)],
    [localize('រយៈពេល','Duration'),duration(m.duration)],
    [localize('វីដេអូ','Video'),localize(mediaLabel(m.codec),m.codec)],[localize('ចំនួនហ្វ្រេម','Frames'),m.frames.toLocaleString(document.documentElement.lang)],
    [localize('ទំហំឯកសារ','File size'),size(m.size)],
    [localize('មុំបង្វិល','Rotation'),m.rotation+'°'],[localize('សំឡេង','Audio'),localize(mediaLabel(m.audio),m.audio)]
  ]) {
    const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=key;dd.textContent=value;
    div.append(dt,dd);list.append(div);
  }
}
function available() {
  const missing=offlineMissing.includes('js/obx.js');
  const obxReason=failedOBX||missing?'OBX is unavailable. Check the local OBX module or use Prepare for streaming.':info?.obxProblem||'';
  $('obx').disabled=!!obxReason;
  $('obx').classList.toggle('unsupported',!!obxReason);
  $('obx-description').textContent=obxReason ? localize(...workerCopy(obxReason)) : '';
  const plan=info?.optimize;
  const missingEncoder=offlineMissing.some(key=>['vendor/ffmpeg-core.js','vendor/ffmpeg-core.wasm','js/formats.js'].includes(key));
  const reason=plan?.reason||(plan?.software && missingEncoder?'The video converter is unavailable. Reconnect and reload the page.':'');
  const optimize=$('optimize');
  optimize.disabled=!!(obxReason||reason);
  optimize.classList.toggle('unsupported',optimize.disabled);
  let detail='';
  if(!obxReason && reason) detail=localize(...workerCopy(reason));
  else if(!obxReason && optimize.checked) {
    if(plan?.skip) detail=info.converted?localize('បម្លែងទៅជា MP4','Convert to MP4'):localize('រក្សា Bitrate ដើម','Keep original bitrate');
    else detail=localize('គោលដៅ ','Target ')+(plan?plan.bitrate/1e6:'7–10')+' Mbps';
  }
  $('optimize-description').textContent=detail;
}
const main=document.querySelector('main');
const steps=document.querySelectorAll('.steps li');
function setView(view) {
  if(main.dataset.view===view) return;
  main.dataset.view=view;
  const current={choose:0,inspect:0,method:1,prepare:2,finished:2}[view];
  steps.forEach((step,i)=>{
    step.classList.toggle('complete',i<current || view==='finished');
    if(i===current) step.setAttribute('aria-current','step');
    else step.removeAttribute('aria-current');
  });
}

function showJob(job) {
  const inspecting=job.task.kind==='inspect';
  const label=job.task.mode==='optimize'?'SakuraFPS + Optimize':'SakuraFPS';
  setCopy('job-kind',inspecting?'កំពុងពិនិត្យឯកសារ':label,inspecting?'Checking file':label);
  setCopy('job-title',inspecting?'កំពុងពិនិត្យវីដេអូ':'កំពុងរៀបចំវីដេអូ',inspecting?'Checking video':'Preparing video');
  $('job-name').textContent=job.task.file.name;
  $('job-metrics').hidden=inspecting;
  if(!inspecting) {
    $('job-size').textContent=size(info.size);
    $('job-duration').textContent=duration(info.duration);
    $('job-rate').textContent=rate(info);
  }
  const start=performance.now();
  $('elapsed').textContent='00:00';
  job.clock=setInterval(()=>{
    const seconds=Math.floor((performance.now()-start)/1000);
    $('elapsed').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  },1000);
  if(!inspecting) {
    $('job-title').focus({preventScroll:true});
    main.scrollIntoView({block:'nearest'});
  }
}

function render() {
  available();
  const busy=!!active;
  if(busy) setView(active.task.kind);
  else if(!result || main.dataset.view!=='finished') setView(source?'method':'choose');
  $('methods').disabled=busy;
  for(const id of ['file','replace','clear','picker']) $(id).disabled=busy;
  $('job').hidden=$('cancel').hidden=!busy;
  $('prepare').hidden=busy;
  $('prepare').disabled=busy||$(method()).disabled||!!(source&&!info);
  $('prepare').title=!source?localize('ជ្រើសរើសវីដេអូដើម្បីចាប់ផ្ដើម','Choose a video to get started'):'';
}
function progress(copy,fraction) {
  const bar=$('progress'), p=Number.isFinite(fraction)?Math.max(0,Math.min(1,fraction)):null;
  if($('phase').textContent!==localize(...copy)) {
    setCopy('phase',...copy);
    message('');
  }
  $('percent').textContent=p===null?'':Math.floor(100*p)+'%';
  if(p===null) bar.removeAttribute('value'); else bar.value=p;
}
function clearInput() {
  source=info=null;
  $('file').value='';
  $('selected').hidden=true;
  $('picker').hidden=false;
  $('metadata').replaceChildren();
  sourceURL=setPlayer('original',null,sourceURL);
  message('');
  render();
}
function clearOutput() {
  $('result').hidden=true;
  $('save').removeAttribute('href');
  resultURL=setPlayer('output',null,resultURL);
  setCopy('share-status','');
  shareFile=result=null;
}
function showResult(r,fileName) {
  clearOutput();
  result=r;
  const suffix=r.mode==='optimize'?'_SakuraFPS_Optimize.mp4':'_SakuraFPS.mp4';
  const name=(fileName.replace(/\.[^.]+$/,'')||'video')+suffix;
  const heading=r.mode==='optimize'?['SakuraFPS + Optimize រួចរាល់','SakuraFPS + Optimize ready']:
    r.unchanged?['ឯកសាររួចរាល់ហើយ','File ready']:r.mode==='obx'?['បានផ្ទៀងផ្ទាត់ SakuraFPS រួចរាល់','SakuraFPS export verified']:
    r.mode==='compress'?['វីដេអូ H.264 រួចរាល់ហើយ','H.264 video ready']:['រួចរាល់សម្រាប់ចាក់តាមអ៊ីនធឺណិត','Ready for streaming'];
  setCopy('result-heading',...heading);
  $('result-name').textContent=name;
  resultURL=setPlayer('output',r.file,resultURL);
  $('save').href=resultURL;$('save').download=name;
  $('share').hidden=true;
  if(navigator.share&&navigator.canShare) {
    try {
      shareFile=new File([r.file],name,{type:'video/mp4'});
      $('share').hidden=!navigator.canShare({files:[shareFile]});
    } catch { shareFile=null; }
  }
  setView('finished');
  $('result').hidden=false;
  $('result-heading').focus({preventScroll:true});
  main.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
}
$('share').onclick=async()=>{
  const file=shareFile;
  if(!file) return;
  $('share').disabled=true;
  try { await navigator.share({files:[file]}); }
  catch(e) {
    if(file===shareFile && e.name!=='AbortError') setCopy('share-status','មិនអាចចែករំលែកបានទេ។ សូមរក្សាទុកឯកសារ MP4។','Unable to share. Save the MP4 instead.');
  } finally { $('share').disabled=false; }
};

function stop() {
  const last=active; active=null;
  if(!last) return;
  clearTimeout(last.watchdog);
  clearInterval(last.clock);
  last.worker?.terminate();
  last.controller.abort();
}
function run(task) {
  if(active) return;
  const job={controller:new AbortController(),task};
  active=job; message('');render();
  showJob(job);
  progress(task.kind==='inspect'?['កំពុងពិនិត្យវីដេអូ…','Checking video…']:['កំពុងរៀបចំវីដេអូ…','Preparing video…']);
  const arm=()=>{
    clearTimeout(job.watchdog);
    job.watchdog=setTimeout(()=>finish({type:'error',message:'Processing stalled. Try a shorter video or close other apps to free up memory.'}),90000);
  };
  function finish(data) {
    if(active!==job) return;
    if(data.type==='progress') { arm();progress(workerCopy(data.text),data.fraction);return; }
    stop();
    if(data.type==='error') {
      if(task.kind==='inspect') clearInput();
      if(data.message.includes('OBX is unavailable')) failedOBX=true;
      render();
      const [km,en]=workerCopy(data.message);
      message(km+(result?' អ្នកនៅតែអាចទាញយកលទ្ធផលមុនបាន។':''),
        en+(result?' You can still download the previous result.':''),true);
      return;
    }
    if(task.kind==='inspect') {
      info=data.result;
      $('details').setAttribute('aria-expanded','false');
      $('details').querySelector('b').textContent='+';
      metadata(info);
      sourceURL=setPlayer('original',info.preview||source,sourceURL);
      const notice=info.notice.replace('Only video and audio tracks are included in the prepared MP4.','').trim();
      if(notice) {
        const [km,en]=workerCopy(notice);
        setCopy('source-note',km+' ឯកសារដើមរបស់អ្នកនៅដដែល។',en+' Your original file is unchanged.');
        $('source-note').hidden=false;
      }
      render();
    } else {
      render();
      showResult(data.result,task.file.name);
      message(data.result.unchanged?'ឯកសាររួចរាល់ហើយ។ អ្នកអាចទាញយកឯកសារដើមនៅខាងក្រោម។':'បានផ្ទៀងផ្ទាត់រួចរាល់។ អ្នកអាចទាញយកឯកសារ MP4 នៅខាងក្រោម។',
        data.result.unchanged?'Your file is ready. Download the original below.':'Verified. Download your MP4 below.');
    }
  }
  async function fallback() {
    if(job.fallback||active!==job) return;
    job.fallback=true;
    job.worker?.terminate();
    try {
      const mod=await import('./processor.js');
      if(active!==job) return;
      const result=task.kind==='inspect'?await mod.inspectFile(task.file):
        await mod.prepareFile(task.file,task.mode,task.options,(text,fraction)=>finish({type:'progress',text,fraction}),job.controller.signal);
      finish({type:'done',result});
    } catch(e) { finish({type:'error',message:e.message||'This device could not process the file.'}); }
  }
  arm();
  try {
    job.worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    job.worker.onmessage=({data})=>{job.started=true;finish(data);};
    job.worker.onmessageerror=()=>finish({type:'error',message:'The browser could not transfer the result. Try a smaller file.'});
    job.worker.onerror=e=>{
      e.preventDefault();
      if(job.started) finish({type:'error',message:'Processing stopped. Try a smaller file or close other apps to free up memory.'});
      else fallback();
    };
    job.worker.postMessage(task);
  } catch { fallback(); }
}
function select(file) {
  if(!file||active) return;
  clearInput();
  source=file;
  $('name').textContent=file.name;
  $('picker').hidden=true;
  $('selected').hidden=false;
  run({kind:'inspect',file});
}
function cancel() {
  if(!active) return;
  const inspecting=active.task.kind==='inspect';
  stop();
  if(inspecting) clearInput();
  render();
  message('បានបោះបង់។ '+(result?'អ្នកនៅតែអាចទាញយកលទ្ធផលមុនបាន។':'ឯកសារដើមរបស់អ្នកនៅដដែល។'),
    result?'Canceled. You can still download the previous result.':'Canceled. Your original file is unchanged.');
  $(inspecting?'picker':'prepare').focus();
}
$('details').onclick=()=>{
  const open=$('details').getAttribute('aria-expanded')!=='true';
  $('details').setAttribute('aria-expanded',open);
  $('details').querySelector('b').textContent=open?'−':'+';
};
$('picker').onclick=$('replace').onclick=()=>{if(!active) $('file').click();};
$('file').onchange=event=>{const f=event.target.files?.[0];event.target.value='';select(f);};
$('clear').onclick=()=>{if(!active) {clearInput();$('picker').focus();}};
$('choose-next').onclick=()=>{if(!active) $('file').click();};
$('discard').onclick=()=>{clearOutput();render();message('');$(source?'prepare':'picker').focus();};
$('methods').addEventListener('input',()=>{message('');render();});
$('prepare').onclick=()=>{
  if(active) return;
  if(!source) return $('file').click();
  if(!info) return;
  $('original').pause();$('output').pause();
  run({kind:'prepare',file:source,mode:method(),options:{software:!!info.optimize?.software}});
};
$('cancel').onclick=cancel;
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guide').open)cancel();});
let depth=0;
const isFile=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
window.addEventListener('dragover',e=>{if(isFile(e)) e.preventDefault();});
window.addEventListener('dragenter',e=>{if(!active&&isFile(e)&&++depth===1) $('source').classList.add('drag');});
window.addEventListener('dragleave',e=>{if(isFile(e)&&!(depth=Math.max(0,depth-1)))$('source').classList.remove('drag');});
window.addEventListener('drop',e=>{
  e.preventDefault();depth=0;$('source').classList.remove('drag');
  if(active) return;
  if(e.dataTransfer.files.length===1)select(e.dataTransfer.files[0]);
  else message('សូមជ្រើសរើសវីដេអូតែមួយក្នុងមួយលើក។','Choose one video at a time.',true);
});
function dialog(cache) {
  setCopy('guide-title',cache?'ការកំណត់សម្រាប់ប្រើក្រៅបណ្ដាញ':'របៀបប្រើ',cache?'Offline settings':'How it works');
  $('about').hidden=cache;
  $('cache-info').hidden=!cache;
  $('guide').showModal();
}
$('help').onclick=()=>dialog(false);
$('offline').onclick=()=>dialog(true);
$('close-guide').onclick=()=>$('guide').close();
$('guide').onclick=e=>{if(e.target===$('guide')) {
  const rect=e.target.getBoundingClientRect();
  if(e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) e.target.close();
}};
window.addEventListener('pagehide',e=>{
  if(e.persisted) return;
  stop();
  if(sourceURL) URL.revokeObjectURL(sourceURL);
  if(resultURL) URL.revokeObjectURL(resultURL);
});
initLanguage(()=>{
  if(info) metadata(info);
  if(active?.task.kind==='prepare') $('job-rate').textContent=rate(info);
  render();
});
const retry=monitorOffline(({label,detail,ready,missing=[]})=>{
  setCopy('offline-text',...label);
  $('offline').dataset.ready=ready;
  setCopy('offline-detail',...detail);
  offlineMissing=missing;
  render();
});
$('retry').onclick=async()=>{
  $('retry').disabled=true;
  try {failedOBX=false; await retry();} finally {$('retry').disabled=false;}
};
