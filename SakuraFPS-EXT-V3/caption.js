// Shared formatter and isolated-world caption session. No writing before
// the two readiness signals (or an explicit recovery on this same upload).
(()=>{
  if(globalThis.sakuraCaption)return;
  const tag='#SakuraFPS',handle='@sakura.fps',line='· Upload Method → '+handle;
  const hashtag=/(?:^|[^\p{L}\p{M}\p{N}_#])#sakurafps(?![\p{L}\p{M}\p{N}_])/iu;
  const username=/(?:^|[^\p{L}\p{M}\p{N}_.@])@sakura\.fps(?![\p{L}\p{M}\p{N}_]|\.+[\p{L}\p{M}\p{N}_])/iu;
  function compose(text,mention,linked=false){
    let add='';
    if(!hashtag.test(text))add=(text&&!/\s$/u.test(text)?' ':'')+tag;
    const tagging=mention&&!linked&&!username.test(text);
    if(tagging){
      if(/· Upload Method →[ \t]*$/i.test(text)&&!add)add=(/\s$/.test(text)?'':' ')+handle;
      else add+=(/[\n\r]$/.test(text+add)?'':'\n')+line;
    }
    return {add,tagging,preview:text+add};
  }

  const visible=el=>{
    if(!el?.isConnected||el.closest('[hidden],[inert],[aria-hidden=true]'))return false;
    const rect=el.getBoundingClientRect();
    return rect.width>0&&rect.height>0&&el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  };
  const isArea=el=>el instanceof HTMLTextAreaElement;
  const draft=el=>el.matches('.public-DraftEditor-content,[data-editor="draft"]')&&
    !!el.querySelector('[data-contents="true"] [data-block="true"]');
  function read(el){
    if(isArea(el))return el.value;
    if(!draft(el))return el.innerText;
    return [...el.querySelectorAll('[data-block="true"]')].map(block=>block.textContent).join('\n');
  }
  function captionLabel(el){
    // Studio often labels the wrapper instead of the Draft.js textbox.
    if(el.closest('[data-e2e*="caption" i],[data-e2e*="description" i],[class*="caption-editor" i],[class*="description-editor" i],[class*="captionEditor" i]'))return true;
    if(!draft(el))return false;
    for(let p=el.parentElement,i=0;p&&i<7;p=p.parentElement,i++){
      if(p.matches('form,main,body'))break;
      if([...p.children].some(n=>!n.contains(el)&&visible(n)&&/^(description|caption|ការពិពណ៌នា)$/i.test(n.innerText?.trim())))return true;
    }
    return false;
  }

  const candidates='textarea,[contenteditable=true],[contenteditable=""],[contenteditable=plaintext-only]';
  const desc=/caption|description|describe your video|ពិពណ៌នា|ការពិពណ៌នា/i;
  function editors(root){
    const found=[...root.querySelectorAll(candidates)].filter(el=>{
      if(!visible(el)||el.matches(':disabled,[readonly],[aria-disabled=true],[aria-readonly=true]')||
         el.parentElement.closest('[contenteditable=true],[contenteditable=""],[contenteditable=plaintext-only]'))return false;
      if(!isArea(el)&&!el.isContentEditable)return false;
      const label=[el.name,el.id,el.getAttribute('aria-label'),el.getAttribute('placeholder'),
        el.getAttribute('data-e2e'),el.getAttribute('data-testid'),
        document.getElementById(el.getAttribute('aria-labelledby'))?.textContent,el.labels?.[0]?.innerText].filter(Boolean).join(' ');
      if(/search|comment|reply|ស្វែងរក/i.test(label)||
        el.closest('[role=search],[role=searchbox],[data-e2e*="comment" i],[data-testid*="comment" i]'))return false;
      return desc.test(label)||captionLabel(el);
    });
    return found;
  }
  function limit(el){
    const options=['maxlength','aria-valuemax','data-max-length','data-maxlength']
      .map(name=>el.getAttribute(name)).filter(v=>v!==null&&/^\d+$/.test(v)).map(Number);
    const box=el.closest('[data-e2e*="caption" i],[data-e2e*="description" i],[class*="caption-editor" i]');
    const counter=box?.querySelector('[data-e2e*="count" i],[class*="counter" i]');
    const max=counter?.innerText.match(/^\s*\d+\s*\/\s*(\d+)\s*$/);
    if(max)options.push(Number(max[1]));
    return options.length?Math.min(...options):4000;
  }
  function exactProfile(a){
    try{
      const url=new URL(a.getAttribute('href'),location.href);
      return url.origin==='https://www.tiktok.com'&&!url.username&&!url.password&&
        /^\/@sakura\.fps\/?$/i.test(url.pathname);
    }catch{return false}
  }
  function linked(el){
    return [...el.querySelectorAll('a[href],[contenteditable=false][data-mention]')].some(n=>
      visible(n)&&n.innerText.trim().toLowerCase()===handle&&
      (n.matches('a')?exactProfile(n):/^@?sakura\.fps$/i.test(n.dataset.mention)));
  }
  // Use only options from the visible mention list belonging to this editor.
  // Never click a link, a form button, a display name or an ambiguous result.
  function option(el,root){
    const ids=(el.getAttribute('aria-controls')||'').split(/\s+/);
    const lists=[...document.querySelectorAll('[role=listbox],[data-e2e="mention-list"],[data-testid="mention-list"]')]
      .filter(n=>visible(n)&&((n.id&&ids.includes(n.id))||
        (root.contains(n)&&n.matches('[data-e2e="mention-list"],[data-testid="mention-list"]'))));
    if(lists.length!==1)return null;
    const matches=[...lists[0].querySelectorAll('[role=option]')].filter(n=>{
      if(!visible(n)||n.closest('a,button,input,label,[aria-disabled=true]'))return false;
      const keys=[n.dataset.username,n.querySelector('[data-e2e="username"],[data-testid="username"]')?.innerText]
        .filter(Boolean).map(s=>s.trim().toLowerCase().replace(/^@?/,'@'));
      const handles=n.innerText.split(/\s+/).filter(s=>s.startsWith('@')).map(s=>s.toLowerCase());
      if(!keys.length&&!n.querySelector('a[href]'))return false;
      const names=[...keys,...handles];
      return names.length>0&&names.every(s=>s===handle)&&
        [...n.querySelectorAll('a[href]')].every(exactProfile)&&!n.querySelector('button,input,[role=button]');
    });
    return matches.length===1?matches[0]:null;
  }

  function event(el,type,add){
    return el.dispatchEvent(new InputEvent(type,{bubbles:true,composed:true,cancelable:type==='beforeinput',
      inputType:add?'insertText':'deleteContentBackward',data:add||null}));
  }
  function supported(el){
    // Model-driven editors with private state cannot be safely patched as HTML.
    return isArea(el)||draft(el)||(!el.matches('[data-lexical-editor],.ProseMirror,.public-DraftEditor-content')&&
      !el.querySelector('[data-contents=true],[data-slate-node],table,ol,ul,iframe,script,style'));
  }
  function append(el,before,add,valid){
    if(!event(el,'beforeinput',add)||!valid()||read(el)!==before)return null;
    const record={before,add,nodes:[]};
    if(isArea(el)){
      el.setRangeText(add,before.length,before.length,'end');
    }else{
      // Append outside existing inline links, tags and formatting. Never
      // reconstruct user HTML or flatten the existing editor.
      const parent=el.lastChild?.matches?.('p,div')?el.lastChild:el;
      if(parent.closest('[contenteditable=false]'))return null;
      const lines=add.split('\n');
      for(const [i,s] of lines.entries()){
        if(i)record.nodes.push(document.createElement('br'));
        if(s)record.nodes.push(document.createTextNode(s));
      }
      const placeholder=parent.lastChild?.nodeName==='BR'?parent.lastChild:null;
      for(const n of record.nodes)parent.insertBefore(n,placeholder);
      if(read(el)!==before+add){
        record.nodes.forEach(n=>n.remove());
        return null;
      }

    }
    record.values=record.nodes.map(n=>n.textContent);
    event(el,'input',add);
    return record;
  }
  function undo(el,record,valid){
    const {before,add,nodes,values}=record;
    const value=read(el);
    const safe=()=>isArea(el)?!record.overwritten&&value.startsWith(before+add):
      nodes.every((n,i)=>el.contains(n)&&n.textContent===values[i]&&(!i||nodes[i-1].nextSibling===n));
    if(!safe()||!event(el,'beforeinput','')||!valid()||read(el)!==value||!safe())return false;
    if(isArea(el))el.setRangeText('',before.length,before.length+add.length,'preserve');
    else nodes.forEach(n=>n.remove());
    const expected=read(el);
    event(el,'input','');
    return read(el)===expected;
  }

  // One content-world session per verified MP4. Neither the popup nor the
  // upload iframe owns the readiness signals or performs the edit.
  function start({root,context,active,mention,notify,stop,owns,bound}){
    let phase='waiting',current=null,preview,record,used=false,busy=false,closed=false;
    let last='',since=0,typing=false,composing=false,revision=0,lastNotice='';
    let receipt=null,retry=false,confirmed=false,changedAt=0,interacted=false;
    const events=new AbortController(),signal=events.signal;
    const deadline=performance.now()+10*60*1000;
    const stable=()=>!composing&&performance.now()-since>=((used||last)?950:2100);
    function inspect(){
      return editors(root).filter(owns);
    }
    const valid=el=>{
      if(closed||document.hidden||performance.now()>=deadline||!context()||
        !bound()||phase==='waiting'||composing||uploading())return false;
      const found=inspect();
      return found.length===1&&found[0]===el;
    };
    function uploading(){
      return [...root.querySelectorAll('progress,[role=progressbar],[data-e2e="upload-progress"],[aria-busy=true]')]
        .some(n=>{
          if(!visible(n))return false;
          if(n.matches('[aria-busy=true]'))return true;
          if(n.matches('progress'))return n.position<1;
          const now=n.getAttribute('aria-valuenow')??n.getAttribute('value');
          if(now===null)return !/^100\s*%$/.test(n.innerText.trim());
          const max=Number(n.getAttribute('aria-valuemax')||n.getAttribute('max')||100);
          return !Number.isFinite(max)||max<=0||Number(now)!==max;
        });
    }
    function report(status,extra={}){
      if(closed)return;
      const view={status,copy:preview?.add.trimStart()??compose('',mention).add,...extra};
      const key=JSON.stringify(view);
      if(key!==lastNotice){lastNotice=key;notify(view)}
    }
    function dispose(){
      if(closed)return;
      closed=true;events.abort();observer.disconnect();clearInterval(timer);clearTimeout(next);
      current=preview=record=receipt=null;last=lastNotice='';
    }
    function end(){if(!closed){dispose();stop()}}
    function changed(e){
      if(closed)return;
      if(!current?.contains(e.target)){
        if(current||!e.target.matches?.(candidates)||!inspect().includes(e.target))return;
        current=e.target;
      }
      if(e.type==='compositionstart'||e.isComposing)composing=true;
      if(e.type==='compositionend')composing=false;
      if(!e.isTrusted&&!e.type.startsWith('composition')&&!e.isComposing)return;
      if(e.type==='input'&&record&&isArea(current)&&!current.value.startsWith(record.before+record.add))record.overwritten=true;
      revision++;typing=true;since=performance.now();
      if(used){
        interacted=true;retry=false;observer.disconnect();
        report('edited',{undo:!!record&&!record.draft,manualUndo:!!record?.draft,copy:''});
      }else report('editing');
    }
    for(const type of ['compositionstart','compositionend','beforeinput','input']){
      document.addEventListener(type,changed,{capture:true,signal});
    }
    for(const type of ['pointerdown','keydown','visibilitychange']){
      document.addEventListener(type,()=>{if(busy)revision++},{capture:true,signal});
    }
    // A read immediately after a write is only provisional. Verify the full
    // value again after a natural blur, editor replacement or model redraw.
    function verifyLater(){
      changedAt=performance.now();schedule();
    }
    document.addEventListener('blur',e=>{
      if(receipt&&current?.contains(e.target)&&e.isTrusted)verifyLater();
    },{capture:true,signal});
    function checkResult(el){
      if(!receipt||interacted||composing)return;
      if(changedAt&&performance.now()-changedAt<350)return;
      const actual=read(el);
      if(actual!==receipt.expected){
        if(!receipt.mismatch){receipt.mismatch=performance.now();return}
        if(performance.now()-receipt.mismatch<400)return;
        const restored=actual===receipt.original;
        preview=compose(actual,mention,linked(el));record=null;
        retry=restored&&!!preview.add&&preview.preview.length<=limit(el);
        report(restored?'reverted':'edited',{apply:retry,preview:retry?preview.preview:actual,copy:restored?preview.add.trimStart():''});
        if(!restored)interacted=true;
        return;
      }
      receipt.mismatch=0;retry=false;
      if(changedAt){confirmed=true;changedAt=0;observer.disconnect()}
      const tagLinked=mention&&linked(el);
      const status=mention&&!tagLinked?'manual':!confirmed?'visible':mention?'tagged':'done';
      report(status,{preview:actual,copy:'',undo:!!record&&!record.draft,manualUndo:!!record?.draft,verified:confirmed});
    }
    function scan(){
      if(closed)return;
      if(performance.now()>=deadline||!context())return end();
      if(document.hidden)return;
      const found=inspect(),el=found.length===1?found[0]:null;
      if(el!==current){
        if(current){revision++;composing=false}
        if(receipt){verifyLater();record=null}
        current=el;since=performance.now();last='';
      }
      if(busy)return;
      if(phase==='waiting')return report('uploading');
      if(!bound())return report('uncertain');
      if(uploading()){since=performance.now();return report('uploading')}
      if(!el)return report(found.length?'ambiguous':'missing');
      if(used)return checkResult(el);
      if(composing)return report('editing');
      const text=read(el);
      if(text!==last){last=text;since=performance.now();revision++}
      preview=compose(text,mention,linked(el));
      const extra={preview:preview.preview};
      if(!supported(el))return report('unsupported',extra);
      if(!stable())return report(typing?'editing':'settling',extra);
      if(!preview.add)return report(mention?(linked(el)?'tagged':'manual'):'exists',extra);
      if(preview.preview.length>limit(el))return report('overflow',extra);
      if(phase!=='accepted')return report('uncertain',{...extra,apply:true});
      if(typing||el.matches(':focus-within')||document.activeElement?.matches('input,textarea,[contenteditable=true]'))
        return report('fresh',{...extra,apply:true});
      void action('auto',preview.preview);
    }
    let next;
    function run(){try{scan()}catch{end()}}
    function schedule(){
      if(!closed&&!next)next=setTimeout(()=>{next=null;run()},60);
    }
    const observer=new MutationObserver(changes=>{
      if(receipt&&changes.some(m=>m.type!=='attributes'&&current?.contains(m.target)))verifyLater();
      schedule();
    });
    function observe(){
      observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,
        attributeFilter:['hidden','disabled','aria-busy','aria-hidden','value','contenteditable','aria-valuenow']});
    }
    observe();
    // Property-only textarea.value changes do not emit mutations.
    const timer=setInterval(run,250);
    run();
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    async function confirmMention(el,rev){
      let candidate=null;
      for(let i=0;i<10;i++){
        await wait(120);
        if(!valid(el)||revision!==rev||read(el)!==preview.preview)return false;
        if(linked(el))break;
        const next=option(el,root);
        if(next&&next===candidate){
          if(!await active()||!valid(el)||revision!==rev||read(el)!==preview.preview||
             option(el,root)!==next||!next.isConnected)return false;
          next.click();
          break;
        }
        candidate=next;
      }
      await wait(180);
      if(!valid(el)||!linked(el))return false;
      await wait(320);
      return valid(el)&&linked(el);
    }
    // A Draft.js caption belongs to the editor's model. Give its paste
    // handler the suffix as plain text, without touching the system clipboard.
    async function pasteDraft(el,original,add,safe){
      const block=[...el.querySelectorAll('[data-block="true"]')].at(-1);
      const leaf=[...block.querySelectorAll('[data-text="true"]')].at(-1);
      const end=leaf?.lastChild;
      if(block.textContent&&(!end||end.nodeType!==Node.TEXT_NODE||leaf.closest('[contenteditable=false]')))return null;
      const range=document.createRange();
      if(end)range.setStart(end,end.length);
      else range.setStart(block.querySelector('[data-offset-key]')||block,0);
      range.collapse(true);
      const node=range.startContainer,offset=range.startOffset;
      const selection=getSelection();
      selection.removeAllRanges();selection.addRange(range);
      // Let the editor receive selectionchange before it handles the paste.
      await wait(90);
      if(!await active()||!safe()||read(el)!==original||
         !selection.isCollapsed||selection.anchorNode!==node||
         selection.anchorOffset!==offset||!el.contains(selection.anchorNode))return null;
      const data=new DataTransfer();data.setData('text/plain',add);
      const paste=new ClipboardEvent('paste',{bubbles:true,composed:true,cancelable:true,clipboardData:data});
      el.dispatchEvent(paste);
      observer.takeRecords(); // The paste itself is not an independent redraw.
      // No DOM fallback here. A rejected paste must never be replayed.
      for(let i=0;i<10&&safe()&&read(el)===original;i++)await wait(60);
      return safe()&&read(el)===original+add?{before:original,add,draft:true}:null;
    }
    async function action(kind,reviewed){
      if(closed||busy||!['auto','apply','undo'].includes(kind))return;
      const automatic=kind==='auto',el=current,rev=revision;
      if(!el||!valid(el)||el.matches(':focus-within'))return;
      if(!stable())return kind==='undo'?report('edited',{undo:true,copy:''}):undefined;
      if(kind==='undo'?!record:!preview?.add||used&&(automatic||!retry))return;
      const original=read(el);
      if(kind!=='undo'&&(reviewed!==preview.preview||!supported(el)||
         (!retry&&original!==last)||preview.preview.length>limit(el)))return;
      busy=true;
      try{
        if(!await active()||!valid(el)||rev!==revision||original!==read(el)||el.matches(':focus-within'))return;
        if(kind==='undo'){
          const removed=!record.draft&&undo(el,record,()=>valid(el)&&rev===revision);
          record=receipt=null;retry=false;observer.disconnect();
          report(removed?'undone':'unsafe');return;
        }
        if(automatic&&(phase!=='accepted'||typing||used))return;
        if(compose(original,mention,linked(el)).add!==preview.add)return;
        used=true;retry=false;interacted=false;confirmed=false;changedAt=0;
        report('applying');
        const safe=()=>valid(el)&&rev===revision&&preview.preview.length<=limit(el)&&supported(el);
        const managed=draft(el);
        if(managed)el.focus({preventScroll:true});
        if(!safe()||read(el)!==original)return report('unsupported');
        receipt={original,expected:preview.preview};
        observe();
        if(managed){
          record=await pasteDraft(el,original,preview.add,safe);
        }else{
          record=append(el,original,preview.add,safe);
          // Ignore our own direct rich-text nodes as proof of a redraw.
          observer.takeRecords();
        }
        if(closed||interacted)return;
        if(!record&&read(el)===original&&!changedAt){
          receipt=null;return report('unsupported',{preview:preview.preview});
        }
        await wait(350);
        if(!valid(el)||interacted)return;
        if(mention&&preview.tagging&&read(el)===preview.preview)await confirmMention(el,rev);
        if(!closed&&valid(el))checkResult(el);
      }catch{report('check',{undo:!!record&&!record.draft})}
      finally{busy=false}
    }
    function signalUpload(value){
      if(closed||phase==='accepted')return;
      phase=value;since=performance.now();run();
    }
    function updateMention(value){
      if(used||busy){revision++;return}
      mention=value;preview=null;since=performance.now();run();
    }
    return {action,dispose,signalUpload,updateMention};
  }
  globalThis.sakuraCaption=Object.freeze({compose,start});
})();
