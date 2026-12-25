import {recoveryWorker} from './recover.js';
import {khmer} from './js/khmer.js';
import {modeOk,uuid} from './protocol.js';
const $=id=>document.getElementById(id);
const prefs={lang:'km',mode:'obx',enabled:false,autoProcess:false,autoAttach:false};
const t=(km,en)=>prefs.lang==='en'?en:km;
const method=m=>m==='optimize'?'SakuraFPS + Optimize':'SakuraFPS';
const bytes=n=>(n/1e6).toFixed(3)+' MB';
let port,current,resize,notice='',closed=false;
const stages={
  pending:['បានជ្រើសរើស','Selected'],inspect:['កំពុងពិនិត្យវីដេអូ','Inspecting video'],
  prepare:['កំពុងរៀបចំ','Processing'],processed:['បានរៀបចំ MP4 រួច','Processed'],
  attaching:['កំពុងភ្ជាប់ MP4','Attaching'],accepted:['TikTok បានទទួល MP4','Accepted by TikTok'],
  unknown:['មិនអាចបញ្ជាក់ការទទួល','Could not confirm'],failed:['ការរៀបចំបរាជ័យ','Processing failed'],
  canceled:['បានបោះបង់','Canceled']
};
const reasons={
  count:['សូមជ្រើសវីដេអូតែមួយ។','Choose one video at a time.'],
  invalid:['ឯកសារទទេ ឬមិនគាំទ្រ។ សូមជ្រើសវីដេអូពេញលេញ។','Empty or unsupported input. Choose a complete video.'],
  missing:['រកមិនឃើញប្រអប់វីដេអូ។','No supported video input found.'],
  ambiguous:['មិនអាចកំណត់ប្រអប់បង្ហោះត្រឹមត្រូវ។','Cannot identify a unique upload form.'],
  busy:['មានឯកសារ សេចក្ដីព្រាង ឬការបង្ហោះកំពុងដំណើរការ។','The form is busy or already contains a selection or draft.'],
  changed:['ផ្ទាំង ទំព័រ គណនី ឬប្រអប់បង្ហោះបានប្ដូរ។','Tab, route, account or uploader changed.'],
  spent:['បានសាកភ្ជាប់រួចនៅទំព័រនេះ។','A handoff has already been attempted on this page.'],
  rejected:['ទំព័រមិនបានបញ្ជាក់ថាទទួលឯកសារ។','The page did not confirm the selection.'],
  unconfirmed:['គ្មានសញ្ញាគ្រប់គ្រាន់ពី TikTok។','No reliable preview or upload signal.'],
  timeout:['អស់ពេលរង់ចាំ។ សូមសាកឯកសារខ្លីជាងនេះ។','Timed out. Try a shorter file.'],
  worker:['មិនអាចចាប់ផ្ដើមការងារបាន។ សូមផ្ទុក Extension និងទំព័រឡើងវិញ។','Local worker failed. Reload the extension and the upload page.'],
  hostError:['មិនអាចបើកកម្មវិធីបម្រុង។ សូមផ្ទុក Extension ឡើងវិញ រួចបើកផ្ទាំងបង្ហោះថ្មី។','Local recovery unavailable. Reload the extension, then open a new upload tab.'],
  moduleError:['មិនអាចផ្ទុកកូដរៀបចំ។ ពន្លា ZIP ទាំងមូល រួចផ្ទុក Extension ឡើងវិញ។','Processing modules unavailable. Extract the complete ZIP and reload the extension.'],
  transferError:['មិនអាចអានឯកសារក្នុង Worker។ រក្សាទុកច្បាប់ចម្លងក្នុងម៉ាស៊ីន រួចជ្រើសវាម្ដងទៀត។','Cannot transfer the file locally. Save a local copy and select it again.'],
  converter:['មិនអាចបើក FFmpeg/WASM។ ពិនិត្យថត vendor ហើយផ្ទុក Extension ឡើងវិញ។','Cannot load FFmpeg/WASM. Check the vendor folder and reload the extension.'],
  draft:['TikTok មានវីដេអូមិនទាន់រក្សាទុក។ សូមពិនិត្យសេចក្ដីព្រាងនោះជាមុន។','TikTok has an unsaved edit. Review the draft first.'],
  verify:['មិនអាចផ្ទៀងផ្ទាត់លទ្ធផល MP4។','Could not verify the MP4 result.']
};
function reason(id){return reasons[id]?t(...reasons[id]):''}
function translate(msg){
  if(!msg) return '';
  if(msg.includes('converter is unavailable')) return reason('converter');
  if(msg.includes('OBX is unavailable')) return reason('moduleError');
  return t(khmer(msg),msg.replaceAll('OBX','SakuraFPS').replace(' Use Prepare for streaming.',''));
}
function layout(){
  if(!closed) port?.postMessage({type:'height',value:document.body.offsetHeight+2});
}
function progress(j,value) {
  const bar=$('progress');
  if(!Number.isFinite(value)) {
    bar.removeAttribute('value');
    $('percent').textContent='';
  } else {
    const n=j.output?100:Math.max(0,Math.min(99,Math.floor(value*100)));
    bar.value=n;
    $('percent').textContent=n+'%';
  }
}
function render(){
  const j=current,s=j?.state;
  const choosing=!j||['failed','canceled'].includes(s);
  const auto=j&&!choosing?j.auto:prefs.autoAttach;
  const immediate=j&&!choosing?j.immediate:prefs.autoProcess;
  document.documentElement.lang=t('km','en');
  document.body.dataset.state=s||'ready';
  $('method').textContent=method(j&&!choosing?j.mode:prefs.mode);
  $('auto').textContent='Auto Processing '+(immediate?'ON':'OFF')+'  ·  Auto Attach '+(auto?'ON':'OFF');
  $('pick').hidden=!choosing;
  $('title').textContent=t('ជ្រើស ឬអូសវីដេអូមកទីនេះ','Choose or drop one video here');
  $('hint').textContent=(immediate?'':t('ចុចចាប់ផ្ដើមក្រោយជ្រើស។ ','Press Start after selecting. '))+
    (auto?t('SakuraFPS នឹងរៀបចំវីដេអូ ហើយបញ្ជូន MP4 ដែលរួចរាល់ទៅ TikTok ដោយស្វ័យប្រវត្តិ។ ការបង្ហោះអាចចាប់ផ្ដើមភ្លាម។ អ្នកជាអ្នកចុច Post ផ្ទាល់។','SakuraFPS will automatically send the processed MP4 to TikTok. Uploading may start immediately. Only you click Post.'):
      t('រៀបចំក្នុងឧបករណ៍។ អ្នកជ្រើសពេលភ្ជាប់ឯកសារទៅ TikTok។','Process locally. You choose when to attach to TikTok.'));
  $('warning').textContent=t('វិធីទាំងពីរកែប្រែកញ្ចប់សំឡេង AAC ចំនួន ៤ ចុងក្រោយនៃខ្សែសំឡេងទីមួយ។ កម្មវិធីខ្លះអាចចាក់សំឡេងនៅចុងវីដេអូមានបញ្ហា។ សូមរក្សាឯកសារដើម ហើយសាកស្ដាប់ផ្នែកចុងក្រោយមុនបង្ហោះ។','Both methods change the last four AAC packets of the first audio track. Some players may have trouble with the ending. Keep the original and listen to the end before posting.');
  $('work').hidden=!j;
  $('cancel').textContent=t('បោះបង់','Cancel');
  $('cancel').hidden=!['pending','inspect','prepare'].includes(s);
  $('start').textContent=t('ចាប់ផ្ដើម','Start');
  $('start').hidden=s!=='pending'||!j.reserved;
  $('save').textContent=t('ទាញយក MP4','Download MP4');
  $('save').hidden=!j?.output;
  $('reset').hidden=s!=='processed';
  $('reset').textContent=t('ជ្រើសវីដេអូថ្មី','Choose another');
  $('use').hidden=s!=='processed'||!!j.block||j.auto||j.sent;
  $('use').textContent=t('ប្រើ MP4 នេះលើ TikTok','Use this MP4 on TikTok');
  let msg=reason(notice);
  if(j){
    $('filename').textContent=j.outName||j.name;
    $('stage').textContent=s==='prepare'&&j.phase?translate(j.phase):t(...stages[s]);
    $('progress').hidden=!['inspect','prepare','processed'].includes(s);
    $('percent').hidden=$('progress').hidden;
    const m=j.after||j.info;
    $('stats').textContent=m?(j.output?t('បានរៀបចំ 100% · ','Processed 100% · '):'')+[m.width+' × '+m.height,Number(m.fps.toFixed(3))+' FPS',
      (m.converted?t('ប្រហែល ','Approx. '):'')+m.frames+t(' ហ្វ្រេម',' frames'),bytes(j.inputSize)+(j.output?' → '+bytes(j.output.size):'')].join(' · '):bytes(j.inputSize);
    if(s==='failed') msg=(reason(j.error)||translate(j.error))+(j.diagnostic?' ['+j.diagnostic+']':'');
    if(j.block==='draft'&&['pending','inspect','prepare'].includes(s)) msg=reason('draft');
    else if(j.recovery&&['inspect','prepare'].includes(s)) msg=t('កំពុងប្រើ Worker បម្រុងក្នុងឧបករណ៍…','Using the local recovery worker…');
    if((s==='processed'&&j.block)||s==='unknown') msg=reason(j.block)+' '+t('សូមពិនិត្យទម្រង់ TikTok មុនជ្រើស MP4 ដោយដៃ។ មិនផ្ញើម្ដងទៀតទេ។','Check the TikTok form before selecting a saved MP4 manually. No automatic retry.');
    if(s==='processed'&&!j.auto&&!j.block) msg=t('ការភ្ជាប់អាចចាប់ផ្ដើមបង្ហោះភ្លាម។','Attaching may start uploading immediately.');
    if(s==='attaching'||s==='accepted'||s==='unknown') msg+=(msg?' ':'')+t('គ្រប់គ្រងការបង្ហោះក្នុង TikTok។ ពិនិត្យវីដេអូ និងចុច Post ផ្ទាល់។','Manage the upload in TikTok. Review the video and click Post yourself.');
  }
  $('message').textContent=msg;
  layout();
}
function stop(j){
  clearTimeout(j.watch);
  clearInterval(j.clock);
  j.worker?.terminate();
  j.worker=null;
  j.file=null;
}
function release(){
  const j=current;
  if(!j) return;
  current=null;
  stop(j);
  if(j.url) URL.revokeObjectURL(j.url);
  $('save').removeAttribute('href');
  j.output=null;
  port?.postMessage({type:'release',id:j.id});
}
function cancel(){
  if(!['pending','inspect','prepare'].includes(current?.state)) return;
  const j=current;
  release();
  current={id:j.id,name:j.name,inputSize:j.inputSize,state:'canceled'};
  render();
  $('pick').focus();
}
function fail(j,error){
  if(current!==j||j.sent) return;
  if(j.start) elapsed(j);
  stop(j);
  j.state='failed';
  j.error=error||'worker';
  port.postMessage({type:'release',id:j.id});
  render();
}
function arm(j,ms=120000){
  clearTimeout(j.watch);
  j.watch=setTimeout(()=>fail(j,'timeout'),ms);
}
function elapsed(j){$('elapsed').textContent=((performance.now()-j.start)/1000).toFixed(1)+' s'}
function attach(j,manual){
  if(j!==current||j.state!=='processed'||j.sent||j.block||!j.output||closed||!prefs.enabled) return;
  if(!manual&&(!prefs.autoAttach||!j.auto)) return;
  j.state='attaching';
  j.sent=true;
  render();
  j.watch=setTimeout(()=>reply({id:j.id,type:'unknown',reason:'unconfirmed'}),16000);
  try {
    // Structured clone over the paired channel. Only the verified Blob crosses.
    port.postMessage({type:manual?'manual':'auto',id:j.id,file:j.output,name:j.outName,size:j.output.size});
  } catch {reply({id:j.id,type:'unknown',reason:'unconfirmed'})}
}
function recover(j,kind,cause){
  if(current!==j||j.state!==kind||j.sent) return;
  const code=['SecurityError','DataCloneError','InvalidStateError','load','decode','module','startup'].includes(cause)?cause:'worker';
  j.diagnostic=kind+' / '+code;
  if(j.recovery) return fail(j,code==='DataCloneError'?'transferError':'moduleError');
  clearTimeout(j.watch);
  clearInterval(j.clock);
  j.worker?.terminate();
  j.worker=null;
  j.recovery=true;
  run(j,kind);
}
function run(j,kind){
  if(current!==j||closed) return;
  j.state=kind;
  j.phase='';
  if(kind==='inspect'){
    j.start??=performance.now();
    elapsed(j);
  }
  clearInterval(j.clock);
  j.clock=setInterval(()=>elapsed(j),250);
  progress(j);
  render();
  if(j.recovery) arm(j);
  else {
    clearTimeout(j.watch);
    j.watch=setTimeout(()=>recover(j,kind,'startup'),120000);
  }
  try{
    const worker=j.worker=j.recovery?recoveryWorker():new Worker(new URL('js/worker.js',import.meta.url),{type:'module'});
    worker.onerror=e=>{e.preventDefault();if(j.worker===worker) recover(j,kind,'load')};
    if(!j.recovery) worker.addEventListener('messageerror',()=>{if(j.worker===worker) recover(j,kind,'decode')});
    worker.onmessage=({data})=>{
      if(current!==j||worker!==j.worker||j.state!==kind) return;
      if(data.type==='progress'){
        arm(j);
        j.phase=data.text;
        $('stage').textContent=translate(data.text);
        progress(j,data.fraction);
        return;
      }
      worker.terminate();
      j.worker=null;
      const r=data.result;
      // Never retry a parser or verifier rejection, or change the chosen mode.
      if(!j.recovery&&data.type==='error'&&/^(The video converter is unavailable|OBX is unavailable)/.test(data.message)) return recover(j,kind,'module');
      if(data.type!=='done'||!r) return fail(j,data.message||'verify');
      if(kind==='inspect'){
        const problem=r.obxProblem||(j.mode==='optimize'&&r.optimize?.reason);
        if(problem||!r.optimize) return fail(j,problem||'invalid');
        const {preview,...info}=r;
        j.info=info;
        return run(j,'prepare');
      }
      if(r.mode!==j.mode||r.unchanged!==false||!(r.file instanceof Blob)||!r.file.size||
         r.file.type!=='video/mp4'||r.after?.size!==r.file.size||!(r.after.frames>0)) return fail(j,'verify');
      stop(j);
      elapsed(j);
      j.output=r.file;
      j.after=r.after;
      j.outName=(j.name.replace(/\.[^.]+$/,'')||'video')+(j.mode==='obx'?'_SakuraFPS.mp4':'_SakuraFPS_Optimize.mp4');
      j.url=URL.createObjectURL(j.output);
      $('save').href=j.url;
      $('save').download=j.outName;
      j.state='processed';
      progress(j,1);
      render();
      if(j.auto&&!j.block) attach(j,false);
    };
    worker.postMessage(kind==='inspect'?{kind,file:j.file}:
      {kind,file:j.file,mode:j.mode,options:{software:!!j.info.optimize?.software}});
  }catch(e){recover(j,kind,e.name)}
}
function select(files){
  if(!port||closed||!prefs.enabled||!modeOk(prefs.mode)||$('pick').hidden||document.hidden) return;
  release();
  const file=files[0];
  notice=files.length!==1?'count':!file?.size?'invalid':'';
  if(notice) return render();
  const j=current={file,name:file.name,inputSize:file.size,id:crypto.randomUUID(),mode:prefs.mode,
    immediate:prefs.autoProcess===true,auto:prefs.autoAttach===true,state:'pending'};
  $('elapsed').textContent='';
  arm(j,8000);
  port.postMessage({type:'reserve',id:j.id,mode:j.mode,auto:j.auto});
  render();
  $('cancel').focus({preventScroll:true});
}
function reply(m){
  const j=current;
  if(!j||j.id!==m?.id||closed) return;
  if(m.type==='reserved'&&!j.reserved&&j.state==='pending'){
    clearTimeout(j.watch);
    j.reserved=true;
    j.block=m.reason;
    if(j.immediate) run(j,'inspect');
    else render();
  } else if(j.state==='attaching'&&['blocked','unknown','accepted','manual'].includes(m.type)){
    clearTimeout(j.watch);
    if(m.type==='manual'){
      j.auto=false;
      j.sent=false;
      j.state='processed';
    } else {
      j.state=m.type==='blocked'?'processed':m.type;
      j.block=m.reason;
    }
    render();
  }
}
function shutdown(){
  closed=true;
  release();
  port?.close();
  resize?.disconnect();
  $('controls').hidden=true;
}
function change(changes,area){
  if(area!=='local') return;
  for(const key of Object.keys(prefs)) if(changes[key]) prefs[key]=changes[key].newValue;
  if(!prefs.enabled) return shutdown();
  if(current&&!prefs.autoAttach) current.auto=false;
  render();
}
$('pick').onclick=e=>{if(e.isTrusted) $('file').click()};
$('file').onchange=e=>{
  const chosen=Array.from(e.target.files);
  e.target.value='';
  if(e.isTrusted&&chosen.length) select(chosen);
};
for(const type of ['dragenter','dragover','dragleave','drop']) $('pick').addEventListener(type,e=>{
  e.preventDefault();
  e.stopPropagation();
  $('pick').classList.toggle('drag',type==='dragenter'||type==='dragover');
  if(type==='drop'&&e.isTrusted) select(Array.from(e.dataTransfer.files));
});
window.ondragover=window.ondrop=e=>e.preventDefault();
$('start').onclick=e=>{if(e.isTrusted&&current?.state==='pending'&&current.reserved) run(current,'inspect')};
$('cancel').onclick=cancel;
$('reset').onclick=()=>{release();render();$('pick').focus()};
$('use').onclick=e=>{if(e.isTrusted&&current) attach(current,true)};
window.onkeydown=e=>{if(e.key==='Escape') cancel()};
window.onpagehide=shutdown;
window.addEventListener('message',async function bind(e){
  if(closed||port||e.origin!=='https://www.tiktok.com'||e.source!==parent||window===top||
     e.data?.type!=='sakura-bind'||!uuid(e.data.nonce)||e.ports.length!==1) return;
  const {nonce,doc}=e.data;
  const valid=await chrome.runtime.sendMessage({type:'pair',nonce,doc}).catch(()=>false);
  if(valid!==true||closed||port) return;
  window.removeEventListener('message',bind);
  port=e.ports[0];
  Object.assign(prefs,await chrome.storage.local.get(prefs));
  if(!prefs.enabled) return shutdown();
  chrome.storage.onChanged.addListener(change);
  port.onmessage=e=>reply(e.data);
  port.postMessage({type:'ready'});
  $('boot').hidden=true;
  $('controls').hidden=false;
  resize=new ResizeObserver(layout);
  resize.observe(document.body);
  render();
});
