import {$,init,t,states,prefs,mode,setMode} from './common.js';
import {khmer} from './js/khmer.js';

const bar=document.querySelector('progress');
const size=n=>(n/1e6).toFixed(3)+' MB';
const label=m=>m==='optimize'?'SakuraFPS + Optimize':'SakuraFPS';
function translate(text) {
  if(!text) return '';
  if(text==='Studio busy') return t('Studio មួយទៀតកំពុងដំណើរការ។ សូមសាកម្ដងទៀតពេលចប់។','Another Studio tab is busy. Retry when it finishes.');
  if(text==='Checking video…') return t('កំពុងពិនិត្យវីដេអូ…',text);
  if(text.includes('converter is unavailable')||text.includes('OBX is unavailable'))
    return t('ខ្វះឯកសារកម្មវិធី។ សូមពន្លា Extension ពេញលេញ រួចផ្ទុកឡើងវិញ។','Local module unavailable. Extract the full extension and reload it.');
  return t(khmer(text),text.replaceAll('OBX','SakuraFPS').replace(' Use Prepare for streaming.',''));
}
const stats=m=>[size(m.size),m.width+' × '+m.height,m.codec,m.duration.toFixed(3)+' s',
  (m.variable?t('ប្រែប្រួល ','Variable '):'')+Number(m.fps.toFixed(3))+' FPS',
  (m.converted?t('ប្រហែល ','Approx. '):'')+m.frames+t(' ហ្វ្រេម',' frames')].join(' · ');

let file,info,last,job,state='ready',error='',phase='',percent=null,serial=0;
function player(id,blob) {
  const video=$(id);
  video.pause();
  if(video.hasAttribute('src')) URL.revokeObjectURL(video.src);
  video.removeAttribute('src');
  video.load();
  video.nextElementSibling.hidden=true;
  if(blob) video.src=URL.createObjectURL(blob);
}
for(const id of ['original','output']) {
  $(id).onerror=()=>{if($(id).hasAttribute('src')) $(id).nextElementSibling.hidden=false};
  $(id).onplay=()=>$(id==='original'?'output':'original').pause();
}
function plan() {
  if(!info) return '';
  const p=info.optimize;
  if(info.obxProblem) return translate(info.obxProblem);
  if(mode()==='obx') return info.converted?t('បម្លែងទៅជា MP4 តាមតម្រូវការ','Convert to MP4 as needed'):
    t('ចម្លងវីដេអូដើម','Keep original video');
  if(p.reason) return translate(p.reason);
  return (p.sourceBitrate/1e6).toFixed(2)+' Mbps · '+t('គោលដៅ ','Target ')+p.bitrate/1e6+' Mbps · '+
    (p.skip?t('រំលងបើអាចចម្លងបាន','Skip if compatible'):p.software?'FFmpeg / WASM':t('បន្ថយ Bitrate','Reduce bitrate'));
}
function render() {
  const busy=!!job;
  $('methods').disabled=$('file').disabled=$('pick').disabled=busy;
  if(!busy) setMode(prefs.mode);
  $('state').textContent=t(...states[state]);
  $('filename').textContent=file?.name||'';
  $('source').hidden=!file;
  $('warning').hidden=!file;
  $('meta').textContent=info?stats(info):'';
  $('plan').textContent=plan();
  $('start').hidden=busy;
  $('start').disabled=!file||!!info?.obxProblem||!!(mode()==='optimize'&&info?.optimize.reason);
  $('start').textContent=['failed','canceled'].includes(state)?t('ព្យាយាមម្ដងទៀត','Retry'):t('ចាប់ផ្ដើម','Start');
  $('cancel').hidden=!job;
  $('job').hidden=!job&&state!=='completed';
  $('phase').textContent=state==='completed'?t('បានបញ្ចប់','Completed'):translate(phase);
  $('error').textContent=translate(error);
  $('result').hidden=!last;
  if(!last) return;
  $('heading').textContent=(state==='completed'?t('លទ្ធផល','Result'):t('លទ្ធផលមុន','Previous result'))+' · '+label(last.mode);
  $('name').textContent=last.name;
  $('sizes').textContent=t('ដើម ','Original ')+size(last.before.size)+' → MP4 '+size(last.file.size);
  $('after').textContent=stats(last.after);
}
function progress(n) {
  percent=Number.isFinite(n)?Math.floor(100*Math.min(state==='completed'?1:.99,Math.max(0,n))):null;
  if(percent===null) bar.removeAttribute('value');
  else bar.value=percent/100;
  $('percent').textContent=percent===null?'':percent+'%';
}
function stop() {
  clearTimeout(job?.timeout);
  clearInterval(job?.clock);
  job?.worker?.terminate();
  job?.release?.();
  job=null;
}
function run(kind) {
  if(job||!file) return;
  $('original').pause();
  $('output').pause();
  const current=job={id:++serial,kind,mode:mode()};
  state=kind;
  phase=kind==='inspect'?'Checking video…':'Reading the video…';
  error='';
  progress();
  const start=performance.now();
  function elapsed() {$('elapsed').textContent=((performance.now()-start)/1000).toFixed(1)+' s'}
  elapsed();
  current.clock=setInterval(elapsed,250);
  render();
  $('cancel').focus();
  function fail(message) {
    if(job!==current) return;
    stop();
    state='failed';
    error=message||'Local processing failed. Try a shorter MP4.';
    progress();
    render();
  }
  function arm() {
    clearTimeout(current.timeout);
    current.timeout=setTimeout(()=>fail('Processing stalled. Try a shorter video or close other apps to free up memory.'),90000);
  }
  // Also serialize processing across manually duplicated Studio tabs.
  navigator.locks.request('sakura-media',{ifAvailable:true},lock=>{
    if(job!==current) return;
    if(!lock) return fail('Studio busy');
    return new Promise(resolve=>{
      current.release=resolve;
      launch();
    });
  }).catch(()=>fail());
  function launch() {
    arm();
    const worker=current.worker=new Worker(new URL('js/worker.js',import.meta.url),{type:'module'});
    worker.onmessageerror=()=>fail();
    worker.onerror=e=>{e.preventDefault();fail()};
    worker.onmessage=({data})=>{
      if(job?.id!==current.id) return;
      if(data.type==='progress') {
        arm();
        phase=data.text;
        $('phase').textContent=translate(phase);
        progress(data.fraction);
        return;
      }
      const r=data.result;
      if(data.type!=='done'||!r) return fail(data.message);
      if(kind==='inspect') {
        info=r;
        player('original',r.preview||file);
        state='ready';
      } else {
        if(!(r.file instanceof Blob)||!r.after||r.mode!==current.mode) return fail();
        const name=(file.name.replace(/\.[^.]+$/,'')||'video')+(r.mode==='optimize'?'_SakuraFPS_Optimize.mp4':'_SakuraFPS.mp4');
        player('output',r.file);
        last={...r,name};
        $('save').href=$('output').src;
        $('save').download=name;
        state='completed';
        progress(1);
      }
      elapsed();
      stop();
      render();
      $(kind==='inspect'?'start':'heading').focus();
    };
    worker.postMessage(kind==='inspect'?{kind,file}:{kind,file,mode:current.mode,options:{software:!!info.optimize.software}});
  }
}
function select(f) {
  if(!f||job) return;
  file=f;
  info=null;
  player('original',file);
  run('inspect');
}
$('pick').onclick=()=>$('file').click();
$('file').onchange=e=>{select(e.target.files[0]);e.target.value=''};
window.ondragover=e=>{e.preventDefault();if(!job) document.body.classList.add('drag')};
window.ondragleave=()=>document.body.classList.remove('drag');
window.ondrop=e=>{
  e.preventDefault();
  document.body.classList.remove('drag');
  if(job) return;
  if(e.dataTransfer.files.length===1) select(e.dataTransfer.files[0]);
  else $('error').textContent=t('សូមជ្រើសឯកសារតែមួយ។','Choose one file.');
};
$('start').onclick=()=>run(info?'prepare':'inspect');
$('cancel').onclick=()=>{
  if(!job) return;
  stop();
  state='canceled';
  progress();
  render();
  $('start').focus();
};
window.onkeydown=e=>{if(e.key==='Escape') $('cancel').click()};
window.onpagehide=()=>{stop();player('original');player('output')};
await init(render);
