import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isIP} from 'node:net';
import assert from 'node:assert/strict';
import {zip} from './zip.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),source=join(root,'SakuraFPS-EXT-V3');
const tiktok='https://www.tiktok.com';
export const dev='http://127.0.0.1:8787';
export function origin(value,production){
  const u=new URL(value);
  assert.equal(u.origin,value,'Supply a bare origin without path or credentials');
  if(!production)assert(u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port);
  else assert(u.protocol==='https:'&&!u.port&&!isIP(u.hostname)&&/^[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}$/.test(u.hostname)&&
    !/(?:^|\.)(?:localhost|example|invalid|test|local|internal|changeme|placeholder|yourdomain|your-domain)(?:\.|$)/.test(u.hostname)&&!u.hostname.endsWith('.tiktok.com'),'Supply your own provisioned HTTPS API');
  return value;
}
export const hash=b=>createHash('sha256').update(b).digest('hex');
export const engine='worker processor input boxes tables mp4 stream mux verify obx budget compress formats'.split(' ').map(n=>'js/'+n+'.js').concat(['vendor/ffmpeg-core.js','vendor/ffmpeg-core.wasm']);
export function verifyEngine(){
  const files=JSON.parse(readFileSync(join(root,'sw.js'),'utf8').match(/const FILES = (\{[^}]*\});/)[1]);
  for(const name of engine)assert.equal(hash(readFileSync(join(root,name))),files[name],'Website engine drift '+name);
}
export function build({dest=source,api=dev,site=tiktok,test=false,production=false}={}){
  verifyEngine();
  origin(api,production);
  if(test){assert(!production&&dest!==source);origin(site,false)}
  else {assert.equal(site,tiktok);if(!production)assert.equal(api,dev)}
  const names=[];
  const panelFiles='popup.html panel.html popup.js panel.js assistant.js caption.js credit-ui.js api.js background.js ui.css README-KM.md fonts/kantumruy-pro-khmer.woff2 fonts/OFL.txt'.split(' ');
  function put(name,bytes){
    const path=join(dest,name);mkdirSync(dirname(path),{recursive:true});
    if(!Buffer.isBuffer(bytes)) bytes=Buffer.from(bytes);
    if(dest!==source||!panelFiles.includes(name))writeFileSync(path,bytes);
    names.push(name);
  }
  for(const n of panelFiles)put(n,readFileSync(join(source,n)));
  for(const n of ['js/boxes.js','js/tables.js','js/mp4.js','LICENSES.md'])put(n,readFileSync(join(root,n)));
  for(const n of ['16.png','32.png','48.png','128.png','SakuraFPS.svg'])put('icons/'+n,readFileSync(join(root,'SakuraFPS-EXT-V2/icons',n)));
  put('config.js','export const api='+JSON.stringify(api)+',site='+JSON.stringify(site)+';\n');
  const host=new URL(site).protocol+'//'+new URL(site).hostname+'/*';
  const manifest={
    manifest_version:3,name:'SakuraFPS',version:'3.1.3',minimum_chrome_version:'120',
    description:'Process one video with your paired SakuraFPS service. Review it and post yourself.',
    permissions:['storage','activeTab','scripting'],
    host_permissions:[new URL(api).protocol+'//'+new URL(api).hostname+'/*'],
    ...(test?{}:{optional_host_permissions:[host]}),
    icons:Object.fromEntries([16,32,48,128].map(n=>[n,'icons/'+n+'.png'])),
    action:{default_popup:'popup.html'},background:{service_worker:'background.js',type:'module'},
    content_security_policy:{extension_pages:"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' https://fonts.gstatic.com/s/kantumruypro/; img-src 'self'; object-src 'none'; connect-src 'self' "+api},
    web_accessible_resources:[{resources:['panel.html'],matches:[host]}]
  };
  put('manifest.json',JSON.stringify(manifest,null,2)+'\n');
  if(!test){
    const bytes=zip(dest+'/',names.sort());
    const path=join(dirname(dest),'SakuraFPS-EXT-V3.zip');
    writeFileSync(path,bytes);console.log(path,names.length,bytes.length,hash(bytes));
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--production'))build({production:true,api:origin(process.env.API_ORIGIN,true),dest:join(import.meta.dirname,'release/SakuraFPS-EXT-V3')});
  else build();
}
