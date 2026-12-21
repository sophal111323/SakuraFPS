// Optional maintenance utility. Node built-ins only. Never loaded by the site.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const hash=body=>createHash('sha256').update(body).digest('hex');
const files=['index.html','app.webmanifest','vendor/ffmpeg-core.js','vendor/ffmpeg-core.wasm'];
for(const dir of ['css','icons','js']) {
  for(const name of readdirSync(new URL(dir+'/',root)).sort()) files.push(dir+'/'+name);
}
const entries=Object.fromEntries(files.map(name=>[name,hash(readFileSync(new URL(name,root)))]));
const sw=new URL('sw.js',root);
const raw=readFileSync(sw,'utf8').replace(/^const VERSION = .*;$/m,"const VERSION = 'VERSION';")
  .replace(/^const LOGO = .*;$/m,()=> 'const LOGO = '+JSON.stringify(readFileSync(new URL('icons/sakura.svg',root),'utf8'))+';')
  .replace(/^const SHELL = .*;$/m,()=> 'const SHELL = '+JSON.stringify(readFileSync(new URL('index.html',root),'utf8'))+';')
  .replace(/const FILES = \{[^}]*\};/, 'const FILES = '+JSON.stringify(entries,null,2)+';');
const version=hash(raw).slice(0,16);
writeFileSync(sw,raw.replace("'VERSION'","'"+version+"'"));
console.log(version,files.length,'offline assets');
