// ---- Modes: Auto, Manual and Edit ----
// Auto is the diagnosis box; Manual, all the timing (offset, sync points, jumps, subtitles moved separately and FPS); Edit, only the content: text, new and deleted subtitles.
// Without a video there is no Auto: you work in Manual, with no warning that it's missing.
let tab='sync',editing=false,ed0=0,edSnap=null,edKeys=null,wm='auto',edPrev='auto',wmForced=false,swAng=0,swT=0;
const cueKey=c=>c.s+'|'+c.e+'|'+c.text;
const WMS=['auto','man','edit'],canAuto=()=>!!vfile&&!vfile.err;
function showTab(){
  const name=editing?'edit':wm;
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('show',name==='edit'?t.id==='t-edit':name==='man'?t.id==='t-sync'||t.id==='t-fps':t.id==='t-sync'));
  $('work').classList.toggle('man',name==='man');
}
function swPlace(){const sw=$('sw'),b=sw.querySelector(`[data-wm="${wm}"]`),ind=$('swInd');if(!b)return;const x=b.offsetLeft,w=b.offsetWidth;
  ind.style.setProperty('--x',x+'px');ind.style.setProperty('--w',w+'px');sw.style.setProperty('--lx',(x+w/2)+'px');sw.style.setProperty('--lx2',(x+w/2)+'px')}
function swRender(dir){
  const sw=$('sw');sw.dataset.m=wm;
  sw.querySelectorAll('.sw-o').forEach(o=>{const on=o.dataset.wm===wm;o.setAttribute('aria-checked',on);o.tabIndex=on?0:-1;if(o.dataset.wm==='auto'){const no=!canAuto();o.toggleAttribute('aria-disabled',no);if(no)o.setAttribute('aria-disabled','true');o.title=msg(no?'autoNeedsVideo':'autoTitle')}});
  if(dir&&!dgRM()){swAng+=360*dir;$('swInd').style.setProperty('--ang',swAng+'deg');sw.classList.add('mv');clearTimeout(swT);swT=setTimeout(()=>sw.classList.remove('mv'),620)}
  swPlace();
}
new ResizeObserver(()=>{const ind=$('swInd'),t=ind.style.transition;ind.style.transition='none';swPlace();void ind.offsetWidth;ind.style.transition=t}).observe($('sw'));
// The only way to change mode.
function setWm(m,{forced=false}={}){
  if(m==='auto'&&!canAuto())m='man';
  const from=editing?'edit':wm,dir=Math.sign(WMS.indexOf(m)-WMS.indexOf(from));
  if(m===from){showTab();swRender();return}
  wmForced=forced;
  if(from==='man'&&pv){pv=null;sf=null;say(msg('trialDropped'))}
  // Leaving Auto during the analysis cancels it.
  if(dgTok&&m!=='auto'){dgTok=0;$('dgGo').disabled=false;dgClear();clipStop();dvSet('tool');dvKey='';dgLive(msg('analysisCancelled'))}
  if(m==='edit'){edPrev=from;wm='edit';setEdit(true)}
  else{
    if(editing)setEdit(false);wm=m;
    if(m==='man'){if(dgTok){dgTok=0;$('dgGo').disabled=false}if(dv!=='tool'){dgClear();clipStop();dgKeep=['res','nc','ok'].includes(dv)&&dgLast?{dv,R:dv==='ok'?dgOkR:dgLast,moved:dgOkMoved,tf,doc,wav,vf:vfile}:null;dvSet('tool');dvKey=''}}
    else if(dv==='tool'){dv='';dvKey=''}
  }
  // Back in Auto, the diagnosis result is still there if nothing has changed since; if any timing was touched, "Analyze" is back.
  const k=m==='auto'&&dgKeep&&!dv&&!dgTok&&JSON.stringify(dgKeep.tf)===JSON.stringify(tf)&&dgKeep.doc===doc&&dgKeep.wav===wav&&dgKeep.vf===vfile&&dgKeep.R?dgKeep:null;
  if(m==='auto'||(m==='edit'&&dgKeep&&JSON.stringify(dgKeep.tf)!==JSON.stringify(tf)))dgKeep=null;
  // Undo returns a copy of the same times: the fix is still the one on screen.
  if(k){dv=k.dv;if(dgApplied&&JSON.stringify(dgApplied)===JSON.stringify(tf))dgApplied=tf}
  showTab();swRender(dir);render();
  if(k)dgAgain(k.dv,k.R,k.moved)
  dgUI();
}
function toMan(){if(wm==='auto'&&!editing)setWm('man')}
// Edit mode: a distinct state, with its own color, where timing isn't touched and the N and Delete keys add and delete. Outside it, text can't be changed or deleted by accident.
function setEdit(on){
  if(on===editing)return;editing=on;
  if(on&&pv){pv=null;sf=null}
  // Edit has no "Original": it always starts in "Synced".
  if(on&&abOrig)abSet(false);
  const had=edCountTxt();ed0=hist.length;edSnap=on?keep():null;edKeys=on?new Set(doc.cues.map(cueKey)):null;
  if(on){gCh=false;gRepOpen=false;gBefore=null}else $('frQ').value='';
  // Until the new panel is drawn the page is shorter for a moment: scrolled down, it would jump up. It keeps its height meanwhile.
  const root=document.documentElement,held=scrollY>0;if(held)root.style.minHeight=root.scrollHeight+'px';
  $('work').classList.toggle('editing',on);$('dfiles').inert=on;tlw.classList.toggle('edit',on);
  $('edHead').hidden=!on;
  showTab();render();if(held)root.style.minHeight='';
  // If focus was left on a button outside the panel (the movie one, when coming back from it), it moves to the list, so Enter and F2 go to the text.
  if(on){const a=document.activeElement;if(!a||a===document.body||(a.closest('button')&&!a.closest('.panel')))G.focus({preventScroll:true})}
  if(!on)say(had?msg('editFinished'):'');
}
// extra: text being typed already counts as a change, even before leaving the field.
const edCountTxt=(extra=0)=>{const n=Math.max(0,hist.length-ed0)+extra;return n?msg('changes',n):''};
$('edDone').addEventListener('click',()=>setWm(edPrev));
$('edDrop').addEventListener('click',()=>{
  const k=edSnap;if(!k)return;pushHist(keep());
  tf=k.tf;doc.cues=k.cues.map(c=>({...c}));sel=doc.cues[k.sel]||null;
  setWm(edPrev);say(msg('changesDropped',undoKey()));
});
$('sw').querySelectorAll('.sw-o').forEach(o=>o.addEventListener('click',()=>{if(o.dataset.wm==='auto'&&!canAuto()){autoWhy();return}say('');setWm(o.dataset.wm)}));
// Without a video, tapping Auto says what is missing and highlights the video slot; Manual stays on.
function autoWhy(){say(msg('autoNeedsVideo'));const c=$('chv');if(c){c.classList.remove('pulse');void c.offsetWidth;c.classList.add('pulse')}}
$('sw').addEventListener('keydown',e=>{
  const ks={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};if(!(e.key in ks)||$('sw')._ptr)return;e.preventDefault();e.stopPropagation();
  const live=WMS.filter(m=>m!=='auto'||canAuto());let j=live.indexOf(editing?'edit':wm)+ks[e.key];j=(j+live.length)%live.length;setWm(live[j]);$('sw').querySelector(`[data-wm="${live[j]}"]`).focus();
});
function setTab(name){tab=name;showTab()}
const tabNow=()=>editing?'edit':wm;

