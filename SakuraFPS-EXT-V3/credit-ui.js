import './caption.js';
const $=id=>document.getElementById(id);
const notes={
  uploading:['រង់ចាំ TikTok បង្ហោះចប់','Waiting for TikTok to finish uploading'],
  settling:['រង់ចាំចំណងជើងវីដេអូ','Waiting for the title to settle'],
  visible:['ឃើញ Credit ហើយ។ ចុចក្រៅ Description ដើម្បីផ្ទៀងផ្ទាត់។','Credit visible. Click outside Description to verify.'],
  ambiguous:['មានប្រអប់ Description ច្រើន។ សូមចម្លង Credit។','Editor ambiguous. Copy Credit manually.'],
  reverted:['Credit មិនបានរក្សាទុក។ ពិនិត្យហើយសាកម្តងទៀត ឬចម្លង។','Credit did not persist. Check the editor, then apply or copy.'],
  uncertain:['ពិនិត្យ MP4 នេះមុនបន្ថែម Credit ដោយដៃ។','Check this upload before applying credit manually.'],
  fresh:['Caption បានផ្លាស់ប្ដូរ។ សូមពិនិត្យឡើងវិញ។','Caption changed. Review the updated preview.'],
  editing:['សូមបញ្ចប់ការវាយ រួចចុចក្រៅ Caption។','Finish typing, then click outside the caption.'],
  missing:['រក Caption តែមួយមិនឃើញ។ សូមចម្លងដោយដៃ។','No unique description editor. Copy credit manually.'],
  unsupported:['កម្មវិធីកែអត្ថបទនេះមិនគាំទ្រ។ សូមចម្លងដោយដៃ។','Unsupported editor. Copy credit manually.'],
  overflow:['អត្ថបទវែងលើសកំណត់។ សូមកែ Caption ជាមុន។','Credit exceeds the limit. Edit your caption first.'],
  exists:['មាន Credit រួចហើយ។','Credit already present.'],
  applying:['កំពុងបន្ថែម Credit','Adding credit'],
  manual:['សូមជ្រើស @sakura.fps ក្នុង TikTok','Select @sakura.fps in TikTok'],
  done:['បានបន្ថែម Hashtag។ អ្នកអាចបន្តកែ Caption។','Hashtag added. You can keep editing.'],
  tagged:['បានផ្ទៀងផ្ទាត់ Tag @sakura.fps។','Verified the @sakura.fps tag.'],
  edited:['អ្នកបានកែ Caption។ នឹងមិនបន្ថែមម្ដងទៀតទេ។','Caption edited. Credit will not be reapplied.'],
  undone:['បានដក Credit ចេញ។','Credit removed.'],
  unsafe:['សូមដក Credit ចេញដោយដៃ ដើម្បីរក្សាកំណែរបស់អ្នក។','Remove credit manually to keep your edits intact.'],
  check:['សូមពិនិត្យ Caption ក្នុង TikTok មុនកែដោយដៃ។','Check the caption in TikTok before editing manually.']
};

export function createCredit(send){
  let lang=0,pref={},job,view,copy='';
  const panel=$('credit'),once=$('skipOnce'),on=$('creditOn'),mention=$('creditMention');
  function paint(){
    const review=job?.review&&['accepted','unknown'].includes(job.state);
    panel.hidden=!!job&&!review;
    if(panel.hidden)return;
    const enabled=pref.captionCredit===true;
    on.checked=enabled;
    mention.checked=pref.captionMention===true;
    $('creditFlag').textContent=(enabled?['បើក','On']:['បិទ','Off'])[lang];
    $('creditPrefs').hidden=!!review;
    $('creditOnce').hidden=!!review||!enabled;
    if(!enabled)once.checked=false;
    const preset=globalThis.sakuraCaption.compose('',mention.checked).preview;
    copy=view?.copy??preset;
    $('creditPreview').textContent=view?.preview??preset;
    $('creditNote').textContent=view?chrome.runtime.getManifest().version+' · '+(notes[view.status]||notes.check)[lang]:'';
    if(view?.status==='manual'&&view.verified)$('creditNote').textContent+=[' · មាន #SakuraFPS',' · Hashtag present'][lang];
    if(view?.manualUndo)$('creditNote').textContent+=[' បើចង់ដក Credit សូមកែផ្ទាល់ក្នុង Description។',' To remove credit, edit the Description directly.'][lang];
    $('creditApply').hidden=!view?.apply;
    $('creditApply').textContent=['បន្ថែម Credit','Apply Credit'][lang];
    $('creditUndo').hidden=!view?.undo;
    $('creditSkip').hidden=!review||!!job?.applied;
    $('creditCopy').hidden=!copy||['applying','editing','settling','uploading'].includes(view?.status);
    $('creditCopied').textContent='';
  }
  function stop(){
    if(job?.review){
      job.review=false;
      send('credit',{action:'stop'});
    }
    panel.open=false;view=null;copy='';
    $('creditPreview').textContent='';
    document.body.removeAttribute('data-options');
    paint();
  }
  for(const [box,key] of [[on,'captionCredit'],[mention,'captionMention']]){
    box.onchange=async e=>{
      if(!e.isTrusted)return;
      const checked=box.checked;
      if(job?.review)stop();
      await chrome.storage.local.set({[key]:checked});
    };
  }
  $('creditSkip').onclick=e=>{if(e.isTrusted)stop()};
  for(const action of ['apply','undo']){
    const button=$(action==='apply'?'creditApply':'creditUndo');
    button.onclick=e=>{
      if(e.isTrusted&&job?.review&&!button.hidden&&document.body.hasAttribute('data-options')){
        send('credit',{action,preview:view?.preview});
      }
    };
  }
  $('creditCopy').onclick=async e=>{
    if(!e.isTrusted||!copy)return;
    const value=copy;
    try{
      await navigator.clipboard.writeText(value);
      $('creditCopied').textContent=['បានចម្លង','Copied'][lang];
    }catch{
      // Embedded frames may lack clipboard access. Select only the suffix.
      const text=$('creditCopied');
      text.textContent=value;text.style.whiteSpace='pre-wrap';
      const range=document.createRange();range.selectNodeContents(text);
      const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
      $('creditNote').textContent=['ចុច Ctrl+C ដើម្បីចម្លង','Press Ctrl+C to copy'][lang];
    }
  };
  return {
    render(j,language,preferences){
      if(job!==j){view=null;copy='';panel.open=false;$('creditPreview').textContent=''}
      job=j;lang=language;pref=preferences;
      if(j?.review&&pref.captionCredit!==true)return stop();
      paint();
    },
    selected(j){
      j.review=pref.captionCredit===true&&!once.checked;
      once.checked=false;
    },
    reply(m){
      if(!job?.review)return;
      if(m.type==='creditEnd'){job.review=false;stop()}
      if(m.type==='creditView'){
        view=m.view;
        if(view.status==='applying')job.applied=true;
        paint();
      }
      if(m.type==='options'){
        document.body.toggleAttribute('data-options',m.open===true);
        panel.open=m.open===true;
      }
    }
  };
}
