import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build,hash} from '../build.mjs';
const scratch=mkdtempSync(join(tmpdir(),'sakura-package-'));
try{
  const dest=join(scratch,'ext'),api='https://api.qa.sakurafps.com';
  build({dest,production:true,api});
  const manifest=JSON.parse(readFileSync(join(dest,'manifest.json')));
  assert.deepEqual(manifest.host_permissions,[api+'/*']);
  assert.deepEqual(manifest.optional_host_permissions,['https://www.tiktok.com/*']);
  assert.deepEqual(manifest.web_accessible_resources,[{resources:['panel.html'],matches:['https://www.tiktok.com/*']}]);
  assert(manifest.content_security_policy.extension_pages.includes(api));
  assert(manifest.content_security_policy.extension_pages.includes("font-src 'self' https://fonts.gstatic.com/s/kantumruypro/;"));
  assert.equal(readFileSync(join(dest,'fonts/kantumruy-pro-khmer.woff2')).subarray(0,4).toString(),'wOF2');
  assert.match(readFileSync(join(dest,'fonts/OFL.txt'),'utf8'),/Kantumruy Pro Project Authors/);
  const list=readdirSync(dest,{recursive:true,withFileTypes:true}).filter(f=>f.isFile());
  for(const f of list){
    const path=join(f.parentPath,f.name);
    if(path.endsWith('.js')){
      execFileSync(process.execPath,['--check',path]);
      assert.doesNotMatch(readFileSync(path,'utf8'),/localhost|127\.0\.0\.1|<all_urls>|chrome\.cookies|webRequest|eval\(/);
    }
  }
  const zip=join(scratch,'SakuraFPS-EXT-V3.zip'),first=hash(readFileSync(zip));
  build({dest,production:true,api});
  assert.equal(hash(readFileSync(zip)),first);
  console.log('PASS offline production packaging (synthetic configuration only), syntax, scoped origin, deterministic archive');
}finally{rmSync(scratch,{recursive:true,force:true})}
