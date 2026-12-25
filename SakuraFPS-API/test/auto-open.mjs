import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {build} from '../build.mjs';

const scratch=mkdtempSync(join(tmpdir(),'sakura-auto-'));
const ext=join(scratch,'extension'),profile=join(scratch,'profile');
const html=readFileSync(new URL('uploader.html',import.meta.url));
let requests=0,ctx;
const server=createServer((req,res)=>{
  if(req.method!=='GET'||req.url.startsWith('/api/'))requests++;
  res.writeHead(200,{'Content-Type':'text/html'});res.end(html);
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const site='http://127.0.0.1:'+server.address().port;
const upload=site+'/tiktokstudio/upload';
async function launch(){
  ctx=await chromium.launchPersistentContext(profile,{
    headless:true,channel:process.env.SAKURA_TEST_CHANNEL||'chromium',
    args:['--disable-extensions-except='+ext,'--load-extension='+ext,
      '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  ctx.setDefaultTimeout(12000);
  return ctx.serviceWorkers()[0]||ctx.waitForEvent('serviceworker');
}
// DNS is blocked in this profile to exercise the bundled Google font.
async function checkKhmerFont(frame){
  const result=await frame.evaluate(async()=>{
    const ctx=document.createElement('canvas').getContext('2d');
    const samples=new Set();
    for(const weight of [300,400,500,600]){
      ctx.font=weight+' 32px "Kantumruy Pro"';
      const faces=await document.fonts.load(ctx.font,'ជ្រើសវីដេអូ');
      if(!faces.length||faces[0].status!=='loaded')throw Error('Khmer font unavailable');
      ctx.clearRect(0,0,300,150);
      ctx.fillText('ជ្រើសវីដេអូ',5,65);
      samples.add(ctx.canvas.toDataURL());
    }
    return {weights:samples.size,latin:(await document.fonts.load(ctx.font,'Upload')).length,
      family:getComputedStyle(document.body).fontFamily};
  });
  assert.equal(result.weights,4);
  assert.equal(result.latin,0);
  assert.match(result.family,/^"?Kantumruy Pro/);
}
async function one(page){
  await page.locator('#sakurafps-status').waitFor({state:'attached'});
  await wait(500);
  assert.equal(await page.locator('#sakurafps-v3').count(),1);
  assert.equal(await page.locator('#sakurafps-status').count(),1);
  const frames=page.frames().filter(f=>f.url().endsWith('/panel.html'));
  assert.equal(frames.length,1);
  assert(await frames[0].locator('#pick').isDisabled(),'opening must not grant consent');
  assert.equal(await page.evaluate(()=>seen.changes),0);
}
async function none(page){
  await wait(950);
  assert.equal(await page.locator('#sakurafps-v3').count(),0);
}
try{
  build({dest:ext,site,api:site,test:true});
  let sw=await launch();
  const page=ctx.pages()[0];
  await page.goto(upload);await none(page);
  // The loopback fixture already has site access through its API origin.
  // Simulate a missing persistent grant while retaining current-page access.
  await sw.evaluate(async()=>{
    globalThis.realContains=chrome.permissions.contains;
    chrome.permissions.contains=async()=>false;
    await chrome.storage.local.set({v3enabled:true,always:false});
  });
  await none(page);
  const panel=await ctx.newPage();
  await page.bringToFront();
  await panel.goto(sw.url().replace('background.js','popup.html'));
  await panel.waitForSelector('[data-automatic=no]');
  await one(page);
  assert(await panel.locator('#current').isHidden());
  assert.equal((await sw.evaluate(()=>chrome.scripting.getRegisteredContentScripts())).length,0);
  await page.reload();await one(page);
  await panel.reload();await one(page);
  const toggle=panel.getByRole('switch');
  async function checkSwitch(on,label){
    await panel.waitForFunction(value=>document.querySelector('#enable').getAttribute('aria-checked')===String(value),on);
    assert.equal(await toggle.locator('#switch-title').textContent(),label);
    await panel.bringToFront();
    await panel.waitForFunction(value=>{
      const knob=document.querySelector('#enable .switch-track');
      return new DOMMatrixReadOnly(getComputedStyle(knob,'::before').transform).m41===(value?16:0)&&!knob.getAnimations({subtree:true}).length;
    },on);
    const visual=await toggle.locator('.switch-track').evaluate(el=>({
      color:getComputedStyle(el).backgroundColor,
      offset:new DOMMatrixReadOnly(getComputedStyle(el,'::before').transform).m41
    }));
    assert.equal(visual.offset,on?16:0);
    assert.equal(visual.color,on?'rgb(34, 197, 94)':'rgb(98, 97, 107)');
    assert(await toggle.evaluate(el=>el.scrollWidth<=el.clientWidth));
    if(process.env.SAKURA_SWITCH_PREVIEW)await toggle.screenshot({path:join(process.env.SAKURA_SWITCH_PREVIEW,'sakura-switch-'+(on?'on':'off')+'-'+(label==='Upload Assistant'?'en':'km')+'.png')});
  }
  await checkSwitch(true,'ជំនួយការបង្ហោះ');
  await toggle.click();
  await page.locator('#sakurafps-v3').waitFor({state:'detached'});
  await panel.waitForSelector('[data-enabled=no]');
  await checkSwitch(false,'ជំនួយការបង្ហោះ');
  await panel.click('#lang');
  await checkSwitch(false,'Upload Assistant');
  await panel.evaluate(()=>{
    globalThis.realRequest=chrome.permissions.request;
    chrome.permissions.request=async()=>false;
  });
  await panel.click('#enable');
  await panel.locator('#current').waitFor({state:'visible'});
  await none(page);
  assert.equal(await sw.evaluate(async()=>(await chrome.storage.local.get('always')).always),false);
  await page.bringToFront();
  await panel.click('#current');
  await one(page);
  await sw.evaluate(()=>{chrome.permissions.contains=globalThis.realContains});
  await panel.evaluate(()=>{chrome.permissions.request=globalThis.realRequest});
  await checkSwitch(true,'Upload Assistant');
  await toggle.press('Space');await none(page);
  await checkSwitch(false,'Upload Assistant');
  await toggle.click();await panel.waitForSelector('[data-automatic=yes]');
  await checkSwitch(true,'Upload Assistant');
  await panel.click('#lang');
  await checkSwitch(true,'ជំនួយការបង្ហោះ');
  await one(page);
  assert.equal((await sw.evaluate(()=>chrome.scripting.getRegisteredContentScripts())).length,1);
  await panel.click('#enable');await page.locator('#sakurafps-v3').waitFor({state:'detached'});
  await panel.close();await none(page);
  console.log('PASS simulated temporary access, popup auto-activation, reload, refusal, explicit fallback and upgrade');
  // Reproduce the saved state left by "current tab only" in v3.1.0.
  // Test build grants only the loopback host, never live site access.
  await sw.evaluate(()=>chrome.storage.local.set({v3enabled:true,always:false}));
  await one(page);
  assert.equal(await sw.evaluate(async()=>(await chrome.storage.local.get('always')).always),true);
  await page.reload();await one(page);
  const second=await ctx.newPage();
  await second.goto(upload+'/?source=fixture');await one(second);
  await second.goto(site+'/other');await none(second);
  await second.evaluate(()=>history.pushState({},'','/tiktokstudio/upload?from=outside'));
  await one(second);
  await second.evaluate(()=>history.pushState({},'','/tiktokstudio/upload-other'));
  await none(second);
  await second.evaluate(()=>history.pushState({},'','/tiktokstudio/upload'));
  await one(second);
  console.log('PASS enabled migration, existing tab, refresh, new tab, external SPA entry and exact-route exit');
  await ctx.close();
  sw=await launch();
  const reopened=ctx.pages()[0];
  await reopened.goto(upload);await one(reopened);
  const popup=await ctx.newPage();
  await popup.goto(sw.url().replace('background.js','popup.html'));
  await popup.waitForSelector('[data-automatic=yes]');
  assert(await popup.locator('#current').isHidden());
  await one(reopened);
  const uploadFrame=reopened.frames().find(f=>f.url().endsWith('/panel.html'));
  await checkKhmerFont(uploadFrame);await checkKhmerFont(popup);
  await reopened.waitForFunction(()=>[...document.fonts].some(face=>face.family.includes('SakuraFPS Kantumruy Pro')&&face.status==='loaded'));
  console.log('PASS offline Khmer weights 300/400/500/600 in both UIs, Latin fallback, isolated badge font');
  await popup.click('#enable');
  await reopened.locator('#sakurafps-v3').waitFor({state:'detached'});
  assert(!await reopened.evaluate(()=>[...document.fonts].some(face=>face.family.includes('SakuraFPS Kantumruy Pro'))));
  await reopened.reload();await none(reopened);
  assert.equal((await sw.evaluate(()=>chrome.scripting.getRegisteredContentScripts())).length,0);
  assert.equal(requests,0);
  console.log('PASS persistent profile restart, single panel, disable, no API calls or media');
}finally{
  await ctx?.close();server.close();
  rmSync(scratch,{recursive:true,force:true,maxRetries:5,retryDelay:250});
}
