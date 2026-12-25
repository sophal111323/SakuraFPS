import assert from 'node:assert/strict';

// Reuse browser.mjs's paired, network-isolated MV3 fixture. The only Post
// click here targets a local form whose submit handler prevents navigation.
export async function testCaption({page,browser,sw,upload,frames,choose,state,wait,sample}){
  const tag='#SakuraFPS',line='· Upload Method → @sakura.fps',both=tag+'\n'+line;
  const storage=()=>sw.evaluate(()=>chrome.storage.local.get(null));
  const prefs=async()=>{const {captionCredit,captionMention,...other}=await storage();return other};
  await sw.evaluate(()=>chrome.storage.local.set({copy:true})); // legacy Copy is not consent
  const prior=await prefs();
  const area=page.locator('textarea');
  const badge=page.locator('#sakurafps-status[role=button]');
  const text=()=>area.inputValue();
  const fresh=async(value='',ui='default',p=page)=>{
    await p.goto(upload+'?ui='+ui);
    await p.evaluate(value=>{
      const el=document.querySelector('textarea');
      el.name='description';el.value=value;
      window.posted=[];
      el.form.addEventListener('submit',()=>posted.push(el.value));
    },value);
    return frames(p);
  };
  const complete=async(p=page)=>p.evaluate(()=>document.querySelector('progress').value=1);
  const start=async(f,finish=true)=>{
    await choose(f);await state(f,'accepted');
    if(finish)await complete(f.page());
    await f.page().locator('#sakurafps-status[role=button]').click();
    await f.locator('#creditOn').waitFor({state:'visible'});
  };
  const note=async(f,re)=>{
    try{await f.waitForFunction(s=>new RegExp(s).test(document.querySelector('#creditNote').textContent),re,{timeout:6000})}
    catch(e){console.error('Expected stage',re,'got',await f.locator('#creditNote').textContent());throw e}
  };
  const apply=async f=>f.click('#creditApply',{timeout:5000});
  let f=await fresh('My caption');
  const open=async f=>f.click('#credit summary');
  await open(f);
  assert.equal(await f.isChecked('#creditOn'),false);
  assert.equal(await f.isChecked('#creditMention'),false);
  assert.equal(await f.textContent('#creditPreview'),tag);
  assert.match(await f.textContent('#credit summary'),/បន្ថែមឈ្មោះ/);
  await choose(f);await state(f,'accepted');await complete();await wait(1200);
  assert.equal(await badge.count(),0);assert.equal(await text(),'My caption');
  assert.deepEqual(await storage(),prior);
  console.log('PASS OFF, exact Khmer preview, no implicit opt-in or writes');
  const initial='វីដេអូរបស់ខ្ញុំ ❤️\nhttps://example.test/a @friend';
  f=await fresh(initial);
  await f.click('#lang');
  await f.waitForFunction(()=>document.documentElement.lang==='en');
  prior.lang='en';
  await open(f);
  const popup=await browser.newPage();
  await popup.goto(sw.url().replace('background.js','popup.html'));
  await popup.click('#credit summary');
  assert(!await popup.isChecked('#captionCredit'));assert(!await popup.isChecked('#captionMention'));
  await popup.check('#captionCredit');
  await f.locator('#creditOnce').waitFor();
  await popup.close();await page.bringToFront();
  await start(f,false);await note(f,'finish uploading');
  assert.equal(await text(),initial);assert(!await f.isVisible('#creditApply'));
  await complete();await note(f,'Credit visible');
  assert.equal(await f.textContent('#creditPreview'),initial+' '+tag);
  await area.focus();await area.blur();await note(f,'Hashtag added');
  assert.equal(await text(),initial+' '+tag);
  await area.fill(initial+' '+tag+' 🌸');await badge.click();await badge.click();await wait(1100);
  await f.click('#creditUndo');await note(f,'Credit removed');
  assert.equal(await text(),initial+' 🌸');
  await area.fill('Final ❤️');await area.blur();await wait(1000);
  assert.deepEqual(await page.evaluate(()=>posted),[]);
  assert.equal(await page.evaluate(()=>seen.submit),0);
  assert(await page.isChecked('form input[type=checkbox]'));
  await page.locator('form button').click();
  assert.deepEqual(await page.evaluate(()=>posted),['Final ❤️']);
  assert.equal(await page.evaluate(()=>seen.submit),1);
  console.log('PASS opt-in, upload gate, Khmer/emoji/URL, safe Undo, only native mock Post submits final edits');

  f=await fresh();
  await open(f);await f.check('#creditMention');
  await f.waitForFunction(s=>document.querySelector('#creditPreview').textContent===s,both);
  await start(f);await note(f,'Select @sakura.fps in TikTok');
  assert.equal(await text(),both);
  await area.fill('');await area.blur();
  await page.evaluate(()=>{for(let i=0;i<3;i++)document.querySelector('textarea').dispatchEvent(new Event('input',{bubbles:true}))});
  await wait(1200);assert.equal(await text(),'');assert(!await f.isVisible('#creditApply'));
  await f.click('#creditUndo');await note(f,'manually');assert.equal(await text(),'');
  console.log('PASS both, blank, missing picker, duplicate events, deletion respected and unsafe Undo');

  f=await fresh('First #SakuraFPS2 @sakura.fps2');
  await start(f);
  await area.focus();
  await area.evaluate(e=>e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));
  await wait(1100);assert(!await f.isVisible('#creditApply'));
  await area.evaluate(e=>{e.value+=' ខ្មែរ';e.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));e.blur()});
  await note(f,'Caption changed');
  assert.equal(await f.textContent('#creditPreview'),(await text())+' '+both);
  await page.evaluate(()=>{
    const el=document.querySelector('textarea');
    const list=document.createElement('div');list.id='picker';list.role='listbox';
    list.innerHTML='<div role="option" data-username="sakura.fps">@sakura.fps</div><div role="option" data-username="SAKURA.FPS">@SAKURA.FPS</div>';
    list.onclick=()=>window.guessed=true;el.after(list);el.setAttribute('aria-controls','picker');
  });
  await apply(f);await note(f,'Select @sakura.fps');
  assert.equal(await text(),'First #SakuraFPS2 @sakura.fps2 ខ្មែរ '+both);
  assert(!await page.evaluate(()=>window.guessed));
  console.log('PASS IME composition, partial tokens, fresh preview, ambiguous account never selected');

  f=await fresh('My first video ❤️ #sAkUrAfPs @SAKURA.FPS');
  await start(f);await note(f,'Select @sakura.fps');assert(!await f.isVisible('#creditApply'));
  assert.equal(await text(),'My first video ❤️ #sAkUrAfPs @SAKURA.FPS');
  await f.click('#creditSkip');await badge.waitFor({state:'detached'});
  f=await fresh('Existing @Sakura.Fps');
  await area.evaluate(e=>e.maxLength=21);
  await start(f);await note(f,'exceeds');
  assert.equal(await text(),'Existing @Sakura.Fps');assert(!await f.isVisible('#creditApply'));
  await f.click('#creditCopy');
  await f.waitForFunction(()=>document.querySelector('#creditCopied').textContent.length>0);
  await area.evaluate(e=>e.maxLength=4000);
  await note(f,'Select @sakura.fps');
  assert.equal(await text(),'Existing @Sakura.Fps '+tag);
  console.log('PASS existing tokens, per-job Skip, overflow, Copy fallback, existing mention without extra arrow');

  f=await fresh();
  await area.evaluate(e=>{
    const ed=document.createElement('div');ed.contentEditable='true';ed.id='description';
    ed.innerHTML='<b>My first video ❤️</b> <a href="/@other">@other</a>';
    e.replaceWith(ed);
    ed.oninput=()=>{
      const list=document.createElement('div');list.role='listbox';list.id='picker';
      ed.setAttribute('aria-controls','picker');
      list.innerHTML='<div role="option" data-username="sakura.fps2">@sakura.fps2</div><div role="option" data-username="sakura.fps">@sakura.fps</div>';
      list.onclick=event=>{
        window.chosen=event.target.innerText;
        const node=ed.lastChild;
        node.textContent=node.textContent.replace('@sakura.fps','');
        const anchor=document.createElement('a');anchor.href='https://www.tiktok.com/@sakura.fps';
        anchor.textContent=window.chosen;ed.append(anchor);
        setTimeout(()=>anchor.replaceWith(anchor.cloneNode(true)),80);
        list.remove();
      };
      ed.after(list);
    };
  });
  await start(f);await note(f,'Verified');
  assert.equal(await page.evaluate(()=>window.chosen),'@sakura.fps');
  assert.equal(await page.innerText('#description'),'My first video ❤️ @other '+both);
  assert.equal(await page.innerText('#description b'),'My first video ❤️');
  assert.equal(await page.locator('#description a').count(),2);
  await page.evaluate(()=>document.querySelector('#description').replaceWith(document.querySelector('#description').cloneNode(true)));
  await wait(650);await note(f,'Verified');
  assert.equal(await page.innerText('#description'),'My first video ❤️ @other '+both);
  console.log('PASS exact unique picker, re-rendered tag, prior formatting and link, replaced editor');

  f=await fresh('Keep');
  await open(f);await f.check('#skipOnce');
  await choose(f);await state(f,'accepted');await complete();await wait(500);
  assert.equal(await badge.count(),0);assert.equal(await text(),'Keep');
  f=await fresh('Failed','reject');
  await choose(f);await state(f,'rejected');await badge.click();assert(!await f.isVisible('#creditApply'));
  assert.equal(await text(),'Failed');
  f=await fresh('Native');
  await page.locator('#native').setInputFiles(sample);await complete();await wait(1200);
  assert.equal(await badge.count(),0);assert.equal(await text(),'Native');
  console.log('PASS skip once, rejection and native uploads do not create a review');

  f=await fresh('Tab one');
  await start(f,false);await note(f,'finish uploading');
  const second=await browser.newPage();
  const other=await fresh('Tab two','default',second);
  await start(other);await note(other,'Select @sakura.fps');
  assert.equal(await second.inputValue('textarea'),'Tab two '+both);
  assert.equal(await text(),'Tab one');
  assert.equal(await second.evaluate(()=>seen.submit),0);
  await second.close();await page.bringToFront();
  await page.evaluate(()=>document.querySelector('[data-e2e="account-name"]').textContent='New author');
  await badge.waitFor({state:'detached'});assert.equal(await text(),'Tab one');
  f=await fresh('Unsupported');
  await area.evaluate(e=>{
    const editor=document.createElement('div');editor.contentEditable='true';editor.id='caption';
    editor.className='public-DraftEditor-content';editor.innerText=e.value;e.replaceWith(editor);
  });
  await start(f);await note(f,'Unsupported editor');
  assert(!await f.isVisible('#creditApply'));assert(await f.isVisible('#creditCopy'));
  assert.equal(await page.innerText('#caption'),'Unsupported');
  await page.evaluate(()=>document.querySelector('form').replaceWith(document.querySelector('form').cloneNode(true)));
  await badge.waitFor({state:'detached'});assert(!await f.isVisible('#creditApply'));
  assert.equal(await page.innerText('#caption'),'Unsupported');
  f=await fresh('Ambiguous');
  await area.evaluate(e=>e.after(e.cloneNode(true)));
  await start(f);await note(f,'Editor ambiguous');
  assert(!await f.isVisible('#creditApply'));
  await page.evaluate(()=>history.pushState({},'', '/tiktokstudio/home'));
  await page.locator('#sakurafps-v3').waitFor({state:'detached'});
  assert.equal(await area.first().inputValue(),'Ambiguous');
  console.log('PASS copy-only for unsupported or ambiguous editor, form replacement and route exit');
  // Emulate the editor keeping its own state across a complete picker swap.
  async function studio(behavior){
    const f=await fresh('');
    await page.evaluate(behavior=>{
      const picker=document.querySelector('form');
      const shell=document.createElement('section');
      // Remove the extension's former anchor along with the upload form.
      picker.before(shell);shell.append(picker);
      picker.querySelector('input[type=file]').addEventListener('change',e=>{
        const name=e.target.files[0].name;
        setTimeout(()=>{
        const card=document.createElement('div');
        card.innerHTML='<section><strong></strong><div>Uploaded (9.92 MB)</div><div data-e2e="replace-video"><button type="button">Replace</button><input type="file" hidden accept="video/*"></div></section>'+
          '<div class="caption-editor"><label>Description</label><div class="public-DraftEditor-content" role="textbox" contenteditable="true"></div></div>'+
          '<button type="button">Post</button>';
        const title=card.querySelector('strong');
        title.textContent=behavior==='wrong'?'another.mp4':name;
        if(behavior==='ok'){
          const main=document.createElement('main');
          main.append(document.querySelector('[data-e2e="account-name"]'),card);
          document.querySelector('main').replaceWith(main);
        }else shell.replaceWith(card);
        const ed=card.querySelector('[role=textbox]');
        window.model='video_20261221_124518__1__SakuraFPS y6';
        window.pastes=0;
        function render(){
          const host=document.createElement('div');host.dataset.contents='true';
          for(const line of model.split('\n')){
            const block=document.createElement('div');block.dataset.block='true';
            const span=document.createElement('span');span.dataset.text='true';
            span.textContent=line;block.append(span);host.append(block);
          }
          ed.replaceChildren(host);
        }
        render();
        ed.onblur=()=>setTimeout(render,30);
        ed.onpaste=event=>{
          event.preventDefault();pastes++;
          const selection=getSelection(),last=ed.querySelector('[data-contents]').lastChild.lastChild.firstChild;
          if(!selection.isCollapsed||selection.anchorNode!==last||selection.anchorOffset!==last.length)return;
          if(behavior==='reject')return;
          const old=model;
          model+=event.clipboardData.getData('text/plain');render();
          if(behavior==='rollback')setTimeout(()=>{window.model=old;render()},280);
          else setTimeout(render,150);
        };
        card.querySelector(':scope > button').onclick=()=>posted.push(model);
        },40);
      });
    },behavior);
    await choose(f);
    return f;
  }
  f=await studio('ok');
  await state(f,'accepted');
  const example='video_20261221_124518__1__SakuraFPS y6';
  const expected=example+' '+both;
  // No panel, review or Post click is allowed to trigger insertion.
  await wait(4000);
  assert.equal(await page.evaluate(()=>pastes),1,'expected an automatic editor paste without Review Caption');
  await page.locator('[role=textbox]').focus();await page.locator('[role=textbox]').blur();
  await wait(500);
  assert.equal(await page.evaluate(()=>model),expected);
  assert.equal(await page.innerText('[role=textbox]'),expected);
  assert.deepEqual(await page.evaluate(()=>posted),[]);
  await page.getByRole('button',{name:'Post',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>posted),[expected]);
  console.log('PASS exact user example in controlled state, after blur/re-render, one manual mock Post');
  for(const behavior of ['reject','rollback']){
    f=await studio(behavior);
    await state(f,'accepted');await badge.click();
    await note(f,behavior==='reject'?'Unsupported':'Credit did not persist');
    assert.equal(await page.evaluate(()=>model),example);
    assert.equal(await page.evaluate(()=>pastes),1);
    assert(await f.isVisible('#creditCopy'));assert.equal(await f.isVisible('#creditApply'),behavior==='rollback');
  }
  f=await studio('wrong');
  await state(f,'unknown',16000);
  assert.equal(await page.evaluate(()=>pastes),0);
  assert(!await f.isVisible('#creditApply'));
  console.log('PASS rejected or rolled-back paste, copy fallback, no replays, wrong filename refused');
  // Older uploader layouts remove even the extension iframe synchronously.
  f=await fresh('');
  await page.evaluate(()=>{
    const input=document.querySelector('#native');
    input.addEventListener('change',()=>{
      document.querySelector('#sakurafps-v3')?.remove();
      setTimeout(()=>document.querySelector('progress').value=1,800);
      setTimeout(()=>{
        const old=document.querySelector('textarea');
        const replacement=old.cloneNode(true);replacement.value='Delayed _SakuraFPS @sakuraxfps';
        old.replaceWith(replacement);
        const decoy=document.createElement('textarea');decoy.name='searchCaption';replacement.after(decoy);
      },1400);
    });
  });
  await choose(f);
  await page.waitForFunction(s=>document.querySelector('[name=description]').value===s,'Delayed _SakuraFPS @sakuraxfps '+both,{timeout:9000});
  assert.equal(await page.inputValue('[name=searchCaption]'),'');
  assert.equal(await page.evaluate(()=>seen.submit),0);
  assert.equal(await page.evaluate(()=>seen.changes),1);
  console.log('PASS detached iframe, early acceptance, delayed title, editor replacement and excluded search box');
  f=await fresh('Stable _SakuraFPS');
  await start(f,false);await wait(1600);
  assert.equal(await text(),'Stable _SakuraFPS');
  await area.evaluate(el=>{
    // Reject DOM-only changes by rendering from independent persisted state on blur.
    el.addEventListener('blur',()=>{el.value='Stable _SakuraFPS'},{once:true});
  });
  await complete();await note(f,'Select @sakura.fps');
  await area.focus();await area.blur();await note(f,'Credit did not persist');
  await wait(1200);assert.equal(await text(),'Stable _SakuraFPS');
  assert(await f.isVisible('#creditApply'));assert(await f.isVisible('#creditCopy'));
  await apply(f);await note(f,'Select @sakura.fps');
  assert.equal(await text(),'Stable _SakuraFPS '+both);
  console.log('PASS late acceptance, DOM-only rollback on blur, explicit retry only');
  f=await fresh('Not accepted','silent');
  await choose(f);await state(f,'unknown',16000);await wait(1200);
  assert.equal(await text(),'Not accepted');
  await badge.click();await note(f,'Check this upload');
  assert(await f.isVisible('#creditApply'));assert(await f.isVisible('#creditCopy'));
  await apply(f);await note(f,'Select @sakura.fps');
  assert.equal(await text(),'Not accepted '+both);
  assert.equal(await page.evaluate(()=>seen.changes),1);
  assert.equal(await page.evaluate(()=>seen.submit),0);
  console.log('PASS files alone do not prove acceptance, explicit recovery without a second attachment');
  f=await fresh('Off');
  await start(f);await f.uncheck('#creditOn');
  await badge.waitFor({state:'detached'});assert.equal(await text(),'Off');
  assert.equal(await page.evaluate(()=>seen.submit),0);
  assert.deepEqual(await prefs(),prior);
  const stored=await storage();
  assert.equal(stored.captionCredit,false);assert.equal(stored.captionMention,true);
  console.log('PASS two isolated tabs, account switch, opt-out, only explicit preference keys persisted');
}
