(()=>{
  if(window!==top||globalThis.sakuraMonitor)return;
  const eligible=()=>!location.username&&!location.password&&/^\/tiktokstudio\/upload\/?$/.test(location.pathname);
  const attempted=globalThis.sakuraV3Used??=new WeakSet();
  let active,launching=false;
  async function engage(){
    if(launching)return;
    if(active&&!active.live())active.close();
    if(active||!eligible())return;
    launching=true;
    try{
      const here=location.href;
      const owner=await chrome.runtime.sendMessage({type:'identity'});
      if(owner?.doc&&here===location.href&&globalThis.sakuraMonitor===stop)mount(owner,here);
    }catch{}finally{launching=false}
  }
  function stop(){
    clearInterval(loop);
    active?.close();
    window.navigation?.removeEventListener('currententrychange',engage);
    chrome.storage.onChanged.removeListener(change);
    delete globalThis.sakuraMonitor;
  }
  function change(c,a){
    if(a!=='local')return;
    if(c.v3enabled&&!c.v3enabled.newValue)stop();
    if(c.captionCredit||c.captionMention)active?.preferences(c);
    if(c.cloud&&!c.cloud.newValue||c.auto&&!c.auto.newValue)active?.close();
  }
  globalThis.sakuraMonitor=stop;
  const loop=setInterval(engage,650);
  chrome.storage.onChanged.addListener(change);
  window.navigation?.addEventListener('currententrychange',engage);
  engage();
  function mount(owner,route){
  // A private frame owns the picker. The host page never receives a source event.
  const panel=chrome.runtime.getURL('panel.html');
  const host=document.createElement('div'),frame=document.createElement('iframe');
  host.id='sakurafps-v3';
  const root=host.attachShadow({mode:'closed'});
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(':host{all:initial;display:block;box-sizing:border-box;width:100%;min-width:0;max-width:940px;margin:10px auto;grid-column:1/-1;flex:0 0 auto}p{font:600 14px/1.6 "SakuraFPS Kantumruy Pro",system-ui,sans-serif;padding:16px;color:#51268c;background:#f6f1ff;border-radius:14px}iframe[hidden]{display:none}iframe{display:block;border:0;width:100%;height:var(--height,240px);background:transparent}:host([data-zone]){position:relative;height:0;min-height:0;margin:0;max-width:none;z-index:4;overflow:visible}:host([data-zone]) iframe{position:absolute;border-radius:10px;max-width:none;background:white}:host([data-handoff]){display:none!important}\
    :host([data-handoff][data-options]){display:block!important;position:fixed!important;top:62px;left:50%;transform:translateX(-50%);width:min(94vw,440px);margin:0;z-index:2147483599}\
    :host([data-credit][data-options]){left:auto;right:12px;transform:none;width:min(94vw,380px)}:host([data-options]) iframe{height:var(--menu-height,112px)}');
  root.adoptedStyleSheets=[sheet];
  frame.title='SakuraFPS · MP4';
  frame.referrerPolicy='no-referrer';
  frame.src=panel;
  const nonce=crypto.randomUUID(),channel=new MessageChannel(),port=channel.port1;
  let paired=false,job,closed=false,timer,launched=false,ready=false,ackTimer,bootTimer;
  const live=()=>!closed&&!!chrome.runtime?.id&&route===location.href&&eligible()&&((host.isConnected&&frame.isConnected)||!!job?.credit);
  const send=(type,id,reason)=>{if(!closed) port.postMessage({type,id,reason})};
  const videoField=f=>f.accept.split(',').some(t=>['video/*','video/mp4','.mp4'].includes(t.trim().toLowerCase()))&&
    !f.closest('[data-e2e*="cover" i],[data-e2e*="avatar" i],[data-e2e*="caption" i]');
  const fields=()=>[...document.querySelectorAll('input[type=file]')].filter(videoField);
  // Keep the real file chooser inside the private extension frame. The native
  // drop target is restored before the one verified change event is dispatched.
  const badge=document.createElement('div');
  badge.id='sakurafps-status';
  badge.style.cssText='all:initial;position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483600;pointer-events:none;max-width:95vw';
  const badgeRoot=badge.attachShadow({mode:'closed'}),pill=document.createElement('div');
  let badgeFont;
  const badgeStyle=new CSSStyleSheet();
  badgeStyle.replaceSync(`
    div{box-sizing:border-box;display:flex;align-items:center;gap:10px;border-radius:30px;padding:8px 17px;color:white;
      font:700 13px/1.6 "SakuraFPS Kantumruy Pro",system-ui,sans-serif;white-space:nowrap;
      background:linear-gradient(112deg,#1e1b4b,#5624b0 64%,#7c3aed);
      border:1px solid #a78bfa;box-shadow:0 5px 14px #38158533;animation:appear .25s ease-out}
    div[lang=km]{font-weight:600}
    div:before{content:"";width:8px;height:8px;background:#66ffd0;border-radius:50%;box-shadow:0 0 0 4px #10b98140}
    div[data-state=running]:before{animation:live 1.3s ease-in-out infinite}
    div[data-state=hold]:before{background:#ffd584;box-shadow:0 0 0 4px #ffaa3440}
    @keyframes live{50%{box-shadow:0 0 0 7px #10b98112}}
    @keyframes appear{from{opacity:0;transform:translateY(-7px)}}
    @media(prefers-reduced-motion:reduce){div,div:before{animation:none}}
    @media(max-width:560px){div{font-size:11px;padding:6px 11px}}
  `);
  badgeRoot.adoptedStyleSheets=[badgeStyle];badgeRoot.append(pill);
  pill.setAttribute('role','status');
  let surface,armed=false,layoutFrame=0;
  const zoneSelector='[data-e2e*="upload" i],[data-testid*="upload" i],[class*="upload" i],[class*="dropzone" i],[class*="drop-zone" i]';
  function uploadZone(){
    const list=fields();
    if(list.length!==1||list[0].files.length||list[0].disabled)return null;
    const input=list[0];
    function supportedZone(node){
      if(!node||node.contains(host)||node.matches('main,body,html,form')||
         node.querySelector('textarea,select,[contenteditable=true],input:not([type=file]),video,[role=tab],a[href]')||
         node.querySelectorAll('button,[role=button]').length>2)return false;
      const rect=node.getBoundingClientRect();
      if(rect.width<285||rect.height<215||rect.height>710||!visible(node))return false;
      const text=node.innerText||'';
      if(text.length>700||/\b(post|schedule|discard|continue|replace|cancel)\b/i.test(text))return false;
      const dashed=getComputedStyle(node).borderTopStyle==='dashed';
      return (node.matches(zoneSelector)||dashed)&&
        (dashed||/select videos?|drag and drop|choose video|ជ្រើសវីដេអូ/i.test(text));
    }
    for(let el=input.parentElement;el&&el!==document.body;el=el.parentElement){
      if(supportedZone(el))return el;
      if(el.matches('main,form'))break;
      if(el.matches(zoneSelector)){
        const zones=[...el.children].filter(n=>!n.contains(input)&&supportedZone(n));
        if(zones.length===1)return zones[0];
      }
    }
    // Some layouts keep the hidden input immediately beside the visual target.
    const siblings=[input.previousElementSibling,input.nextElementSibling].filter(supportedZone);
    return siblings.length===1?siblings[0]:null;
  }
  function align(){
    layoutFrame=0;
    if(!surface||closed)return;
    const box=surface.getBoundingClientRect(),base=host.getBoundingClientRect();
    const css='left:'+(box.left-base.left)+'px;top:'+(box.top-base.top)+'px;width:'+box.width+'px;height:'+box.height+'px';
    if(frame.getAttribute('style')!==css)frame.setAttribute('style',css);
  }
  function requestAlign(){if(surface&&!layoutFrame)layoutFrame=requestAnimationFrame(align)}
  const resize=new ResizeObserver(requestAlign);
  function place(next){
    if(surface===next){requestAlign();return}
    if(surface){
      resize.disconnect();
      if(surface.hasAttribute('data-sakura-inert')){
        surface.removeAttribute('data-sakura-inert');surface.inert=false;
      }
    }
    surface=next;
    host.toggleAttribute('data-zone',!!next);
    if(next){
      if(!next.inert){next.setAttribute('data-sakura-inert','');next.inert=true}
      resize.observe(next);align();
    }else frame.removeAttribute('style');
    if(!closed)port.postMessage({type:'layout',zone:!!next});
  }
  function position(){
    if(!ready||closed)return;
    const next=armed&&!job?.sent?uploadZone():null;
    if(next&&next!==surface&&next.closest('[inert]'))return place(null);
    place(next);
  }
  // Keep the paired frame alive without occupying space in the Studio editor.
  // Only a deliberate action can reopen a failed or uncertain handoff.
  function toggleRecovery(e){
    if(!e.isTrusted||!job?.sent||!(job.recovery||job.credit))return;
    if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
    e.preventDefault();
    // Never restore the inline uploader above the Studio editor.
    showOptions(!host.hasAttribute('data-options'));
  }
  function showOptions(open){
    host.toggleAttribute('data-options',open);
    frame.hidden=!open;
    fallbackMenu(job);
    port.postMessage({type:'options',id:job.id,open});
    badge.setAttribute('aria-expanded',String(open));
  }
  badge.addEventListener('click',toggleRecovery);
  badge.addEventListener('keydown',toggleRecovery);
  // The panel may request a review only after this document acknowledged
  // the exact processed file. A replacement uploader never inherits a job.
  function endCredit(j){
    if(!j?.credit)return;
    j.credit.dispose();j.credit=null;j.view=null;fallback.remove();
    host.removeAttribute('data-options');host.removeAttribute('data-credit');
    frame.hidden=true;
    port.postMessage({type:'creditEnd',id:j.id});
    if(lastIndicator)indicator(lastIndicator);
  }
  // Studio can swap the picker for a result card. Only a unique, newly
  // displayed filename outside the caption can identify the processed MP4.
  function resultLabel(root,name){
    if(!root?.isConnected)return null;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let label=null;
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(node.data.trim()!==name)continue;
      const el=node.parentElement;
      if(!el||el.closest('[contenteditable],textarea,script,style,template,[inert],[hidden],[aria-hidden=true]')||!visible(el))continue;
      if(label)return null;
      label=el;
    }
    return label;
  }
  function uploadedLabel(j){
    if(!j.reviewRoot||j.preExisting)return null;
    const label=resultLabel(j.reviewRoot.isConnected?j.reviewRoot:document.body,j.resultName);
    for(let el=label,depth=0;el&&depth<5;el=el.parentElement,depth++){
      if(el.querySelector('textarea,[contenteditable]'))break;
      if(/(?:^|\s)Uploaded(?:\s|\(|$)/i.test(el.innerText)&&
         !/\b(?:failed|error|cancelled|not uploaded)\b/i.test(el.innerText))return label;
      if(el===j.reviewRoot)break;
    }
    return null;
  }
  const version=chrome.runtime.getManifest().version;
  const stages={
    uploading:['រង់ចាំការបង្ហោះ','Waiting for upload'],settling:['រង់ចាំ Caption','Waiting for editor'],
    missing:['រក Description មិនឃើញ','Waiting for editor'],ambiguous:['មាន Description ច្រើន','Editor ambiguous'],
    applying:['កំពុងបន្ថែម Credit','Applying credit'],edited:['អ្នកបានកែ Caption','User edited'],
    fresh:['ចុចដើម្បីបន្ថែម Credit','Apply Credit'],editing:['អ្នកកំពុងវាយ','Editing'],
    manual:['ជ្រើស @sakura.fps ក្នុង TikTok','Select @sakura.fps in TikTok'],
    tagged:['បាន Tag @sakura.fps','Mention linked'],exists:['មាន #SakuraFPS រួចហើយ','Hashtag present'],
    done:['មាន #SakuraFPS','Hashtag present'],visible:['រង់ចាំផ្ទៀងផ្ទាត់','Visible · awaiting verification'],
    reverted:['Credit មិនបានរក្សាទុក','Credit did not persist'],undone:['បានដក Credit ចេញ','Credit removed'],
    uncertain:['ពិនិត្យវីដេអូជាមុន','Check upload first'],overflow:['Caption វែងពេក','Caption too long'],
    unsupported:['ចម្លង Credit ដោយដៃ','Copy Credit']
  };
  // The badge survives even when Studio unmounts the authenticated picker.
  const fallback=document.createElement('section');
  fallback.style.cssText='background:white;color:#432187;padding:10px;border:1px solid #d8cafd;border-radius:12px;font:14px system-ui;max-width:min(380px,90vw);white-space:pre-wrap;overflow-wrap:anywhere;max-height:50vh;overflow:auto';
  function fallbackMenu(j){
    fallback.replaceChildren();
    if(!j?.credit||frame.isConnected||!host.hasAttribute('data-options'))return fallback.remove();
    const v=j.view,km=lastIndicator?.lang!==1;
    if(!v)return;
    fallback.append(document.createTextNode((v.preview||v.copy||'')+'\n'));
    function button(label,run){
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.onclick=e=>{e.stopPropagation();if(e.isTrusted&&j===job)run()};
      fallback.append(b);
    }
    if(v.apply)button(km?'បន្ថែម Credit':'Apply Credit',()=>creditMessage(j,{action:'apply',preview:v.preview}));
    if(v.undo)button(km?'ដក Credit':'Undo',()=>creditMessage(j,{action:'undo'}));
    if(v.copy)button(km?'ចម្លង Credit':'Copy Credit',()=>navigator.clipboard.writeText(v.copy).catch(()=>fallback.replaceChildren(v.copy)));
    button(km?'បិទ':'Close',()=>showOptions(false));
    if(!fallback.isConnected)badgeRoot.append(fallback);
  }
  function creditMessage(j,m){
    if(!j.credit)return;
    if(m.action==='stop')return endCredit(j);
    if(host.hasAttribute('data-options')&&['apply','undo'].includes(m.action))
      void j.credit.action(m.action,m.preview).catch(()=>endCredit(j));
  }
  function startCredit(j,file,mention){
    j.mention=mention;
    const scope=document.body;
    let anchor,original=true;
    function otherUpload(){
      const replacements=fields().filter(f=>f!==j.field);
      return replacements.length>1||replacements.some(f=>f.files.length||
        !(f.closest('[data-e2e="replace-video"],[data-testid="replace-video"]')||
          [...f.parentElement.querySelectorAll('button,[role=button]')].some(b=>visible(b)&&/^replace$/i.test(b.innerText.trim()))));
    }
    function bound(){
      if(!j.reviewRoot.isConnected){
        // A complete Studio redraw may remove main as well. Require a new
        // result card bearing this job's exact filename before rebinding.
        const result=!j.preExisting&&resultLabel(document.body,j.resultName);
        if(!result)return false;
        j.reviewRoot=result.closest('main,[role=main],[data-e2e="upload-page"]')||document.body;
        original=false;anchor=result;
      }
      const replacements=fields().filter(f=>f!==j.field);
      if(original&&j.field.isConnected&&j.field.form===j.form&&j.field.files[0]===file&&!replacements.length)return true;
      if(j.preExisting)return false;
      if(!anchor?.isConnected)anchor=resultLabel(j.reviewRoot,j.resultName);
      if(!anchor||!visible(anchor)||!j.reviewRoot.contains(anchor)||
         ![...anchor.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.data.trim()===j.resultName))return false;
      original=false;
      return true;
    }
    function owns(el){
      if(!j.reviewRoot.contains(el))return false;
      const form=el.closest('form');
      return original&&j.form?.isConnected?form===j.form:form===(anchor||j.field).closest('form');
    }
    const context=()=>live()&&j===job&&owner===j.owner&&j.user&&account()===j.user&&
      !shown(document,'[data-e2e="upload-error"]')&&
      !(j.field.isConnected&&j.field.files.length&&j.field.files[0]!==file)&&
      !otherUpload()&&!draftContext(true).blocked;
    async function active(){
      const [tab,pref]=await Promise.all([chrome.runtime.sendMessage({type:'identity'}),
        chrome.storage.local.get(['v3enabled','captionCredit','captionMention'])]);
      return tab?.active&&tab.tab===owner.tab&&tab.doc===owner.doc&&pref.v3enabled&&
        pref.captionCredit===true&&(pref.captionMention===true)===j.mention&&context()&&!document.hidden;
    }
    j.credit=globalThis.sakuraCaption.start({root:scope,context,bound,active,mention,owns,
      notify:view=>{
        if(j!==job||closed)return;
        j.view=view;
        if(!j.credit)return;
        if(frame.isConnected)port.postMessage({type:'creditView',id:j.id,view});
        else fallbackMenu(j);
        if(lastIndicator)indicator(lastIndicator);
      },stop:()=>endCredit(j)});
    host.setAttribute('data-credit','');
  }
  function signalCredit(j,state){
    if(!j.credit)return;
    if(state==='rejected')return endCredit(j);
    j.credit.signalUpload(state);
    if(!j.credit)return;
    if(j.view)port.postMessage({type:'creditView',id:j.id,view:j.view});
    if(lastIndicator)indicator({...lastIndicator,phase:state,id:j.id});
  }
  let lastIndicator;
  function indicator(m){
    lastIndicator=m;
    const review=!!job?.credit&&m.id===job.id;
    const recovery=!!job?.sent&&m.id===job.id&&['unknown','rejected'].includes(m.phase);
    if(job)job.recovery=recovery;
    const interactive=recovery||review;
    badge.style.pointerEvents=interactive?'auto':'none';
    badge.style.cursor=interactive?'pointer':'default';
    if(interactive){
      badge.setAttribute('role','button');badge.tabIndex=0;
      badge.setAttribute('aria-expanded',String(host.hasAttribute('data-options')));
    }else{
      for(const key of ['role','tabindex','aria-expanded','aria-label'])badge.removeAttribute(key);
    }
    const lang=m.lang===1?1:0;
    const on=['active','running'].includes(m.phase);
    const text=on?['ប្រព័ន្ធកំពុងដំណើរការ','System active']:
      review?(stages[job.view?.status]||['ពិនិត្យ Credit','Check credit']):
      m.phase==='accepted'?['ឃើញការបង្ហោះ','Upload detected']:
      m.phase==='waiting'?['កំពុងរង់ចាំ TikTok','Waiting for TikTok']:
      recovery?['ពិនិត្យ TikTok · ចុចមើលជម្រើស','Check TikTok · View options']:
      m.phase==='paused'?['SakuraFPS បានផ្អាក','SakuraFPS paused']:
      ['សូមពិនិត្យ SakuraFPS','Check SakuraFPS'];
    const value=(review?version+' · ':'')+text[lang]+(m.phase==='running'&&Number.isFinite(m.percent)?' · '+m.percent+'%':'');
    if(interactive)badge.setAttribute('aria-label',value);
    pill.lang=lang?'en':'km';
    if(pill.textContent!==value)pill.textContent=value;
    pill.dataset.state=on?m.phase:m.phase==='accepted'?'ok':'hold';
    if(!badge.isConnected)document.body.append(badge);
    armed=m.enabled===true;position();
  }
  window.addEventListener('scroll',requestAlign,true);
  window.addEventListener('resize',requestAlign);
  const area=f=>f?.parentElement?.closest('[data-e2e*="upload" i],[class*="upload-card" i],[class*="upload-container" i],[class*="upload-zone" i],form,main')||f?.parentElement;
  // Only inspect profile controls in this document. No cookies, application
  // state, network lookups or messages carrying any account identifier.
  const names='[data-e2e="account-name"],[data-e2e="user-name"],[data-e2e="profile-username"],[data-e2e="profile-unique-id"],[data-testid="account-name"],[data-testid="user-name"]';
  const controls=[
    '[data-e2e="profile-icon"]','[data-e2e="profile-avatar"]','[data-e2e="user-avatar"]',
    'a[data-e2e*="profile" i]','[data-e2e="nav-profile"]','[data-e2e="profile-link"]','[data-e2e="account-avatar"]',
    '[data-testid="profile-icon"]','[data-testid="profile-avatar"]','[data-testid="user-avatar"]',
    '[data-tt="ProfileIcon"]','[data-tt="UserAvatar"]',
    '[aria-label*="profile" i]','[aria-label*="account menu" i]','[title*="my profile" i]',
    '[class*="profile-icon" i]','[class*="profileAvatar" i]','[class*="user-avatar" i]'
  ].join(',');
  const navigation='header,nav,aside,[role=banner],[role=navigation],[data-e2e*="sidebar" i],[class*="sidebar" i],[class*="sidenav" i],[class*="side-nav" i],[class*="navbar" i],[class*="topbar" i],[class*="top-bar" i],[class*="layoutheader" i],[class*="headercontainer" i],[class*="header-wrapper" i],[data-tt="Header"],[data-tt="Sidebar"]';
  const excluded='[hidden],[inert],[aria-hidden="true"],[role=listbox],[role=option],[contenteditable=true],article,[data-e2e*="switch-account" i],[data-e2e*="recommend" i],[data-e2e*="comment" i]';
  const handle=/^@([a-z0-9_.]{1,24})$/i;
  function profileURL(el){
    try{
      const u=new URL(el.getAttribute('href'),location.href);
      if((u.origin!==location.origin&&u.origin!=='https://tiktok.com')||u.username||u.password)return '';
      return /^\/@([a-z0-9_.]{1,24})\/?$/i.exec(u.pathname)?.[1]?.toLowerCase()||'';
    }catch{return ''}
  }
  function avatarURL(raw){
    try{
      const u=new URL(raw,location.href);
      // Signed URL parameters and resizing suffixes rotate. Use only the
      // avatar asset key, never a generic image, logo, or blank profile.
      if(u.protocol!=='https:'||!/(^|\.)(tiktokcdn(?:-us|-eu)?\.com|tiktok\.com|tiktokv\.com|byteoversea\.com)$/i.test(u.hostname))return '';
      const path=u.pathname.split('~')[0];
      if(/default|placeholder|anonymous|blank|no-avatar/i.test(path))return '';
      return /(?:^|[-/])(?:avt|avatar)(?:[-/])/i.test(path)&&/\/[\w-]{12,}(?:\.\w+)?$/.test(path)?path:'';
    }catch{return ''}
  }
  function identify(){
    const handles=new Set(),labels=new Set(),pictures=new Set();
    const usable=el=>!el.closest(excluded)&&visible(el);
    const addHandle=text=>{
      const value=handle.exec(text.trim())?.[1];
      if(value)handles.add(value.toLowerCase());
      return !!value;
    };
    for(const el of document.querySelectorAll(names)){
      if(!usable(el))continue;
      const text=el.innerText?.trim()||'';
      if(text.length&&text.length<=100&&!addHandle(text))labels.add(text);
    }
    for(const el of document.querySelectorAll('a[href*="/@"]')){
      if(!usable(el)||!(el.closest(controls)||el.closest(navigation)||el.querySelector(controls)))continue;
      const key=profileURL(el);
      if(key)handles.add(key);
    }
    for(const el of document.querySelectorAll('header [class*="username" i],aside [class*="username" i],nav [class*="username" i],[data-tt="UserName"]')){
      if(usable(el))addHandle(el.innerText||'');
    }
    for(const el of document.querySelectorAll(controls)){
      if(!usable(el))continue;
      for(const value of [el.getAttribute('aria-label'),el.title,el.innerText]){
        if(!value||value.length>100)continue;
        for(const line of value.split('\n'))addHandle(line.replace(/^(?:my profile|profile|account)\s*[:·-]?\s*/i,''));
      }
    }
    const portraits='img,[style*="background-image"],[class*="avatar" i]';
    for(const el of document.querySelectorAll(portraits)){
      const studioIcon=el.closest('[class*="avatar" i],[data-tt*="avatar" i]')&&!el.closest('main,form,[role=main],[role=dialog],[role=menu]');
      if(!(el.closest(controls)||el.closest(navigation)||studioIcon)||!usable(el))continue;
      const raw=el.tagName==='IMG'?(el.getAttribute('src')||el.currentSrc):
        /^url\(["']?([^"')]+)["']?\)$/.exec(getComputedStyle(el).backgroundImage)?.[1];
      if(!raw)continue;
      const key=avatarURL(raw);
      if(key)pictures.add(key);
    }
    if(handles.size>1||labels.size>1||pictures.size>1)return {reason:'accounts'};
    if(!handles.size&&!labels.size&&!pictures.size)return {reason:'account'};
    // Bind every observed signal so changing or losing one stops the job.
    return {user:JSON.stringify([[...handles][0],[...labels][0],[...pictures][0]])};
  }
  const account=()=>identify().user||'';
  const visible=el=>!!el?.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
  const shown=(box,selector)=>[...box.querySelectorAll(selector)].some(visible);
  const previews='video[src],video:has(source[src])';
  const activity='[role="progressbar"],progress,[data-e2e="upload-progress"]';
  const editor='[data-e2e="video-preview"],[data-e2e="remove-video"],[data-e2e="replace-video"]';
  const errors='[data-e2e="upload-error"],[aria-invalid=true]';
  const rejected='[role=alert],'+errors;
  const occupied=[previews,activity,editor,errors,'[aria-busy=true]'].join(',');
  const draftMarker='[data-e2e="upload-draft"],[data-e2e="resume-upload"],[data-e2e="unsaved-video"]';
  const controlsSelector='button,[role="button"]';
  // Some Studio layouts wrap the notice in an alert or a draft marker.
  // Exempt only the notice itself, never a container with other controls.
  function noticeOnly(el,banner){
    if(!banner||el.matches(occupied))return false;
    if(banner.contains(el))return true;
    return el.contains(banner)&&el.innerText.trim()===banner.innerText.trim()&&
      !el.querySelector('input,textarea,[contenteditable=true],video,'+occupied);
  }
  // Never click Continue or Discard. Check the empty field separately.
  function draftContext(attached=false){
    let banner=null;
    for(const action of document.querySelectorAll(controlsSelector)){
      if(!/^continue(?: editing)?$/i.test(action.textContent.trim())||!visible(action))continue;
      let node=action.parentElement;
      for(let i=0;node&&i<5&&node!==document.body;i++,node=node.parentElement){
        const text=node.innerText||'';
        if(text.length>1200)break;
        if(!/discard/i.test(text)||!/wasn['’]t saved|unsaved (?:video|edit)|continue editing\?/i.test(text))continue;
        const discard=[...node.querySelectorAll(controlsSelector)].find(b=>/^discard$/i.test(b.textContent.trim())&&visible(b));
        if(!discard||node.closest('dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"]')||
           node.querySelector('input,textarea,[contenteditable=true],video')||banner&&banner!==node)return {blocked:true};
        banner=node;
        break;
      }
    }
    // Unrecognized draft markers still block, even if another banner is passive.
    for(const marker of document.querySelectorAll(draftMarker)){
      if(visible(marker)&&!noticeOnly(marker,banner))return {blocked:true};
    }
    if(!attached&&banner&&shown(document,editor))return {blocked:true};
    return {banner};
  }
  function snapshot(context=draftContext()){
    if(context.blocked)return {reason:'draft'};
    const list=fields();
    if(list.length!==1) return {reason:list.length?'ambiguous':'missing'};
    const field=list[0],zone=area(field);
    const form=field.form,box=form||zone;
    if(form&&!form.contains(field)) return {reason:'ambiguous'};
    const locked=field.closest('[inert]');
    if(!box||!zone||!visible(box)||(locked&&(locked!==surface||!locked.hasAttribute('data-sakura-inert')||locked.parentElement?.closest('[inert]')))||field.matches(':disabled')||
       field.files.length||field.value)return {reason:'busy'};
    if(shown(box,occupied)||[...box.querySelectorAll('[role=alert]')].some(el=>
      visible(el)&&!noticeOnly(el,context.banner)))return {reason:'busy'};
    if(!visible(field)&&!field.closest('form,[data-e2e*="upload" i],[class*="upload" i]')) return {reason:'ambiguous'};
    if(attempted.has(field))return {reason:'spent'};
    const {user,reason}=identify();
    if(reason)return {reason};
    return {field,box,zone,form,user,route};
  }

  const same=(a,b)=>['field','box','zone','form','user','route'].every(k=>a[k]===b[k]);
  function changed(j){
    if(!live()||j!==job)return 'changed';
    const next=snapshot();
    if(next.reason==='account'||next.reason==='accounts')return 'changed';
    return next.reason||(!same(j,next)?'changed':'');
  }
  // Keep a passive banner usable. After a real blocker, wait for the same
  // empty form to stabilize before accepting a fresh selection.
  let notice,awaitEmpty=false,emptySince=0,emptyTarget,lastScan=-Infinity;
  function announce(reason){
    if(reason===notice)return;
    notice=reason;
    send('availability',null,reason);
  }
  function checkDraft(force=false){
    if(!ready||closed||!live()||job?.sent)return;
    const now=performance.now();
    if(!force&&now-lastScan<320)return;
    lastScan=now;
    const context=draftContext();
    if(context.blocked||context.banner||awaitEmpty){
      const s=snapshot(context);
      if(s.reason||document.hidden){
        awaitEmpty=true;emptyTarget=null;
        return announce(s.reason||'hidden');
      }
      if(awaitEmpty){
        if(!emptyTarget||!same(emptyTarget,s)){emptyTarget=s;emptySince=now}
        if(now-emptySince<450)return announce('reserve');
        awaitEmpty=false;emptyTarget=null;
      }
    }else{
      const {reason}=identify();
      if(reason)return announce(reason);
    }
    announce('');
  }
  function watch(){
    if(!live())return close();
    position();
    if(!job){checkDraft();return}
    if(job.sent)return;
    const j=job;
    if(j.reserved){
      const reason=changed(j);
      if(reason){job=null;send('blocked',j.id,reason);checkDraft(true)}
      return;
    }
    const s=snapshot(),now=performance.now();
    if(j.user&&((!s.reason&&s.user!==j.user)||s.reason==='account'||s.reason==='accounts')){job=null;return send('blocked',j.id,'changed')}
    if(s.reason||document.hidden){
      j.candidate=null;
      if(now<j.until&&(document.hidden||s.reason==='missing'||s.reason==='account'))return;
      job=null;send('blocked',j.id,s.reason||'hidden');checkDraft(true);return;
    }
    if(!j.candidate||!same(j.candidate,s)){j.candidate=s;j.since=now}
    if(now>j.until){job=null;return send('blocked',j.id,'changed')}
    if(now-j.since>=450){
      Object.assign(j,s,{reserved:true});send('reserved',j.id);
    }
  }
  const observer=new MutationObserver(watch);
  function close(){
    if(closed)return;
    closed=true;clearInterval(timer);clearTimeout(ackTimer);clearTimeout(bootTimer);
    observer.disconnect();window.removeEventListener('pagehide',close);
    try{chrome.runtime.onMessage.removeListener(authenticate)}catch{}
    place(null);badge.remove();
    if(badgeFont)document.fonts.delete(badgeFont);
    cancelAnimationFrame(layoutFrame);resize.disconnect();
    window.removeEventListener('scroll',requestAlign,true);
    window.removeEventListener('resize',requestAlign);
    job?.credit?.dispose();job=null;port.close();host.remove();active=null;
  }
  function authenticate(msg,s,reply){
    if(s.id!==chrome.runtime.id||s.url!==chrome.runtime.getURL('background.js')||msg?.type!=='pair'||
       msg.nonce!==nonce||paired||!live()||!(msg.frame>0)||!msg.doc) return;
    paired=true;
    owner={...owner,panelDoc:msg.doc,frame:msg.frame};
    reply(true);
  }


  function confirm(j,file,before){
    function result(state,reason){
      send(state,j.id,reason);
      try{signalCredit(j,state)}catch{endCredit(j)}
    }
    const start=performance.now();let since;
    function poll(){
      if(!live()||j!==job)return;
      const root=j.box.isConnected?j.box:document.querySelector('main')||document.body;
      if(account()!==j.user)return result('unknown','changed');
      const fresh=selector=>[...root.querySelectorAll(selector)].filter(n=>!before.has(n)&&visible(n));
      const alerts=fresh(rejected);
      const banner=alerts.length?draftContext().banner:null;
      if(alerts.some(el=>!noticeOnly(el,banner))||[...document.querySelectorAll('[data-e2e="upload-error"]')].some(n=>!before.has(n)&&visible(n)))return result('rejected');
      const correlated=j.field.isConnected&&j.field.files[0]===file||root.innerText?.includes(file.name)&&!j.preExisting;
      const evidence=fresh('video').some(v=>v.readyState>=1&&v.videoWidth&&!v.error)||
        fresh(activity).some(e=>Number(e.getAttribute('aria-valuenow')||e.getAttribute('value'))>0||/[1-9]\d*%/.test(e.textContent));
      const completed=!evidence&&j.reviewRoot&&uploadedLabel(j);
      if(((correlated&&evidence)||completed)&&!document.hidden){
        since??=performance.now();
        if(performance.now()-since>=600)return result('accepted');
      }else since=undefined;
      if(performance.now()-start>9000)return result('unknown','unconfirmed');
      ackTimer=setTimeout(poll,160);
    }
    poll();
  }
  async function handoff(j,m){
    if(!j.reserved||j.sent||j.pending)return;
    j.pending=true;
    const end=Date.now()+120000;
    while(document.hidden&&job===j&&Date.now()<end)await new Promise(r=>setTimeout(r,250));
    while(j===job&&live()&&Date.now()<end){
      const tab=await chrome.runtime.sendMessage({type:'identity'});
      if(!tab||tab.doc!==owner.doc||tab.tab!==owner.tab)return send('blocked',j.id,'changed');
      if(tab.active&&!document.hidden)break;
      await new Promise(r=>setTimeout(r,280));
    }
    const pref=await chrome.storage.local.get({v3enabled:false,cloud:true,auto:true,captionCredit:false,captionMention:false});
    if(j!==job||!live())return;
    const reason=changed(j);
    if(reason||Date.now()>=end||document.hidden||!pref.auto||!pref.cloud||!pref.v3enabled)return send('blocked',j.id,reason||'hidden');
    const suffix=j.mode==='obx'?'_SakuraFPS.mp4':'_SakuraFPS_Optimize.mp4';
    if(!(m.file instanceof Blob)||m.file.type!=='video/mp4'||!m.file.size||m.file.size!==m.size||
       !/^[a-zA-Z0-9_-]{1,95}\.mp4$/.test(m.name)||!m.name.endsWith(suffix))return send('blocked',j.id,'invalid');
    const file=new File([m.file],m.name,{type:'video/mp4'});
    const dt=new DataTransfer();dt.items.add(file);
    const before=new Set(document.querySelectorAll([activity,rejected,'video'].join(',')));
    j.preExisting=document.body.innerText.includes(file.name);
    j.sent=true;attempted.add(j.field);
    host.setAttribute('data-handoff','');
    frame.hidden=true;
    place(null);send('claimed',j.id);
    if(m.review===true&&pref.captionCredit===true&&globalThis.sakuraCaption){
      j.resultName=file.name;
      j.reviewRoot=(j.form||j.field).closest('main,[role=main],[data-e2e="upload-page"]')||document.body;
      // Keep the authenticated frame alive if Studio removes the whole picker.
      if(host.parentNode!==document.body&&document.body.moveBefore){
        try{document.body.moveBefore(host,null)}catch{/* keep the existing host */}
      }
      try{startCredit(j,file,pref.captionMention===true)}catch{endCredit(j)}
    }
    try{
      j.field.files=dt.files;
      if(j.field.files[0]!==file)throw Error();
      j.field.dispatchEvent(new Event('change',{bubbles:true}));
      confirm(j,file,before);
    }catch{endCredit(j);send('rejected',j.id)}
  }
  port.onmessage=({data:m})=>{
    if(!paired||!live()||!m)return;
    if(m.type==='badgeFont'&&!badgeFont&&m.bytes instanceof ArrayBuffer){
      badgeFont=new FontFace('SakuraFPS Kantumruy Pro',m.bytes,{
        weight:'300 600',unicodeRange:'U+1780-17FF,U+19E0-19FF,U+200C-200D,U+25CC'
      });
      badgeFont.load().then(face=>{if(!closed)document.fonts.add(face)}).catch(()=>{});
      return;
    }
    if(m.type==='indicator'){indicator(m);return}
    if(m.type==='ready'){ready=true;clearTimeout(bootTimer);position();checkDraft(true);return}
    if(m.type==='height'&&Number.isFinite(m.value)){
      if(host.hasAttribute('data-options')){
        if(m.value>5)host.style.setProperty('--menu-height',Math.min(job?.credit?Math.min(520,innerHeight-76):320,Math.ceil(m.value))+'px');
      }else if(!job?.sent)host.style.setProperty('--height',Math.min(1200,Math.max(160,Math.ceil(m.value)))+'px');
      return;
    }
    if(!ready||typeof m.id!=='string'||!/^[a-f0-9-]{36}$/i.test(m.id))return;
    if(m.type==='reserve'&&!job&&['obx','optimize'].includes(m.mode)){
      checkDraft(true);
      if(notice)return send('blocked',m.id,notice);
      job={id:m.id,user:account(),mode:m.mode,owner,until:performance.now()+12000};watch();return;
    }
    if(!job||job.id!==m.id||job.owner!==owner)return;
    if(m.type==='credit'){
      try{creditMessage(job,m)}catch{endCredit(job)}
      return;
    }
    if(m.type==='release'){
      if(job.credit&&!frame.isConnected)return;
      endCredit(job);
      job=null;host.removeAttribute('data-options');host.removeAttribute('data-handoff');
      frame.hidden=false;position();checkDraft(true);return;
    }
    if(m.type==='attach')handoff(job,m).catch(()=>send('unknown',m.id,'unconfirmed'));
  };
  active={live,close,preferences(c){
    if(!job?.credit)return;
    if(c.captionCredit&&c.captionCredit.newValue!==true)return endCredit(job);
    if(c.captionMention){
      job.mention=c.captionMention.newValue===true;
      job.credit.updateMention(job.mention);
    }
  }};
  chrome.runtime.onMessage.addListener(authenticate);
  frame.onload=()=>{
    if(!live()) return close();
    if(launched&&job?.credit)return;
    if(launched) return close();
    launched=true;
    frame.contentWindow.postMessage({type:'sakura-bind',nonce,doc:owner.doc},new URL(panel).origin,[channel.port2]);
  };
  bootTimer=setTimeout(()=>{if(!ready&&live()){
    const note=document.createElement('p');
    note.textContent='សូមបើកទំព័រឡើងវិញ · Panel unavailable. Reload Studio.';
    frame.hidden=true;root.append(note);
  }},12000);
  root.append(frame);
  const field=fields()[0];
  const anchor=field?.form||area(field)?.closest('form,main,[class*="upload-container" i],[class*="upload-card" i],[data-e2e="upload-container"]')||area(field);
  if(anchor&&anchor!==document.body&&anchor!==document.documentElement&&anchor.tagName!=='MAIN') anchor.before(host);
  else (document.querySelector('main')||document.body).prepend(host);
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','aria-busy','accept','src','srcset','href','aria-label','aria-hidden','title','hidden','type','form','data-e2e','data-testid'],characterData:true});
  window.addEventListener('pagehide',close);
  timer=setInterval(watch,180);
  }
})();
