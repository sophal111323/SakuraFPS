(async()=>{
  const route=location.href;
  const supported=()=>window===top&&location.origin==='https://www.tiktok.com'&&
    !location.username&&!location.password&&/^\/tiktokstudio\/upload\/?$/.test(location.pathname);
  if(!supported()||!(await chrome.storage.local.get('enabled')).enabled) return false;
  if(globalThis.sakuraV2?.live()) return true;
  globalThis.sakuraV2?.close();

  // A private frame owns the picker. The host page never receives a source event.
  const panel=chrome.runtime.getURL('panel.html');
  const host=document.createElement('div'),frame=document.createElement('iframe');
  host.id='sakurafps-assistant';
  const root=host.attachShadow({mode:'closed'});
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(':host{all:initial;display:block;box-sizing:border-box;width:100%;min-width:0;max-width:940px;margin:10px auto;grid-column:1/-1;flex:0 0 auto}p{font:600 14px/1.6 system-ui,sans-serif;padding:16px;color:#51268c;background:#f6f1ff;border-radius:14px}iframe[hidden]{display:none}iframe{display:block;border:0;width:100%;height:var(--height,240px);background:transparent}');
  root.adoptedStyleSheets=[sheet];
  frame.title='SakuraFPS · MP4';
  frame.referrerPolicy='no-referrer';
  frame.src=panel;
  const nonce=crypto.randomUUID(),channel=new MessageChannel(),port=channel.port1;
  let paired=false,owner,job,closed=false,timer,launched=false,ready=false,ackTimer,bootTimer;
  const live=()=>!closed&&!!chrome.runtime?.id&&route===location.href&&supported()&&host.isConnected&&frame.isConnected;
  const send=(type,id,reason)=>{if(!closed) port.postMessage({type,id,reason})};
  const videoField=f=>f.accept.split(',').some(t=>['video/*','video/mp4','.mp4'].includes(t.trim().toLowerCase()))&&
    !f.closest('[data-e2e*="cover" i],[data-e2e*="avatar" i],[data-e2e*="caption" i]');
  const fields=()=>[...document.querySelectorAll('input[type=file]')].filter(videoField);
  const area=f=>f?.parentElement?.closest('[data-e2e*="upload" i],[class*="upload-card" i],[class*="upload-container" i],[class*="upload-zone" i],form,main')||f?.parentElement;
  const account=()=>{
    const el=document.querySelector('[data-e2e="profile-icon"] a[href*="/@"],a[data-e2e*="profile"][href*="/@"],[data-e2e="account-name"],[data-e2e="user-name"],[data-e2e="profile-icon"] img');
    return el?.getAttribute('href')||el?.getAttribute('src')||el?.textContent?.trim()||'';
  };
  const visible=el=>!!el?.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
  const shown=(box,selector)=>[...box.querySelectorAll(selector)].some(visible);
  const previews='video[src],video:has(source[src])';
  const activity='[role="progressbar"],progress,[data-e2e="upload-progress"]';
  const drafts='[data-e2e="upload-draft"],[data-e2e="video-preview"],[data-e2e="remove-video"],[data-e2e="replace-video"],[aria-busy=true]';
  const rejected='[role=alert],[data-e2e="upload-error"],[aria-invalid=true]';
  // The resume banner can be a sibling of the uploader, outside the form.
  // Never activate either draft action or infer permission to replace a draft.
  function unsavedEdit(){
    if(shown(document,'[data-e2e="upload-draft"],[data-e2e="resume-upload"],[data-e2e="unsaved-video"]')) return true;
    for(const action of document.querySelectorAll('button,[role="button"]')){
      if(!/^continue(?: editing)?$/i.test(action.textContent.trim())||!visible(action)) continue;
      let node=action.parentElement;
      for(let i=0;node&&i<5&&node!==document.body;i++,node=node.parentElement){
        const text=node.innerText||'';
        if(text.length>1200) break;
        if(/discard/i.test(text)&&/wasn['’]t saved|unsaved (?:video|edit)|continue editing\?/i.test(text)) return true;
      }
    }
    return false;
  }
  function snapshot(){
    if(unsavedEdit()) return {reason:'draft'};
    const list=fields();
    if(list.length!==1) return {reason:list.length?'ambiguous':'missing'};
    const field=list[0],zone=area(field);
    const form=field.form,box=form||zone;
    if(form&&!form.contains(field)) return {reason:'ambiguous'};
    if(!box||!zone||!visible(box)||field.closest('[inert]')||field.matches(':disabled')||
       field.files.length||field.value||shown(box,[previews,activity,drafts,rejected].join(','))) return {reason:'busy'};
    if(!visible(field)&&!field.closest('form,[data-e2e*="upload" i],[class*="upload" i]')) return {reason:'ambiguous'};
    return {field,box,zone,form,user:account(),route};
  }
  function problem(j){
    if(j.reason) return j.reason;
    if(!live()||j!==job||j.route!==location.href||j.user!==account()) return 'changed';
    const now=snapshot();
    if(now.reason) return now.reason;
    return ['field','box','zone','form'].every(k=>now[k]===j[k])?'':'changed';
  }
  function watch() {
    if(!live()) return close();
    if(job&&!job.sent&&!job.reason) job.reason=problem(job);
  }
  const observer=new MutationObserver(watch);
  function close(){
    if(closed) return;
    closed=true;
    clearInterval(timer);
    clearTimeout(ackTimer);
    clearTimeout(bootTimer);
    observer.disconnect();
    window.removeEventListener('pagehide',close);
    window.navigation?.removeEventListener('currententrychange',watch);
    window.removeEventListener('popstate',watch);
    try {
      chrome.storage.onChanged.removeListener(preferences);
      chrome.runtime.onMessage.removeListener(authenticate);
    } catch {}
    port.close();
    job=null;
    host.remove();
    if(globalThis.sakuraV2?.close===close) delete globalThis.sakuraV2;
  }
  function preferences(changes,area){
    if(area!=='local') return;
    if(changes.enabled&&!changes.enabled.newValue) close();
    if(job&&changes.autoAttach&&!changes.autoAttach.newValue) job.auto=false;
  }
  function authenticate(msg,s,reply){
    if(s.id!==chrome.runtime.id||s.url!==chrome.runtime.getURL('background.js')||msg?.type!=='pair'||
       msg.nonce!==nonce||paired||!live()||!(msg.frame>0)||!msg.doc) return;
    paired=true;
    owner={...owner,panelDoc:msg.doc,frame:msg.frame};
    reply(true);
  }

  // Requiring retained output plus a new visible preview or measurable progress
  // avoids confusing a FileList assignment with acceptance by the uploader.
  function confirm(j,file){
    const start=performance.now();
    let since;
    const poll=()=>{
      if(closed||job!==j) return;
      const {box,field}=j;
      if(!live()||!box.isConnected||account()!==j.user||shown(box,rejected)) return send('unknown',j.id,'rejected');
      const retained=field.isConnected&&field.files.length===1&&field.files[0]===file;
      const named=box.innerText?.includes(file.name);
      const preview=[...box.querySelectorAll('video')].some(v=>visible(v)&&v.readyState>=1&&v.videoWidth>0&&!v.error);
      const uploading=[...box.querySelectorAll(activity)].some(e=>visible(e)&&
        (Number(e.getAttribute('aria-valuenow')||e.getAttribute('value'))>0||/[1-9]\d*%/.test(e.textContent)));
      const now=performance.now();
      if((retained||named)&&(preview||uploading)) {
        since??=now;
        if(now-since>=900) return send('accepted',j.id);
      } else since=undefined;
      if(now-start>12000) return send('unknown',j.id,'unconfirmed');
      ackTimer=setTimeout(poll,200);
    };
    poll();
  }
  async function attach(m,j){
    if(j.pending||j.sent) return;
    j.pending=true;
    const manual=m.type==='manual';
    const pref=await chrome.storage.local.get(['enabled','autoAttach']);
    if(j!==job||!live()) return;
    j.pending=false;
    if(!pref.enabled) return close();
    if(!manual&&(!pref.autoAttach||!j.auto)) return send('manual',j.id);
    const reason=problem(j);
    if(reason||document.hidden||globalThis.sakuraAttempted) return send('blocked',j.id,reason||'changed');
    const blob=m.file,suffix=j.mode==='obx'?'_SakuraFPS.mp4':'_SakuraFPS_Optimize.mp4';
    if(!(blob instanceof Blob)||blob.type!=='video/mp4'||blob.size<=0||blob.size!==m.size||
       typeof m.name!=='string'||!m.name.endsWith(suffix)||/[\\/\x00-\x1f]/.test(m.name)) return send('blocked',j.id,'invalid');
    const file=new File([blob],m.name,{type:'video/mp4'});
    const dt=new DataTransfer();
    dt.items.add(file);
    // Claim the only attempt BEFORE any page handler can run, even on rejection.
    j.sent=true;
    globalThis.sakuraAttempted=true;
    try {
      j.field.files=dt.files;
      if(j.field.files[0]!==file) throw Error();
      j.field.dispatchEvent(new Event('change',{bubbles:true}));
      confirm(j,file);
    } catch {send('unknown',j.id,'rejected')}
  }
  port.onmessage=({data:m})=>{
    if(!paired||!live()||!m) return;
    if(m.type==='height'&&Number.isFinite(m.value)){
      host.style.setProperty('--height',Math.min(900,Math.max(100,Math.ceil(m.value)))+'px');
      return;
    }
    if(m.type==='ready'){ready=true;clearTimeout(bootTimer);return}
    if(!ready||typeof m.id!=='string'||!/^[a-f0-9-]{36}$/.test(m.id)) return;
    if(m.type==='reserve'&&!job&&['obx','optimize'].includes(m.mode)){
      job={...snapshot(),owner,id:m.id,auto:m.auto===true,mode:m.mode};
      if(globalThis.sakuraAttempted) job.reason='spent';
      send('reserved',job.id,job.reason);
      return;
    }
    if(!job||m.id!==job.id) return;
    if(m.type==='release'&&!job.sent){job=null;return}
    if(m.type==='manual'||m.type==='auto') attach(m,job).catch(()=>send('unknown',m.id,'unconfirmed'));
  };
  owner=await chrome.runtime.sendMessage({type:'identity'}).catch(()=>null);
  if(!owner?.doc||!supported()||route!==location.href) return false;
  if(globalThis.sakuraV2?.live()) return true;
  if(!(await chrome.storage.local.get('enabled')).enabled) return false;
  if(globalThis.sakuraV2?.live()) return true;
  globalThis.sakuraV2={live,close};
  chrome.runtime.onMessage.addListener(authenticate);
  chrome.storage.onChanged.addListener(preferences);
  frame.onload=()=>{
    if(!live()) return close();
    if(launched) return close();
    launched=true;
    frame.contentWindow.postMessage({type:'sakura-bind',nonce,doc:owner.doc},new URL(panel).origin,[channel.port2]);
  };
  bootTimer=setTimeout(async()=>{
    if(ready||!live()) return;
    const {lang}=await chrome.storage.local.get('lang');
    if(ready||!live()) return;
    const note=document.createElement('p');
    note.setAttribute('role','alert');
    note.textContent=lang==='en'?'SakuraFPS could not load. Reopen the upload page or use the optional local Studio.':
      'មិនអាចបើក SakuraFPS បាន។ សូមបើកទំព័របង្ហោះឡើងវិញ ឬប្រើ Studio បម្រុង។';
    frame.hidden=true;
    root.append(note);
  },12000);
  root.append(frame);
  const field=fields()[0];
  const anchor=field?.form||area(field)?.closest('form,main,[class*="upload-container" i],[class*="upload-card" i],[data-e2e="upload-container"]')||area(field);
  if(anchor&&anchor!==document.body&&anchor!==document.documentElement&&anchor.tagName!=='MAIN') anchor.before(host);
  else (document.querySelector('main')||document.body).prepend(host);
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','aria-busy','accept','src','hidden','type','form']});
  window.addEventListener('pagehide',close);
  window.addEventListener('popstate',watch);
  window.navigation?.addEventListener('currententrychange',watch);
  timer=setInterval(watch,600);
  return true;
})()
