// Optional independent local recheck of a previously saved copy. Node 24+.
// No files are changed. This developer command is never loaded by the browser.
import {openAsBlob} from 'node:fs';
import {describe} from '../js/mp4.js';
import {openInput} from '../js/input.js';
import {verify} from '../js/verify.js';
const [mode,source,output]=process.argv.slice(2);
if(!['obx','stream'].includes(mode)||!source||!output) {
  console.error('Usage: node tools/check-copy.mjs stream|obx input.mp4 output.mp4');
  process.exitCode=2;
} else {
  const read=path=>openAsBlob(path,{type:'video/mp4'});
  const m=await openInput(await read(source));
  const result=await verify(m,await read(output),mode);
  console.log('Copy verified',describe(result));
}
