import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {hash} from '../build.mjs';
const root=new URL('../../',import.meta.url), requests=[],violations=[];
const sample=fileURLToPath(new URL('sample/test-60fps.mp4',root));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=createServer((req,res)=>{
  requests.push(req.method);
  if(req.method!=='GET'||req.headers['content-length']||req.url.includes('/api/'))violations.push(req.method);
  const path=req.url==='/'?'index.html':req.url.slice(1);
  if(!/^[\w./-]+$/.test(path)||path.includes('..')||!types[extname(path)])return res.writeHead(404).end();
  try{const bytes=readFileSync(new URL(path,root));res.writeHead(200,{'Content-Type':types[extname(path)]});res.end(bytes)}
  catch{res.writeHead(404).end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chromium',args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
try{
  const ctx=await browser.newContext();
  // The website already links this static stylesheet on both page loads.
  // Fulfil it locally. No other external URL, method or request body is allowed.
  const fonts='https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&family=Baloo+2:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&family=Kantumruy+Pro:wght@300;400;500;600&display=swap';
  await ctx.route(url=>url.href===fonts,route=>route.fulfill({contentType:'text/css',body:'/* offline fixture */'}));
  ctx.on('request',r=>{
    if(!r.url().startsWith('http'))return;
    const stylesheet=r.url()===fonts&&r.resourceType()==='stylesheet';
    if((!stylesheet&&!r.url().startsWith(origin+'/'))||r.method()!=='GET'||r.postDataBuffer()!==null||r.url().includes('test-60fps'))
      violations.push('unexpected request');
  });
  const page=await ctx.newPage();page.setDefaultTimeout(18000);
  await page.goto(origin);
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active);
  for(const mode of ['obx','optimize']){
    if(mode==='optimize'){await ctx.setOffline(true);await page.reload()}
    await page.locator('input[type=file]').first().setInputFiles(sample);
    await page.waitForFunction(()=>!document.querySelector('#prepare').disabled);
    await page.locator('#'+mode).evaluate(el=>el.click());
    await page.click('#prepare');
    await page.locator('#save[href^="blob:"]').waitFor();
    const download=page.waitForEvent('download');
    await page.click('#save');
    const file=await download;
    assert.equal(file.suggestedFilename(),mode==='obx'?'test-60fps_SakuraFPS.mp4':'test-60fps_SakuraFPS_Optimize.mp4');
    assert.equal(hash(readFileSync(await file.path())),'fefe14abf018b3fa9403828cebcfee62e522892f80d86b15b9a5f03924bd92c4');
    assert(await page.evaluate(()=>['original','output'].every(id=>document.getElementById(id).src.startsWith('blob:'))));
    console.log('PASS website',mode,mode==='optimize'?'offline':'online','local previews and download bytes');
  }
  assert.deepEqual(violations,[]);console.log('PASS website static requests only',requests.length);
}finally{await browser.close();server.close()}
