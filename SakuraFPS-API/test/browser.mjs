import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {randomUUID,createHash} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {build} from '../build.mjs';
import {prepareFile} from '../../js/processor.js';

const testDir=mkdtempSync(join(tmpdir(),'sakura-v3-'));
const fake=process.argv.includes('--fake');
const sample=fileURLToPath(new URL('../../sample/test-60fps.mp4',import.meta.url));
const input=readFileSync(sample);
const hash=b=>createHash('sha256').update(b).digest('hex');
const expected='fefe14abf018b3fa9403828cebcfee62e522892f80d86b15b9a5f03924bd92c4';
const fixture=readFileSync(new URL('uploader.html',import.meta.url));
const listen=async server=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port};
const siteServer=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html'});res.end(fixture)});
const site=await listen(siteServer);
const upload=site+'/tiktokstudio/upload/';
let originals=0, corrupt=false, stalled=false, api, stop, code, browser, canceled=0;
async function stub(){
  const processed=await prepareFile(new File([input],'sample.mp4',{type:'video/mp4'}),'obx');
  const result=Buffer.from(await processed.file.arrayBuffer());
  assert.equal(hash(result),expected);
  const jobs=new Map();
  const service=createServer(async(req,res)=>{
    const json=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))};
    if(req.url==='/api/v1/pair')return json({token:'a'.repeat(64),expires:Date.now()+600000});
    assert.equal(req.headers.authorization,'Bearer '+'a'.repeat(64));
    const chunks=[];for await(const b of req)chunks.push(b);
    const body=Buffer.concat(chunks);
    if(req.url==='/api/v1/jobs'){
      const j={jobId:randomUUID(),mode:JSON.parse(body).mode,state:'created',expires:Date.now()+600000};
      jobs.set(j.jobId,j);return json(j);
    }
    const [id,action]=req.url.split('/').slice(4),j=jobs.get(id);
    if(req.method==='DELETE'){canceled++;return json({})}
    if(action==='input'){assert.equal(hash(body),hash(input));originals++;j.state='uploaded'}
    if(action==='process'){j.state='queued';res.statusCode=202}
    if(action==='result'){
      res.writeHead(200,{'Content-Length':result.length,'Content-Type':'video/mp4','X-Job-Id':id,'X-Mode':j.mode});
      return res.end(corrupt?Buffer.alloc(result.length):result);
    }
    if(!action&&!stalled)Object.assign(j,{state:'ready',result:{...processed.after,size:result.length,sha256:expected}});
    json(j);
  });
  api=await listen(service);stop=()=>service.close();code='c'.repeat(48);
}
try{
  if(fake) await stub();
  else {
    const {start,pairCode}=await import('../server.mjs');
    const service=await start({dir:join(testDir,'private'),port:0});
    api=service.origin;stop=service.close;code=pairCode(service.dir);
  }
  const ext=join(testDir,'unpacked');
  build({dest:ext,api,site,test:true});
  browser=await chromium.launchPersistentContext('',{headless:true,channel:process.env.SAKURA_TEST_CHANNEL||'chromium',args:[
    '--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  console.log('Browser',browser.browser().version());
  const errors=[];browser.on('weberror',e=>{errors.push(e.error().message);console.error(e.error().message)});
  let downloads=0;
  const watch=p=>p.on('download',()=>downloads++);
  browser.on('page',watch);
  const page=browser.pages()[0];watch(page);page.setDefaultTimeout(15000);
  let sw=browser.serviceWorkers()[0]||await browser.waitForEvent('serviceworker');
  const base=sw.url().replace('background.js','');
  await page.goto(upload+'?ui=default');
  const popup=await browser.newPage();
  await popup.goto(base+'popup.html');
  await popup.locator('#code').fill(code);await popup.click('#pair');
  await popup.waitForSelector('[data-paired=yes]');
  for(const option of ['#cloud','#auto']){
    if(!await popup.isChecked(option))await popup.check(option);
  }
  await popup.click('#enable');
  await popup.waitForSelector('[data-enabled=yes]');
  await popup.click('#enable');await popup.waitForSelector('[data-enabled=no]');
  assert(await popup.isChecked('#cloud')&&await popup.isChecked('#auto'));
  await popup.click('#enable');await popup.waitForSelector('[data-automatic=yes]');
  assert.equal(await popup.locator('body').getAttribute('data-paired'),'yes');
  console.log('PASS Close and Open retain paired session and selections');
  await popup.close();await page.bringToFront();
  const frames=async(p=page,enabled=true)=>{
    for(let i=0;i<100;i++){
      const frame=p.frames().find(f=>f.url()===base+'panel.html');
      if(frame&&await frame.locator('#pick').isVisible()&&(enabled?await frame.locator('#pick').isEnabled():await frame.locator('#status').textContent()))return frame;
      await wait(100);
    }
    console.log('diagnostic',p.frames().map(f=>f.url()),await sw.evaluate(()=>chrome.scripting.getRegisteredContentScripts()));
    throw Error('Picker unavailable');
  };
  const choose=async f=>{
    const event=f.page().waitForEvent('filechooser');
    await f.click('#pick');await (await event).setFiles(sample);
  };
  const state=async(f,value,timeout=40000)=>f.waitForFunction(v=>document.body.dataset.state===v,value,{timeout,polling:80}).catch(async e=>{
    console.error('expected',value,await f.locator('body').innerText());throw e});
  const untouched=async(p=page)=>assert.deepEqual(await p.evaluate(()=>seen),{files:[],changes:0,submit:0,click:0});
  async function collapsed(p){
    assert(await p.evaluate(()=>window.collapsedAtHandoff),'panel must collapse before the native change');
    assert.equal(await p.locator('#sakurafps-v3').boundingBox(),null,'no space above Studio');
    assert(await p.locator('#sakurafps-status').isVisible(),'keep the small badge');
  }
  async function success(f,mode='optimize'){
    const p=f.page();
    await state(f,'accepted');await wait(250);await collapsed(p);
    assert.deepEqual(await p.evaluate(()=>seen),{files:[['test-60fps_SakuraFPS'+(mode==='obx'?'':'_Optimize')+'.mp4',expected]],changes:1,submit:0,click:0});
    if(await p.locator('textarea').count()){
      assert.equal(await p.locator('textarea').inputValue(),'My caption');
      assert(await p.locator('input[type=checkbox]').isChecked());
    }
    assert.equal(downloads,0);
  }
  if(process.argv.includes('--caption')){
    const {testCaption}=await import('./caption.mjs');
    await testCaption({page,browser,sw,upload,frames,choose,state,wait,sample});
  }else{
  let f=await frames();
  if(!fake){
    const {pairCode}=await import('../server.mjs');
    const pairAgain=async()=>{
      const p=await browser.newPage();
      await p.goto(base+'popup.html');
      await p.locator('#code').fill(pairCode(join(testDir,'private')));
      await p.click('#pair');await p.waitForSelector('[data-paired=yes]');
      await p.close();await page.bringToFront();
      await f.waitForFunction(()=>!document.querySelector('#pick').disabled);
      await untouched();
    };
    await sw.evaluate(()=>chrome.storage.session.remove('auth'));
    await f.locator('#reconnect').waitFor({state:'visible'});
    assert(await f.locator('#pick').isDisabled());
    await pairAgain();
    await sw.evaluate(async()=>{
      const {auth}=await chrome.storage.session.get('auth');
      await chrome.storage.session.set({auth:{...auth,token:'0'.repeat(64)}});
    });
    await wait(400);await choose(f);
    await f.locator('#reconnect').waitFor({state:'visible'});
    assert(await f.locator('#pick').isDisabled());
    await pairAgain();
    console.log('PASS missing session, rejected stale token, same-tab re-pair, no replay');
  }
  assert.equal(await f.locator('#mode').inputValue(),'obx');
  assert.equal(await f.locator('#mode option:checked').textContent(),'SakuraFPS');
  await choose(f);await success(f,'obx');
  console.log('PASS SakuraFPS selected and used by default without a manual change');
  assert.equal(browser.pages().length,1);
  console.log('PASS',fake?'known fake MP4':'real API','through paired MV3. One change, exact bytes, no original/download/tab/submit/edits.');
  const fresh=async ui=>{
    await page.goto(upload+'?ui='+ui);await page.bringToFront();return frames();
  };
  f=await fresh('transition');
  assert.equal(await f.locator('#mode').inputValue(),'obx');
  await f.selectOption('#mode','optimize');
  await f.evaluate(()=>{
    const send=MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage=function(m,...args){
      send.call(this,m,...args);
      if(m.type==='attach')send.call(this,m,...args);
    };
  });
  await choose(f);await success(f,'optimize');
  console.log('PASS transition and duplicate verified output message');
  const banner="<div>A video you were editing wasn’t saved. Continue editing? <button>Discard</button><button>Continue</button></div>";
  const showDraft=()=>page.evaluate(html=>document.querySelector('#draft').innerHTML=html,banner);
  const clearDraft=()=>page.evaluate(()=>document.querySelector('#draft').replaceChildren());
  async function intactBanner(){
    assert(await page.locator('#draft button').first().isVisible());
    assert.deepEqual(await page.locator('#draft button').allTextContents(),['Discard','Continue']);
    assert.equal(await page.evaluate(()=>seen.click),0);
  }
  // Exercise the same screen position as the native picker. Do not give the
  // native file input any test data, even when the assignment would be rejected.
  f=await fresh('zone');
  await f.waitForFunction(()=>document.body.dataset.layout==='zone');
  await showDraft();await wait(750);
  assert(await f.locator('#pick').isEnabled());await untouched();
  assert.equal(await f.locator('#mode').inputValue(),'optimize');
  console.log('PASS explicit Optimize choice remembered after navigation');
  const zone=page.locator('.upload-container');
  const bounds=await zone.boundingBox();
  const button=await f.locator('#pick').boundingBox();
  assert(button.y>bounds.y&&button.y+button.height<bounds.y+bounds.height);
  assert(await zone.evaluate(el=>el.inert));
  assert.equal(await page.locator('#sakurafps-status').count(),1);
  const status=await page.locator('#sakurafps-status').boundingBox();
  assert(Math.abs(status.x+status.width/2-page.viewportSize().width/2)<3&&status.y<30);
  if(process.env.SAKURA_PREVIEW)await page.screenshot({path:process.env.SAKURA_PREVIEW});
  const event=page.waitForEvent('filechooser');
  await page.mouse.click(button.x+button.width/2,button.y+button.height/2);
  const picker=await event;
  assert.equal(await picker.element().getAttribute('id'),'file');
  await picker.setFiles(sample);await success(f);await intactBanner();
  assert(!await zone.evaluate(el=>el.inert));
  console.log('PASS top badge, click in original upload rectangle, verified change once, restore uploader');
  f=await fresh('zone');
  await f.waitForFunction(()=>document.body.dataset.layout==='zone');
  await showDraft();
  await page.evaluate(()=>{
    const prompt=document.querySelector('#draft');
    prompt.setAttribute('role','alert');
    prompt.setAttribute('data-e2e','upload-draft');
    document.querySelector('form').prepend(prompt);
  });
  await wait(750);assert(await f.locator('#pick').isEnabled());await untouched();
  const target=await zone.boundingBox();
  const dragSession=await browser.newCDPSession(page);
  const point={x:Math.round(target.x+target.width*0.32),y:Math.round(target.y+target.height*0.44)};
  for(const type of ['dragEnter','dragOver','drop']){
    await dragSession.send('Input.dispatchDragEvent',{type,...point,data:{items:[],files:[sample],dragOperationsMask:1}});
  }
  await dragSession.detach();
  await success(f);
  await intactBanner();
  assert(!await page.evaluate(()=>window.rawDrop));
  console.log('PASS browser file drop inside upload rectangle. No source drop at uploader.');
  if(!fake){
    const high=join(testDir,'above.mp4');
    const ff=['-nostdin','-loglevel','error','-xerror'];
    execFileSync('ffmpeg',[...ff,'-i',sample,'-vf','scale=720:1280:flags=lanczos','-c:v','libx264','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-preset','ultrafast','-crf','8','-threads','2','-g','60','-c:a','copy',high]);
    const {parse}=await import('../../js/mp4.js');
    const {optimizationFor}=await import('../../js/budget.js');
    const profile=async b=>{const m=await parse(new Blob([b]));return {...optimizationFor(m.video),frames:m.video.n,comment:m.comment}};
    const before=await profile(readFileSync(high));
    assert(!before.skip);
    f=await fresh('zone');await f.waitForFunction(()=>document.body.dataset.layout==='zone');
    await showDraft();await wait(750);
    const inputEvent=page.waitForEvent('filechooser');
    await f.click('#pick');await (await inputEvent).setFiles(high);
    await state(f,'accepted',100000);await collapsed(page);await intactBanner();
    const size=await page.evaluate(()=>document.querySelector('#native').files[0].size);
    const chunks=[];
    for(let i=0;i<size;i+=131072){
      chunks.push(Buffer.from(await page.evaluate(async offset=>{
        const file=document.querySelector('#native').files[0];
        return Array.from(new Uint8Array(await file.slice(offset,offset+131072).arrayBuffer()));
      },i)));
    }
    const received=Buffer.concat(chunks),after=await profile(received);
    assert.equal(after.frames,before.frames);assert.equal(after.comment,'SakuraFPS');
    assert(after.sourceBitrate<before.sourceBitrate&&after.sourceBitrate<=1e7);
    assert.deepEqual(await page.evaluate(()=>seen),{files:[['above_SakuraFPS_Optimize.mp4',hash(received)]],changes:1,submit:0,click:0});
    console.log('PASS UI Optimize',before.sourceBitrate,'->',after.sourceBitrate,'bps, frames',after.frames,'one processed MP4');
  }
  // The screenshot's passive notice may be marked, unmarked, or inside
  // the upload form. Neither action is required for an independent upload.
  await page.goto(upload+'?ui=draft');f=await frames();
  await untouched();await choose(f);await success(f);await intactBanner();
  console.log('PASS marked resume notice stays untouched on a single empty uploader');
  const beforeDraft=originals;
  f=await fresh('zone');await showDraft();
  await page.evaluate(()=>{
    const prompt=document.querySelector('#draft');
    prompt.setAttribute('role','dialog');
  });
  await state(f,'blocked',4000);
  await f.waitForFunction(()=>document.querySelector('#status').innerText.includes('Continue'));
  assert(await f.locator('#pick').isDisabled());await untouched();
  await f.click('#lang');await f.waitForFunction(()=>document.querySelector('#status').innerText.includes('unsaved video'));
  await f.click('#lang');
  await page.evaluate(()=>{
    document.querySelector('#draft').removeAttribute('role');
    document.querySelector('#native').disabled=true;
  });
  await wait(1100);assert(await f.locator('#pick').isDisabled());
  await page.evaluate(()=>document.querySelector('#native').disabled=false);
  f=await frames();await untouched();assert.equal(originals,beforeDraft);
  await choose(f);await success(f);await intactBanner();
  console.log('PASS modal and busy uploader blocked, fresh selection after recovery with banner still present');
  // Studio 3.0.1 regression: clearing a draft leaves no legacy data-e2e
  // attribute. A profile link in the header should be sufficient on its own.
  const originalCount=originals;
  const replaceIdentity=html=>page.evaluate(html=>{
    const old=document.querySelector('#identity,[data-e2e="account-name"]');
    old.outerHTML='<div id="identity">'+html+'</div>';
  },html);
  await page.goto(upload+'?ui=draft');f=await frames(page,false);
  await replaceIdentity('<a href="/@not_a_profile">Caption mention</a><nav hidden><a href="/@hidden">Hidden</a></nav>');
  await clearDraft();
  await f.waitForFunction(()=>document.querySelector('#status').textContent.includes('Profile'));
  assert(await f.locator('#pick').isDisabled());await untouched();
  const header='<header><a aria-label="View profile" href="/@studio.author?lang=en">My profile</a></header>';
  await replaceIdentity(header+'<aside><a href="/@other">Other profile</a></aside>');
  await wait(900);assert(await f.locator('#pick').isDisabled());
  await replaceIdentity(header+'<nav><a href="/@studio.author/video/123">Video</a></nav>');
  f=await frames();await untouched();assert.equal(originals,originalCount);
  await choose(f);await success(f);
  console.log('PASS missing, hidden and ambiguous accounts blocked. Visible Studio profile after draft enables one handoff.');
  if(fake){
    await browser.route('https://p16-sign.tiktokcdn.com/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"></svg>'}));
    const avatar=key=>'<aside><div class="TUXAvatar"><img width="30" height="30" src="https://p16-sign.tiktokcdn.com/tos-maliva-avt-0068/'+key+'~c5_100x100.jpeg?x=1"></div></aside>';
    f=await fresh('avatar');
    await replaceIdentity(avatar('defaultplaceholder'));
    await state(f,'blocked',4000);
    await replaceIdentity(avatar('579ab023fe678900'));
    f=await frames();stalled=true;
    await choose(f);await state(f,'queued');
    await page.evaluate(()=>{document.querySelector('aside img').src=document.querySelector('aside img').src.replace('?x=1','?x=2')});
    await wait(500);await state(f,'queued',2000);
    await replaceIdentity(avatar('7568a92b66554433'));
    await state(f,'blocked',3000);await untouched();
    f=await fresh('profile-switch');await replaceIdentity(header);
    await choose(f);await state(f,'queued');
    await page.evaluate(()=>document.querySelector('header a').href='/@elsewhere');
    await state(f,'blocked',3000);await untouched();stalled=false;
    console.log('PASS avatar recognition, signed URL renewal and account switches via avatar or profile link');
  }
  if(fake){
    stalled=true;
    f=await fresh('zone');await choose(f);await state(f,'queued');
    await showDraft();await wait(850);await state(f,'queued',2000);await untouched();
    stalled=false;await success(f);await intactBanner();
    console.log('PASS passive notice arriving during processing does not interrupt handoff');
    f=await fresh('zone');
    await page.evaluate(html=>{
      document.addEventListener('change',()=>{
        const alert=document.querySelector('#draft');
        alert.innerHTML=html;alert.setAttribute('role','alert');
        document.querySelector('form').prepend(alert);
      },{once:true});
    },banner);
    await choose(f);await success(f);await intactBanner();
    console.log('PASS a new resume alert is not mistaken for a failed attachment');
    stalled=true;
    f=await fresh('late-draft');await choose(f);await state(f,'queued');
    const deletes=canceled,uploads=originals;
    await showDraft();
    await page.evaluate(()=>document.querySelector('#draft').insertAdjacentHTML('beforeend','<div data-e2e="video-preview">Editing a video</div>'));
    await state(f,'blocked',4000);await wait(500);
    assert(await f.locator('#pick').isDisabled());assert(canceled>deletes);
    await clearDraft();stalled=false;f=await frames();await wait(800);
    await untouched();assert.equal(originals,uploads);
    await choose(f);await success(f);
    console.log('PASS mid-job active draft cancels request. No automatic replay.');
    const count=originals;
    for(const ui of ['ambiguous','busy']){
      f=await fresh(ui);await choose(f);await state(f,'blocked',4000);await untouched();
    }
    assert.equal(originals,count);
    f=await fresh('late');await choose(f);await wait(1000);assert.equal(originals,count);
    await page.evaluate(()=>mount());await success(f);
    console.log('PASS waiting for delayed target and preflight blockers before upload');
    for(const ui of ['reject','silent']){
      f=await fresh(ui);await choose(f);await state(f,ui==='reject'?'rejected':'unknown',16000);
      assert.equal((await page.evaluate(()=>seen)).changes,1);
      assert.equal((await page.evaluate(()=>seen)).files[0][1],expected);
      await collapsed(page);
      const badge=page.locator('#sakurafps-status[role=button]');
      const editorTop=()=>page.locator('#native').evaluate(el=>el.parentElement.getBoundingClientRect().top);
      const top=await editorTop();
      assert.equal(await f.locator('main').isVisible(),false);
      await badge.click();
      await f.locator('#save').waitFor({state:'visible'});
      assert.equal(await page.locator('#sakurafps-v3').evaluate(el=>getComputedStyle(el).position),'fixed');
      assert.equal(await f.locator('header:visible, #status:visible').count(),0);
      assert.equal(await editorTop(),top);
      await badge.click();await collapsed(page);
      await badge.click();await f.locator('#reset').waitFor({state:'visible'});
      await f.click('#reset');await choose(f);await state(f,'blocked');
      assert.equal((await page.evaluate(()=>seen)).changes,1);
    }
    console.log('PASS zero-space handoff, opt-in recovery after rejection or uncertainty, spent field');
    stalled=true;
    for(const kind of ['field','account','cancel','route']){
      f=await fresh('guard');await choose(f);await state(f,'queued');const c=canceled;
      if(kind==='field')await page.evaluate(()=>{const el=document.querySelector('#native');el.replaceWith(el.cloneNode())});
      if(kind==='account')await page.evaluate(()=>document.querySelector('[data-e2e]').textContent='B');
      if(kind==='cancel')await f.click('#cancel');
      if(kind==='route'){
        await page.evaluate(()=>history.pushState({},'','/tiktokstudio/content'));
        await page.locator('#sakurafps-v3').waitFor({state:'detached'});
        await page.evaluate(()=>history.pushState({},'','/tiktokstudio/upload?return=true'));
        f=await frames();
      }
      await state(f,['route','cancel'].includes(kind)?'idle':'blocked',5000);
      await wait(600);await untouched();
      assert(canceled>c,'server cancellation: '+kind);
    }
    console.log('PASS account, form identity, cancel and SPA exit/re-entry');
    stalled=false;corrupt=true;
    f=await fresh('invalid');await choose(f);await state(f,'failed');await untouched();corrupt=false;
    console.log('PASS invalid MP4 rejected');
    stalled=true;
    f=await fresh('tabs');await choose(f);await state(f,'queued');
    const another=await browser.newPage();await another.goto(upload+'?ui=other');await another.bringToFront();
    const other=await frames(another);stalled=false;await state(f,'waiting');await wait(1100);
    await untouched();await untouched(another);
    await choose(other);await success(other);await untouched();
    await page.bringToFront();await success(f);await another.close();
    console.log('PASS two tabs, hidden/inactive deferral, original target');
    f=await fresh('restart');stalled=true;await choose(f);await state(f,'queued');
    const cdp=await browser.browser().newBrowserCDPSession();
    const workerId=async()=> (await cdp.send('Target.getTargets')).targetInfos.find(t=>t.type==='service_worker'&&t.url===base+'background.js')?.targetId;
    const contextId=()=>f.evaluate(async()=> (await chrome.runtime.getContexts({contextTypes:['BACKGROUND']}))[0]?.contextId);
    const oldCtx=await contextId();
    await sw.evaluate(()=>{globalThis.testRestart='before'});
    const oldId=await workerId();assert(oldId);
    await cdp.send('Target.closeTarget',{targetId:oldId});
    await wait(450);stalled=false;
    await success(f);
    const newId=await workerId(),newCtx=await contextId();
    sw=browser.serviceWorkers().find(w=>w.url()===base+'background.js');
    assert(newId);
    assert(oldCtx&&newCtx&&newCtx!==oldCtx);
    assert.equal(await sw.evaluate(()=>globalThis.testRestart),undefined);
    console.log('PASS MV3 background restart with a queued job');
    f=await fresh('zone');await f.waitForFunction(()=>document.body.dataset.layout==='zone');stalled=true;await choose(f);await state(f,'queued');
    const c=canceled;
    await sw.evaluate(()=>chrome.storage.local.set({v3enabled:false,always:false}));
    await page.locator('#sakurafps-v3').waitFor({state:'detached'});await wait(600);
    assert.equal((await sw.evaluate(()=>chrome.scripting.getRegisteredContentScripts())).length,0);
    assert(!await zone.evaluate(el=>el.inert));
    assert.equal(await page.locator('#sakurafps-status').count(),0);
    await untouched();assert(canceled>c,'cancel after disabling');
    console.log('PASS disable unregister and cancellation');
  }else{
    f=await fresh('outage');await stop();stop=null;
    await choose(f);await state(f,'failed');await untouched();
    console.log('PASS unavailable API does not fall back to original');
  }
  }
  assert.equal(downloads,0);
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();siteServer.close();await stop?.();
  rmSync(testDir,{recursive:true,force:true,maxRetries:5,retryDelay:250});
}
