// Integration check with Node 24+, ffmpeg and ffprobe. No browser dependencies.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectFile,prepareFile} from '../js/processor.js';
import {parse} from '../js/mp4.js';

const sample=fileURLToPath(new URL('../sample/test-60fps.mp4',import.meta.url));
const read=path=>new Blob([readFileSync(path)],{type:'video/mp4'});
const probe=path=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
  'stream=codec_type,codec_tag_string','-of','json',path])).streams;
const original=await parse(read(sample));
const ready=await prepareFile(original.file,'stream');
assert.equal((await prepareFile(ready.file,'stream')).unchanged,true);
const hashes=path=>execFileSync('ffmpeg',['-v','error','-i',path,'-map','0:v','-map','0:a',
  '-c','copy','-f','streamhash','-'],{encoding:'utf8'}).trim().split(/\r?\n/);
const expected=hashes(sample);
const dir=mkdtempSync(join(tmpdir(),'sakura-tracks-'));
try {
  const legacy=join(dir,'legacy.mp4');
  execFileSync('ffmpeg',['-v','error','-i',sample,'-c','copy','-metadata',
    'comment=Patched by Compressbase',legacy]);
  await assert.rejects(prepareFile(read(legacy),'obx'),/second patch/);
  console.log('PASS legacy comment prevents a second patch');
  const subtitle=join(dir,'test.srt');
  writeFileSync(subtitle,'1\n00:00:00,000 --> 00:00:03,000\nTest\n');
  for(const fast of [false,true]) {
    const path=join(dir,fast?'front.mp4':'end.mp4');
    execFileSync('ffmpeg',['-v','error','-i',sample,'-i',subtitle,'-map','0',
      '-map','1','-map','1','-map','1','-c','copy','-c:s','mov_text',
      '-timecode','00:00:00:00',...(fast?['-movflags','+faststart','-metadata','comment=Previous comment']:[]),path]);
    const streams=probe(path);
    assert.equal(streams.filter(s=>s.codec_type==='subtitle').length,3);
    assert.ok(streams.some(s=>s.codec_tag_string==='tmcd'));
    const input=read(path);
    await assert.rejects(parse(input),/Unexpected extra track/);
    const info=await inspectFile(input);
    assert.equal(info.fast,fast);
    assert.equal(info.duration,original.duration);
    assert.match(info.notice,/Only video and audio/);
    for(const mode of ['stream','obx']) {
      const result=await prepareFile(input,mode);
      assert.equal(result.unchanged,false);
      const output=join(dir,mode+'.mp4');
      writeFileSync(output,new Uint8Array(await result.file.arrayBuffer()));
      assert.deepEqual(probe(output).map(s=>s.codec_type),['video','audio']);
      if(mode==='stream') {
        assert.deepEqual(hashes(output),expected);
        execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-f','null','-']);
      } else {
        assert.equal(hashes(output)[0],expected[0]);
        const metadata=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
          'format_tags=comment','-of','json',output]));
        assert.equal(metadata.format.tags.comment,'SakuraFPS');
        await assert.rejects(prepareFile(result.file,'obx'),/second patch/);
        const streamed=await prepareFile(result.file,'stream');
        assert.equal((await parse(streamed.file)).comment,'SakuraFPS');
      }
      console.log('PASS',mode,fast?'front index':'end index',result.after.frames,'frames');
    }
  }
} finally {
  rmSync(dir,{recursive:true,force:true});
}
