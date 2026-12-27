// ---- The diagnosis box ----
// The whole panel is a single unit: it guides loading the video and the subtitles, analyzes, suggests and celebrates.
// States (the panel's data-dg): load (something missing), work (analyzing), res (suggesting), ok (in sync), nc (inconclusive), warn (right movie?), tool (manual controls).
let dv='',dvKey='',isSample=false,vfile=null,subErr=null,dgForced=false,dgDismiss=null;
const NB=12,BH=[14,26,18,34,22,40,30,20,36,16,28,12],bx=i=>28+i*13,TWD=[6.1,4.7,8.3,5.4,7.6,4.9,9.2,5.8,6.9,4.4,8.8,5.1],TWL=[1.3,3.9,.4,6.2,2.7,5.1,7.8,.9,4.6,2.1,6.6,3.3];
const dgRM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const dgLive=t=>{if(!dgStill)$('dglive').textContent=t};
const dgS1=v=>Math.abs(v)<.05?dec('0.0')+' s':(v>0?'+':'−')+dec(Math.abs(v).toFixed(1))+' s';
const hms=t=>{t=Math.round(t);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),x=t%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const fname=n=>{n=String(n);const d=n.lastIndexOf('.'),cut=d>0&&n.length-d<=5;return`<span class="st">${esc(cut?n.slice(0,d):n)}</span>${cut?`<span class="ex">${esc(n.slice(d))}</span>`:''}`};
const fmid=(n,m=11)=>{n=String(n);if(n.length<=m)return n;const d=n.lastIndexOf('.'),ext=d>0&&n.length-d<=5?n.slice(d):'';return n.slice(0,m-ext.length-1)+'…'+ext};
const mixc=(a,b,t)=>a.map((v,k)=>Math.round(v+(b[k]-v)*t));
const barCol=i=>{const t=i/(NB-1),c=t<.5?mixc([69,196,184],[79,168,232],t*2):mixc([79,168,232],[139,127,242],(t-.5)*2);return`rgb(${c})`};
const dxOf=e=>Math.max(-44,Math.min(44,e*16));
let dgTm=[];const dgLater=(f,ms)=>{const t=setTimeout(f,ms);dgTm.push(t)};const dgClear=()=>{dgTm.forEach(clearTimeout);dgTm=[]};
function emb(){
  $('ez').innerHTML=`<svg class="emb" id="emb" viewBox="0 0 200 110" role="img" data-i18n-label="emblem" aria-label="${msg('emblem')}">
  <line class="rl" x1="18" y1="74" x2="182" y2="74"/>
  <g class="bg" id="bgp">${BH.map((h,i)=>`<rect class="b e" style="--i:${i};--d:${TWD[i]}s;--dl:-${TWL[i]}s" data-i="${i}" x="${bx(i)-3}" y="${38-h/2}" width="6" height="${h}" rx="3"/>`).join('')}</g>
  <g id="wgh"></g><line class="gcut" id="gcut" x1="0" x2="0" y1="8" y2="68"/><g id="wcuts"></g>
  <g id="wbg"></g>
  <rect class="gh wait" id="gh" x="56" y="87" width="88" height="12" rx="6"/>
  <g class="cxw"><path class="cx" d="M100 68v12M94 74h12"/></g>
  <g class="pg" id="pg"><rect class="pill" x="56" y="87" width="88" height="12" rx="6"/><path class="cx" d="M100 68v12M94 74h12"/></g>
  <circle class="pulse" cx="100" cy="74" r="40"/></svg>`;
}
const EM=()=>$('emb');
function embAs(s){const e=EM();e.classList.remove('e-idle','e-work','e-res','e-ok','e-nc','e-merge','e-tool');e.classList.add('e-'+s);if(s!=='idle')$('gh').classList.remove('wait')}
function pill(dx,op){$('pg').style.transform=`translateX(${dx}px)`;if(op!=null)$('pg').style.opacity=op}
const bars=f=>EM().querySelectorAll('.b').forEach(b=>f(b,+b.dataset.i));
// Zones of the box: short exit and staggered entrance.
// The big figure always fits on one line: if it doesn't, its size goes down (to 28 px at least).
// Same for height: if the list of problems doesn't fit in its fixed-height zone, it is compacted in two steps before letting a scrollbar appear.
function fitProbs(){const z=$('fz');if(!z)return;const P=z.querySelector('.probs');if(!P)return;P.classList.remove('t1','t2');for(const c of['t1','t2']){if(z.scrollHeight<=z.clientHeight+1)break;P.classList.add(c)}}
function fitFig(){fitProbs();$('fz').querySelectorAll('.fig.t').forEach(f=>{f.style.fontSize='';f.style.whiteSpace='nowrap';const w=f.parentElement.clientWidth,n=f.scrollWidth;if(n>w&&w>0)f.style.fontSize=Math.max(28,Math.floor(parseFloat(getComputedStyle(f).fontSize)*w/n))+'px'})}
addEventListener('resize',()=>fitFig());
function zones(fz,az,now,after){
  const put=()=>{dgTipOff(true);$('fz').innerHTML=fz;$('az').innerHTML=az;$('fz').classList.remove('out');$('az').classList.remove('out');fitFig();tipConcepts();if(after)after()};
  if(now||dgRM()){put();return}
  $('fz').classList.add('out');$('az').classList.add('out');dgLater(put,140);
}
// On phones the box is below the timeline: when a result arrives, it scrolls until its button is visible.
const dgFocus=()=>dgStill||dgLater(()=>{const f=$('az').querySelector('.go')||$('az').querySelector('button');if(f&&$('t-sync').classList.contains('show')){f.focus({preventScroll:true});if(matchMedia('(max-width:899px),(max-height:559px)').matches){const r=f.getBoundingClientRect();if(r.bottom>innerHeight-8||r.top<0)f.scrollIntoView({block:'end',behavior:dgRM()?'auto':'smooth'})}}},dgRM()?0:170);
function dvSet(s){if(s!=='ok')fixClear();dv=s;setTimeout(abVis);$('pbox').dataset.dg=s;$('dgv').hidden=s==='tool';$('tool').hidden=s!=='tool';if(s!=='ok')$('pbox').classList.remove('cele')}

// Files: two slots; what is missing shows as empty and can be changed or removed at any time.
// The sample: a secondary button with its icon, not a loose link.
const ICPLAY='<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.6 5.4v5.2L10.8 8z" fill="currentColor"/></svg>';
const ICV='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6.5 6v4l3.5-2z" fill="currentColor"/></svg>';
const ICS='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M4 9.5h3M8.5 9.5h3.5M4 7h5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
function chip(k){
  const N=msg(k==='v'?'video':'subtitles'),IC=k==='v'?ICV:ICS;
  const f=k==='v'?vfile:(doc.cues.length?{name,meta:(doc.cues.length===1?nSub(1):nSub(doc.cues.length.toLocaleString(lang)))+(isSample?' · '+msg('sampleTag'):'')}:subErr);
  if(!f)return`<div class="fchip" id="ch${k}"><button type="button" class="pick" data-pick="${k}" aria-label="${msg('pickMissing',k)}">${IC}<span class="nm">${N}</span></button></div>`;
  if(f.err)return`<div class="fchip err" id="ch${k}"><button type="button" class="pick" data-pick="${k}" aria-label="${msg('pickBroken',N,msg(f.err),esc(f.name))}">${IC}<span class="tx"><span class="nm">${msg(f.err)}</span><span class="mt">${esc(fmid(f.name))}</span></span></button><button type="button" class="x" data-rm="${k}" aria-label="${msg('remove')}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></div>`;
  return`<div class="fchip full" id="ch${k}"><button type="button" class="pick" data-pick="${k}" aria-label="${msg('pickChange',N,esc(f.name))}" title="${esc(f.name)}"><span class="dot"></span><span class="tx"><span class="nm fn">${fname(f.name)}</span><span class="mt">${esc(f.meta||'')}</span></span></button><button type="button" class="x" data-rm="${k}" aria-label="${msg('removeFile',k)}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></div>`;
}
$('smpRow').innerHTML=`<button type="button" class="smp" data-a="sample">${ICPLAY}<span data-i18n="trySample"></span></button>`;
$('smpRow').addEventListener('click',e=>{if(e.target.closest('[data-a=sample]'))trySample()});
function chips(){const a=document.activeElement,id=a&&a.closest&&a.closest('.fchip')?.id,cl=a&&a.classList.contains('x')?'.x':'.pick';$('dfiles').innerHTML=chip('v')+chip('s');if(id)$(id)?.querySelector(cl)?.focus({preventScroll:true})}
function vMeta(){if(!vfile||vfile.err)return;const d=isFinite(vid.duration)?vid.duration:0,w=wlNow[0];vfile.meta=(d?hms(d):'')+(w&&!wav?(d?' · ':'')+msg(w==='audioReading'?'metaReading':'metaNoAudio'):'')}
function unloadVideo(){
  revRange=null;pause();if(vid.src)URL.revokeObjectURL(vid.src);vid.removeAttribute('src');vid.load();vid.hidden=true;$('screen').classList.remove('hasvid');
  wtok++;wav=null;wfail=false;wnext=null;wblocks=new Map();vblocks=new Map();wq=[];wkey='';wkStop();wkin=new Map();wlSet('audioNone');$('vidinfo').textContent='';vfile=null;drawTL(true);
}
function unloadSubs(){doc={vtt:false,head:'WEBVTT',cues:[]};name='';src='';bytes=null;tf={scale:1,offset:0};hist=[];fut=[];sel=null;grp=null;scope='all';revRange=null;pv=null;sf=null;isSample=false;subErr=null;$('fileinfo').textContent='';renderChips()}
function trySample(){loadText(sampleText(),msg('sampleName'),'utf-8');isSample=true;hist=[keep()];fut=[];tf={scale:1,offset:1400};now=T(doc.cues[0].s)+500;$('fileinfo').textContent=msg('sampleLoaded');render();follow();drawTL(true);
  // In one column, the sample button is at the bottom: on loading it, the page goes back up to the video and the timeline.
  if(matchMedia('(max-width:899px),(max-height:559px)').matches&&scrollY>0)scrollTo({top:0,behavior:dgRM()?'auto':'smooth'})}
// If the subtitles run well past the video, it may not be the right movie: it asks, and never blocks.
// Also if they end much earlier: subtitles for something else (or the sample) over a whole movie.
function dgMismatch(){if(!doc.cues.length||!hasVid()||!isFinite(vid.duration))return null;const sd=Math.max(...doc.cues.map(c=>c.e))/1000,vd=vid.duration;return sd>vd*1.08&&sd-vd>60||sd-vd>180?{sd,vd,more:true}:sd<vd*.6&&vd-sd>600?{sd,vd,more:false}:null}
// Loading view: the emblem shows what is missing.
function loadView(hint,act){
  const key='load|'+hint+'|'+act+'|'+!!vfile+'|'+!!doc.cues.length+'|'+!!wav;
  if(dv!=='load'||!EM())emb();
  const fresh=dv!=='load';dvSet('load');embAs('idle');$('pbox').dataset.dg=vfile||doc.cues.length?'load':'idle';
  const vOk=!!vfile&&!vfile.err,sOk=!!doc.cues.length;
  bars((b,i)=>{const was=b.classList.contains('e');if(vOk&&was){b.style.transitionDelay=(dgRM()||fresh?0:i*40)+'ms';b.classList.remove('e');b.classList.add('v')}else if(!vOk){b.classList.add('e');b.classList.remove('v','no');b.style.fill=''}});
  EM().classList.toggle('reading',vOk&&!wav&&wlNow[0]==='audioReading');
  $('gh').classList.toggle('wait',!sOk);EM().querySelector('.pill').classList.add('v');EM().classList.toggle('nos',!sOk);pill(0,sOk?1:0);$('bgp').style.transform='';
  if(key===dvKey)return;dvKey=key;
  zones(hint?`<div class="hint">${hint}</div>`:'',act||'',true);
}
function dgUI(){
  const ns=!doc.cues.length;$('pbox').classList.toggle('nosub',ns);
  $('smpRow').hidden=!ns||(!!vfile&&!vfile.err);
  // Without subtitles there are no modes; without a video there is no Auto; when the video arrives, it goes back to Auto if Manual was on only because it was missing.
  if(ns&&(wm!=='auto'||editing)){if(editing)setEdit(false);wm='auto';wmForced=false;showTab();swRender()}
  else if(!ns&&!canAuto()&&wm==='auto'){wm='man';wmForced=true;showTab();swRender()}
  else if(canAuto()&&wm==='man'&&wmForced&&!pv){wmForced=false;wm='auto';if(dv==='tool'){dv='';dvKey=''}showTab();swRender(-1)}
  else swRender();
  const can=!!wav&&hasVid()&&doc.cues.length>=6,go=$('dgGo');
  vMeta();chips();
  // Manual's "Download" (#dlMan) only appears when there is something to download: a timing change or an edit that can be undone.
  // #save, the header one, is never visible: it is the engine of the two visible downloads, Manual's and the box's after fixing.
  const dlOk=doc.cues.length>0&&(!dgNull(tf)||hist.length>0);$('save').disabled=!dlOk;$('save').classList.toggle('nodl',!dlOk);$('dlMan').hidden=!dlOk;abVis();
  if(!dgTok){go.disabled=!can;go.title=msg(can?'analyzeTitle':wfail?'analyzeNoAudio':!hasVid()?'analyzeNeedsVideo':wav?'analyzeFewSubs':'analyzeReading')}
  $('dgMark').hidden=!(dgApplied&&dgApplied===tf);
  // If a file changes, whatever was showing is no longer valid.
  if(dgFor&&['res','ok','nc','warn'].includes(dv)&&(dgFor.wav!==wav||dgFor.doc!==doc||dgFor.vf!==vfile)){dgFor=null;dgRes=null;dv='';dgClear()}
  if(dgTok||['res','ok','nc','warn'].includes(dv))return;
  const sOk=doc.cues.length>0,vOk=!!vfile&&!vfile.err,reading=vOk&&!wav&&!wfail;
  if(!sOk&&!vOk){loadView(msg(matchMedia('(pointer:coarse)').matches?'chooseBoth':'dropBoth'),'');return}
  if(!sOk){loadView(msg('subsMissing'),'');return}
  if(reading){loadView(msg('analyzeReading'),'');return}
  if(wm!=='auto'||editing||!vOk){if(dv!=='tool'){dvSet('tool');dvKey=''}return}
  // In Auto, with nothing to show: the box is ready to analyze. It never starts by itself: the person does it.
  // If it can't analyze, it says why and syncing by hand is within reach.
  const mk=byHand('go');
  if(wfail){loadView(msg('analyzeNoAudio'),mk);return}
  if(!can){loadView(msg('analyzeFewSubs'),mk);return}
  loadView('',`<button type="button" class="go mg" data-a="diag" title="${msg('analyzeKey')}">${SPARK}${msg('analyze')}</button>`);
}
const byHand=c=>`<button type="button" class="${c}" data-a="mark" title="${msg('byHandTitle')}">${msg('byHand')}</button>`;
function dgWarn(m){
  dgClear();emb();dvSet('warn');embAs('res');bars((b)=>{b.classList.remove('e');b.classList.add('v')});pill(0,1);
  $('bgp').style.transform=`scaleX(${Math.max(.3,Math.min(m.vd/m.sd,m.sd/m.vd)).toFixed(2)})`;dgFor={wav,doc,vf:vfile};
  zones(`<div class="fig q">${msg('rightMovie')}</div><div class="lab">${msg('rightMovieLengths',hms(m.sd),hms(m.vd))}</div>`,
    `<div class="row"><button type="button" class="gst" data-a="anyway">${msg('analyzeAnyway')}</button><button type="button" class="go" data-a="chv">${msg('changeVideo')}</button></div>`);
  dgLive(msg('rightMovieSay',m.more));dgFocus();
}
// Repaints a result that was already shown, without animating or announcing it: on returning to Auto or changing the language.
function dgAgain(as,R,moved){dgStill=true;try{if(as==='ok')dgSuccess(moved,R,dgDet(R));else dgResult(R)}finally{dgStill=false}}
// On a language change: what the box says, with the same things on screen (Original or Synced, the fix being checked and how things were before fixing).
function dgRelabel(){
  if(dv==='work'){const h=$('fz').querySelector('.hint');if(h)h.textContent=dgNote==null?msg('analyzing'):dgNote?msg('checkingN',dgNote):msg('listeningAll');return}
  if(dv==='warn'){const m=dgMismatch();if(m)dgWarn(m);return}
  const R=dv==='ok'?dgOkR:dgLast;if(!['res','nc','ok'].includes(dv)||!R||dgFixing)return;
  const orig=abOrig,pre=vz&&vz.pre,see=fixSee;dgAgain(dv,R,dgOkMoved);if(vz&&pre)vz.pre=pre;if(abOrig!==orig)abSet(orig);
  if(see>=0&&dv==='ok'){fixSee=see;fixShow(dgFixes(R))}
}
// Closing the suggestion: the manual controls remain.
function dgHide(){dgRes=null;dgLast=null;dgClear();clipStop();vz=null;vzKick();if(wm==='man'){dvSet('tool');dvKey='';dgUI()}else setWm('man')}
// Closing the result without leaving Auto: the box is ready to analyze again.
function dgDrop(){dgRes=null;dgLast=null;dgClear();clipStop();vz=null;vzKick();dv='';dvKey=''}
function dgClose(){dgDrop();dgUI()}
// The last thing the running analysis said: how many sections it is checking, 0 if it's listening to the whole movie, or null at the start.
let dgNote=null;
async function dgGo(){
  if(dgTok||$('dgGo').disabled)return;
  // Before measuring anything: if the subtitles can't belong to this video, it asks (also on pressing "Analyze").
  if(!dgForced&&canAuto()){const mm=dgMismatch();if(mm){if(editing)setEdit(false);if(wm!=='auto'){wm='auto';wmForced=false;showTab();swRender(-1)}dgWarn(mm);return}}
  if(wm!=='auto'||editing){if(!canAuto())return;const d=-1;if(editing)setEdit(false);wm='auto';wmForced=false;if(dv==='tool'){dv='';dvKey=''}showTab();swRender(d||-1)}
  const tok=++dgSeq,a=wav,ad=doc,D=dur()/1000,cs=doc.cues.map(c=>({s:c.s,e:c.e})),cache=new Map();dgTok=tok;dgRes=null;
  $('dgGo').disabled=true;dgClear();clipStop();vzStart(D);
  const one=async(t0,W,rs,L,src)=>{const env=await dgEnv(t0,W,src);return rs.map(r=>dgLag(env,t0,cs,r,L))};
  // Confirmation measurements (q) aren't new sections: they aren't drawn.
  const ms=async(t0,W,rs,L,q)=>{if(dgTok!==tok||wav!==a||doc!==ad)throw 0;if(!q)vzBegin(t0,W);const o=await one(t0,W,rs,L,'c'),m=await one(t0,W,rs,L,'m');if(!q)vzWin(t0,W,rs,[o,m]);return[o,m]};
  const note=n=>{if(dgTok!==tok)return;const h=$('fz').querySelector('.hint'),t=n?msg('checkingN',n):msg('listeningAll');if(h)h.textContent=t;dgNote=n;dgLive(t)};
  revRange=null;
  const en=async(t0,W,s)=>{if(dgTok!==tok)throw 0;return dgEnv(t0,W,s?'m':'c')};
  let R;try{R=await dgRun(cs,D,RATIOS,ms,vzPlanned,note,en)}catch(e){R=null}
  if(dgTok!==tok)return;
  if(wav!==a||doc!==ad){dgTok=0;dv='';dgUI();return}
  if(R)await vzEnd(R);
  if(dgTok!==tok)return;
  dgTok=0;
  if(!R){dgHide();say(msg('analysisFailed'),true);return}
  dgFor={wav,doc,vf:vfile};dgResult(R);
}
// What is measured is the correction. Every signed figure shown is how much things move: negative, they move earlier; the words state the error ("they're late").
function dgErrFn(R){if(R.kind==='lin')return c=>-(c-(c-R.B)/R.S);const P=R.pts.map(([x,y])=>[y,y-x]);return c=>{let j=1;while(j<P.length-1&&c>P[j][0])j++;const a=P[j-1],b=P[j];if(c<=a[0])return-a[1];if(c>=b[0])return-b[1];return-(a[1]+(b[1]-a[1])*(c-a[0])/(b[0]-a[0]))}}
// The diagnosis details, in a tooltip on the figure: no "i" button.
// The technical data: a faint line below the figure with the essentials ("10 sections · ±0.12 s"), which opens the full tooltip on
// hover or tap; the figure stays clean, and the dotted underline is only for the concepts.
function dgTip(R){
  const z=$('dgv').querySelector('.fz');if(!z)return;
  const pc=dgErr(R),rows=[[msg('detailTiming'),dgTech(R)],[msg('detailSections'),`${R.used}/${R.n}`],...(pc?[[msg('detailPrecision'),pc]]:[])];
  // After fixing, what was fixed separately: in "Almost in sync" there is no "View fix", so the line tells it; with 5 or more,
  // or without that button, the tooltip has a row per fix that jumps to it.
  const ok=$('pbox').dataset.dg==='ok'&&dgOkMoved,F=ok?dgFixes(R):[],nb=ok&&!$('fxs');
  const parts=[msg('sectionsN',R.used),pc,nb&&F.length?msg('fixesN',F.length):''].filter(Boolean);
  // It goes above the buttons, in the lower zone, so it takes no height from the list of problems.
  const az=$('dgv').querySelector('.az')||z;let m=$('dgMeta');if(!m){m=document.createElement('button');m.type='button';m.id='dgMeta';m.className='meta';az.prepend(m)}
  m.innerHTML=parts.length?parts.map(esc).join('<i>·</i>'):msg('details');m.setAttribute('aria-label',msg('details')+': '+parts.join(', '));
  // A long value, such as the correction, goes below its label, one part per line.
  const fr=F.length&&(nb||F.length>=5)?`<p class="cx"><b>${msg('fixes')}</b></p>`+F.map((f,k)=>`<button type="button" class="tr mvr fxr" data-f="${k}"><span>${esc(fixTxt(f).replace(/ · [−+][\d.,]+ s$/,''))}</span><b>${esc(f.k==='cut'?dgSg(f.v):dgS1(f.v))}</b></button>`).join(''):'';
  m._act=!!fr;
  tipBind(m,rows.map(([k,v])=>v.length>22?`<div class="tr st"><span>${esc(k)}</span><b>${v.split(' · ').map(esc).join('<br>')}</b></div>`:`<div class="tr"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')+fr);
}
// What each problem is, in everyday words: on hovering or tapping its name.
function tipConcepts(){$('fz').querySelectorAll('.pk,.lab[data-k]').forEach(e=>{const k=e.dataset.k;if(k)tipBind(e,`<p class="cx"><b>${esc(msg(k))}</b>${esc(msg(k+'_why'))}</p>`,e.closest('.probs')||e.parentElement.querySelector('.fig'))})}
// A single floating tooltip for the box: outside it, as it clips what sticks out; below the element or, if it doesn't fit, above.
let tipAt=null,tipPin=null;
function tipEl(){let t=$('dgTipx');if(!t){t=document.createElement('div');t.className='tipx';t.id='dgTipx';t.setAttribute('role','tooltip');document.body.appendChild(t)}return t}
function tipShow(el){if(!el||!el._tip)return;const t=tipEl();t.classList.toggle('act',!!el._act);if(t._for!==el){t.innerHTML=el._tip;t._for=el}tipAt=el;tipPlace()}
function tipPlace(){const t=$('dgTipx');if(!t||!tipAt)return;if(!tipAt.isConnected){dgTipOff(true);return}
  const r=tipAt.getBoundingClientRect(),w=Math.min(tipAt._tw||300,innerWidth-16);t.style.width=w+'px';t.classList.add('on');
  const h=t.offsetHeight,left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2)),below=r.bottom+8+h<=innerHeight-8;
  t.style.left=left+'px';t.style.top=(below?r.bottom+8:Math.max(8,r.top-8-h))+'px'}
function tipBind(el,html,up){el._tip=html;el.classList.add('hastip');el.tabIndex=0;el.setAttribute('aria-describedby','dgTipx');
  el.addEventListener('mouseenter',()=>{if(!tipPin)tipShow(el)});
  el.addEventListener('mouseleave',()=>{if(tipPin)return;if(up&&up._tip&&up.matches(':hover'))tipShow(up);else dgTipOff()});
  el.addEventListener('focus',()=>tipShow(el));el.addEventListener('blur',()=>{if(tipPin===el)tipPin=null;dgTipOff()});
  el.addEventListener('click',e=>{e.stopPropagation();if(tipPin===el){tipPin=null;dgTipOff()}else{tipPin=el;tipShow(el)}})}
function dgTipOff(rm){tipAt=null;const t=$('dgTipx');if(!t)return;if(rm){tipPin=null;t.remove()}else t.classList.remove('on')}
// What was moved, in the status line: on hovering, focusing or tapping "N sections moved" or "N subtitles moved separately", the
// tooltip names each one; a tap keeps it open, and each row jumps to its subtitle.
function mvRows(kind){
  if(kind==='neg'){const A=adjusted();return doc.cues.map((c,i)=>A[i].s<0?[c,msg('subN',i+1),msg('toZero')]:null).filter(Boolean)}
  if(kind==='cut')return(tf.cut||[]).map(q=>{const c=doc.cues.find(x=>x.s>=q[0]);return c&&[c,msg('fromOnward',doc.cues.indexOf(c)+1),`${signS(q[1])} s`]}).filter(Boolean);
  const r=(tf.one||[]).map(q=>{const c=doc.cues.find(x=>x.s===q[0]);return c&&{c,i:doc.cues.indexOf(c),q}}).filter(Boolean).sort((a,b)=>a.i-b.i),out=[];
  // Consecutive ones moved by the same amount share a row: "Subtitles 3–5".
  for(const x of r){const l=out[out.length-1];if(l&&l.j===x.i-1&&l.q[1]===x.q[1]&&l.q[2]===x.q[2])l.j=x.i;else out.push({c:x.c,i:x.i,j:x.i,q:x.q})}
  return out.map(x=>[x.c,x.j>x.i?msg('subRange',x.i+1,x.j+1):msg('onlyN',x.i+1),x.q[2]!==x.q[1]?msg('endShift',signS(x.q[1]),signS(x.q[2])):`${signS(x.q[1])} s`])}
function mvGo(c){if(!doc.cues.includes(c))return;sel=c;seek(cS(c)+1);render()}
let mvT=0;
function mvOpen(el,pin){const rows=mvRows(el.dataset.mv);if(!rows.length)return;clearTimeout(mvT);
  const t=tipEl();t._for=null;t._rows=rows;
  el._tip=rows.map(([c,a,v],k)=>`<button type="button" class="tr mvr" data-k="${k}"><span>${esc(a)} · ${cS(c)<0?'−'+dgMm(-cS(c)/1000):dgMm(cS(c)/1000)}</span><b>${esc(v)}</b></button>`).join('')+`<p class="bn">${el.dataset.mv==='neg'?msg('beforeStartWhy')+' ':''}${msg('tapToGo')}</p>`;el._tw=300;
  if(pin)tipPin=el;tipShow(el);t.classList.add('act');el.setAttribute('aria-expanded',String(tipPin===el));
  t.onmouseleave=()=>{if(!tipPin&&tipAt===el)mvClose(el)};t.onfocusout=e=>{if(tipAt===el&&!(e.relatedTarget&&(e.relatedTarget===el||t.contains(e.relatedTarget))))mvClose(el)}}
function mvClose(el){clearTimeout(mvT);if(tipPin===el)tipPin=null;el.setAttribute('aria-expanded','false');const t=$('dgTipx');if(t){t.classList.remove('act');t.onmouseleave=t.onfocusout=null}dgTipOff()}
function mvBind(el){el.setAttribute('aria-describedby','dgTipx');
  el.addEventListener('mouseenter',()=>{if(!tipPin)mvOpen(el)});
  // Some time to reach the tooltip with the mouse.
  el.addEventListener('mouseleave',()=>{if(tipPin)return;mvT=setTimeout(()=>{const t=$('dgTipx');if(tipAt===el&&!(t&&t.matches(':hover')))mvClose(el)},250)});
  el.addEventListener('focus',()=>{if(!tipPin&&!el._quiet)mvOpen(el)});
  // Checked afterwards: Safari doesn't focus a button on click, and the tooltip row must receive the click.
  el.addEventListener('blur',()=>setTimeout(()=>{const t=$('dgTipx');if(tipAt===el&&document.activeElement!==el&&!(t&&(t.contains(document.activeElement)||t.matches(':hover'))))mvClose(el)},0));
  el.addEventListener('click',e=>{e.stopPropagation();if(tipPin===el){mvClose(el);return}mvOpen(el,true);// With the keyboard, focus moves to the first row as soon as the tooltip is no longer hidden.
    if(e.detail===0)requestAnimationFrame(()=>{const b=$('dgTipx')?.querySelector('.mvr');if(b&&tipPin===el)b.focus()})})}
document.addEventListener('click',e=>{const b=e.target.closest('#dgTipx .fxr');if(!b)return;e.stopPropagation();fixGo(+b.dataset.f)});
document.addEventListener('click',e=>{const b=e.target.closest('#dgTipx .mvr:not(.fxr)');if(!b)return;const t=$('dgTipx'),r=t._rows&&t._rows[+b.dataset.k],el=tipAt;if(el)mvClose(el);if(r)mvGo(r[0])});
document.addEventListener('keydown',e=>{const t=$('dgTipx');if(!t||!t.classList.contains('act')||!e.target.closest('#dgTipx,.mvk'))return;
  const bs=[...t.querySelectorAll('.mvr')],k=bs.indexOf(document.activeElement);
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const el=tipAt;if(el){mvClose(el);el._quiet=1;el.focus();el._quiet=0}}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!bs.length)return;e.preventDefault();e.stopPropagation();const d=e.key==='ArrowDown';bs[k<0?(d?0:bs.length-1):(k+(d?1:-1)+bs.length)%bs.length].focus()}},true);
addEventListener('scroll',()=>tipPlace(),true);addEventListener('resize',()=>tipPlace());
// The card of each emblem bar, in the suggestion and after fixing: on hover, which section it is, where it is
// and how it turned out; on tap, the video goes to its start and the card stays.
// Where a bar's section is: for one of the curve that needs review, after fixing, it's that of its doubtful lines.
function barAtS(i){const w=vz.ws[i],x=w.st==='rv'&&dgOkR&&dgOkR.curve&&(dgOkR.rv||[]).find(x=>x.i===i);return x?[x.t0,x.t1]:[w.t0,w.t0+w.W]}
function barSt(i){const w=vz.ws[i],[t0,t1]=barAtS(i),ok=$('pbox').dataset.dg==='ok',R=ok?dgOkR:dgView&&dgView.R;
  const soft=R&&R.sf&&R.sf[i],rows=[[msg('where'),`${dgMm(t0)}–${dgMm(t1)}`]];
  if(w.e==null||w.st==='no'){rows.push([msg('speech'),msg('speechNone')]);return{h:msg('sectionNoSpeech'),rows,n:msg('sectionNoSpeechWhy')}}
  if(!ok){rows.push([msg('shift'),Math.abs(w.e)<.05?msg('none'):lateBy(w.e)],[msg('speech'),msg(soft?'speechWeak':'speechClear')]);
    return{h:msg(w.st==='off'?'sectionOff':'sectionFine'),rows,n:soft?msg('sectionWeakWhy'):''}}
  const r=R&&R.res?(i<R.res.length?R.res[i]:dgResAt(R,w.t0+w.W/2,-w.e)):null;
  if(r!=null)rows.push(R.curve?[msg('margin'),`±${dec(r.toFixed(2))} s`]:[msg('deviation'),r<.005?msg('nothing'):`${dec(r.toFixed(2))} s`]);rows.push([msg('speech'),msg(R.curve&&w.st==='rv'?'speechDoubtful':soft?'speechWeak':'speechClear')]);
  const L=R&&(R.loc||[]).some(x=>x.i===i);
  return{h:msg(w.st==='rv'?'sectionReview':w.st==='off'?'sectionStillOff':L?'sectionLocalFixed':'sectionSynced'),rows,
    n:w.st==='rv'?msg('sectionReviewWhy'):''}}
let barAt=-1;
function barHit(e){const g=$('wbg');if(!g||!vz||!/^(res|ok)$/.test($('pbox').dataset.dg))return null;let best=null,bd=1e9;
  for(const r of g.children){const q=r.getBoundingClientRect();if(e.clientY<q.top-14||e.clientY>q.bottom+14)continue;const d=Math.abs(e.clientX-(q.left+q.width/2));if(d<bd){bd=d;best=r}}
  return best&&bd<=Math.max(6,best.getBoundingClientRect().width)?best:null}
function barShow(r){const i=+r.dataset.w,b=barSt(i),k=[...$('wbg').children].sort((a,c)=>vz.ws[+a.dataset.w].t0-vz.ws[+c.dataset.w].t0).indexOf(r)+1;
  r._tip=`<p class="cx"><b>${esc(msg('sectionTitle',k,b.h))}</b></p>`+b.rows.map(([a,v])=>`<div class="tr"><span>${esc(a)}</span><b>${esc(v)}</b></div>`).join('')
    +(b.n?`<p class="bn">${esc(b.n)}</p>`:'')+`<p class="bn">${msg('sectionGo')}</p>`;r._tw=250;
  const t=tipEl();t._for=null;tipShow(r);barAt=i;[...$('wbg').children].forEach(x=>x.classList.toggle('hv',x===r))}
function barOff(){if(barAt<0)return;barAt=-1;const g=$('wbg');if(g)[...g.children].forEach(x=>x.classList.remove('hv'));if(!tipPin)dgTipOff()}
// The last bar's card also reopens if it was closed without leaving the bar, as when pinning it and clicking outside.
$('ez').addEventListener('mousemove',e=>{if(tipPin)return;const r=barHit(e);if(r){if(+r.dataset.w!==barAt||tipAt!==r)barShow(r)}else barOff()});
$('ez').addEventListener('mouseleave',()=>{if(!tipPin)barOff()});
$('ez').addEventListener('click',e=>{const r=barHit(e);if(!r)return;e.stopPropagation();barShow(r);tipPin=r;seek(Math.max(0,barAtS(+r.dataset.w)[0]*1000))});

addEventListener('pointerdown',e=>{if(fixSee>=0&&e.target.closest('#pbox')&&!e.target.closest('#fxs'))fixOff()});
addEventListener('pointerdown',e=>{if(tipPin&&!e.target.closest('.hastip,.mvk,#dgTipx')){tipPin=null;dgTipOff()}});
function dgTech(R){const t=dgTech0(R),n=(R.loc||[]).length;return n?t+' · '+msg('techLocal',n):t}
const dgRange=([a,b])=>{const s=dgSec,z=v=>Math.abs(v)<.05;return a<0&&!z(a)&&b>0&&!z(b)?msg('rangeBoth',s(b),s(a)):b>0&&!z(b)?msg('rangeLate',s(Math.max(0,a)),s(b)):msg('rangeEarly',s(Math.min(0,b)),s(a))};
function dgTech0(R){
  // A different cut with no reliable fix: there is no rate or jumps to report.
  if(R.kind==='none')return msg('techVersion');
  if(R.kind==='lin'){const id=Math.abs(R.S-1)<1e-9,f=R.snap&&!id?dgFps(R.S):!R.snap&&(()=>{const D=vz?vz.D:dur()/1000,e=dgErrFn(R);return Math.abs(e(D*.96)-e(D*.04))>=.15})()?msg('techDrift',dec(R.S.toFixed(4))):'';return f?msg('techAnd',f,dgSg(R.B)):msg('techShift',dgSg(R.B))}
  const f=dgFps(R.r),c=R.cuts;return(f?`${f} · `:'')+(R.curve?`${msg('curve')}, ${dgRange(R.curve)}`:c.length===1?msg('techCut',dgMm(c[0].from),dgMm(c[0].to),dgSg(c[0].jump)):c.length?msg('cutsN',c.length):msg('techCurve'))+' · '+msg('techPoints');
}
const SPK='<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 6h2.5L8 3v10L4.5 10H2z"/><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6 6 0 0 1 0 9" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>';
const SPARK='<svg class="spk" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6zM13 11l.7 1.3L15 13l-1.3.7L13 15l-.7-1.3L11 13l1.3-.7z"/></svg>';
const EYE='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>';
const DLI='<svg class="dli" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M3 13h10" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHK='<svg class="chk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
let dgView=null;
const dgErr=R=>R.used&&R.err!=null?`±${dec(R.err.toFixed(2))} s`:'';
const dgDet=R=>msg('sectionsN',`${R.used}/${R.n}`)+(dgErr(R)?' · '+dgErr(R):'');
function dgResult(R){
  dgLast=R;const det=dgDet(R);
  if(R.ver){dgVersion(R,det);return}
  if(R.kind==='none'){
    const mm=dgForced&&dgMismatch();
    if(R.near&&!mm){dvSet('nc');embAs('nc');pill(0,.7);
      zones(`<div class="fig t sm">${msg('nearSync')}</div><div class="lab" id="dgDet">${msg('nearSyncWhy',msg('sectionsN',`${R.used}/${R.n}`))}</div>`,`<div class="row">${byHand('gst')}<button type="button" class="go" data-a="check">${msg('check')}</button></div>`);
      dgLive(msg('nearSyncSay'));dgFocus();return}
    dvSet('nc');embAs('nc');pill(0,.45);
    if(mm)zones(`<div class="fig q">${msg('unknownDialogue')}</div><div class="lab" id="dgDet">${msg('inconclusive',det)}</div>`,`<div class="row">${byHand('gst')}<button type="button" class="go" data-a="chv">${msg('changeVideo')}</button></div>`);
    else zones(`<div class="fig n">${msg('littleDialogue')}</div><div class="lab" id="dgDet">${msg('inconclusive',det)}</div>`,`<div class="row"><button type="button" class="gst" data-a="close">${msg('close')}</button>${byHand('go')}</div>`);
    dgLive(msg('inconclusiveSay'));dgFocus();return}
  const P=dgTf(R),cur=tf;
  if(dgSameR(P,cur,R)){dgSuccess(false,R,det);return}
  dgRes=R;const D=vz?vz.D:dur()/1000,e=dgErrFn(R),e0=e(D*.04),e1=e(D*.96);
  // A large offset checked only in part of the movie: it says where, in case the rest doesn't match (a different cut).
  // If the clear sections cover only part of the movie, it says which: outside it the fix hasn't been checked.
  const part=R.span&&(R.span[0]>D*.35||R.span[1]<D*.65||R.span[1]-R.span[0]<D*.5),big=Math.max(Math.abs(e0),Math.abs(e1))>=10;
  const w=[dgNull(cur)?'':msg('replacesYours',dgDesc(cur)),part?msg('checkedOnly',dgMm(R.span[0]),dgMm(R.span[1]),big):''].filter(Boolean).join('. ');
  // Each problem separately: frame rate, offset, drift and jumps.
  const pr=[],off=v=>({k:'shift',v:lateBy(v),l:msg(v>0?'areLate':'areEarly',dgSec(v)),f:dgS1(-v)});
  const fp=r=>{const t=dgPair(r);return t?{k:'fps',v:t,l:msg('fps'),f:t}:null};
  let mx;
  if(dgSame(P,{scale:1,offset:0})){mx=0}
  else if(R.kind==='lin'){
    const f=R.snap?fp(R.S):null;if(f)pr.push(f);
    if(f||Math.abs(e1-e0)<.15){const o=f?-R.B:(e0+e1)/2;if(Math.abs(o)>=.05)pr.push(off(o))}
    else pr.push({k:'drift',v:`${dgS1(-e0)} → ${dgS1(-e1)}`,l:msg('drifting'),f:`${dgS1(-e0)} → ${dgS1(-e1)}`,sm:1});
    mx=Math.abs(e1)>Math.abs(e0)?e1:e0}
  else{
    // With different frame rates, the offset is the initial one, as in the line; without them, the one seen at the beginning.
    const f=fp(R.r);if(f)pr.push(f);const o0=f?-(R.pts[0][1]-R.r*R.pts[0][0]):e0;if(Math.abs(o0)>=.05&&R.cuts.length)pr.push(off(o0));
    const c=R.cuts;
    if(R.curve){const t=dgRange(R.curve);pr.push({k:'curve',v:t,l:t[0].toUpperCase()+t.slice(1),f:msg('curve'),sm:1})}
    else if(!c.length)pr.push({k:'drift',v:`${dgS1(-e0)} → ${dgS1(-e1)}`,l:msg('drifting'),f:`${dgS1(-e0)} → ${dgS1(-e1)}`,sm:1});
    else if(c.length<=2)c.forEach(x=>{const j=x.jump,w=x.to-x.from>120;pr.push({k:'cut',v:`${dgSg(j)} · ${w?`${dgMm(x.from)}–${dgMm(x.to)}`:dgMm(x.from)}`,l:w?msg('cutBetween',dgMm(x.from),dgMm(x.to)):msg('cutFrom',dgMm(x.from)),f:dgS1(j)})});
    else pr.push({k:'cuts',v:msg('placesN',c.length),l:msg('cutsMany'),f:msg('cutsN',c.length)});
    mx=R.curve?(Math.abs(R.curve[0])>Math.abs(R.curve[1])?R.curve[0]:R.curve[1]):e1}
  for(const x of R.loc||[]){const late=-x.d;pr.push({k:'local',v:`${lateBy(late)} · ${dgSpan(x)}`,l:msg(late>0?'localLate':'localEarly',dgSec(late),dgSpan(x)),f:dgS1(-late)})}
  const one=pr.length<=1,p0=pr[0]||{f:dgS1(0),l:msg('alreadySynced')};
  dgView={R,fig:p0.f,lab:p0.l,mx,det,w,pr};
  dvSet('res');embAs('res');pill(dxOf(mx),1);
  const tech=esc(dgTech(R)+' · '+det);
  zones((one?`<div class="fig${p0.sm?' sm':''}">${p0.f}</div><div class="lab" data-k="${esc(p0.k||'')}">${esc(p0.l)}</div>`
      :`<div class="probs">${pr.map(x=>`<div class="pr"><span class="pk" data-k="${x.k}">${esc(msg(x.k))}</span><span class="pv">${esc(x.v)}</span></div>`).join('')}</div>`)
    +`<div class="lab sm" id="dgDet" data-t="${tech}" hidden>${tech}</div>${w?`<div class="warn">${esc(w)}</div>`:''}`,
    `<div class="row"><button type="button" class="go mg" id="dgOk" data-a="fix" title="${msg('fixTitle')}">${SPARK}${msg('fix')}</button></div>`,false,()=>dgTip(R));
  abVis();if(!abOrig)abSet(true);
  vzOffs(w=>w.e);
  // What is announced is what is shown: the signed figure and its text, or each problem.
  const fig=one?String(p0.f).replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim():'';
  dgLive(`${one?[fig,p0.l].filter(Boolean).join(' · '):pr.map(x=>msg(x.k)+': '+x.v).join('. ')}. ${w?w+'. ':''}${msg('fixSay')}`);dgFocus();
}
// Subtitles for a different cut: it says which scene is missing or extra and where, recommends finding others
// and, if the fix is reliable, offers to fix them anyway.
const dgDur=v=>{v=Math.abs(v);return v>=90?'≈'+dec(Math.round(v/30)/2)+' min':'≈'+Math.round(v)+' s'};
function dgVersion(R,det){
  const st=R.ver.steps.map(x=>{const w=x.to-x.from>120,at=w?`${dgMm(x.from)}–${dgMm(x.to)}`:dgMm(x.from),said=w?msg('atBetween',dgMm(x.from),dgMm(x.to)):msg('atAround',dgMm(x.from));
    return{k:x.jump>0?'sceneMissing':'sceneExtra',v:`${dgDur(x.jump)} · ${at}`,said:msg(x.jump>0?'sceneMissingSay':'sceneExtraSay',dgDur(x.jump).slice(1),said)}});
  const fix=R.ver.fix;dgRes=fix?R:null;dgView=fix?{R,fig:'',lab:'',mx:0,det,w:'',pr:st.map(()=>({k:'ver'}))}:null;if(fix)vzOffs(w=>w.e);
  dvSet('res');embAs('res');pill(0,.8);
  const tech=esc(dgTech(R)+' · '+det);
  zones(`<div class="fig q">${msg('otherVersion')}</div><div class="probs vr">${st.map(x=>`<div class="pr"><span class="pk" data-k="${x.k}">${esc(msg(x.k))}</span><span class="pv">${esc(x.v)}</span></div>`).join('')}</div>`
    +`<div class="warn">${msg('findOthers')} ${msg(fix?'canFixAnyway':'cantFixSafely')}</div><div class="lab sm" id="dgDet" data-t="${tech}" hidden>${tech}</div>`,
    fix?`<div class="row"><button type="button" class="go" id="dgOk" data-a="fix" title="${msg('fixAnywayTitle')}">${msg('fixAnyway')}</button></div>`
    :`<div class="row"><button type="button" class="go" data-a="close">${msg('close')}</button></div>`,false,()=>dgTip(R));
  if(fix){abVis();if(!abOrig)abSet(true)}
  dgLive(`${msg('otherVersionSay')} ${st.map(x=>x.said).join('. ')}. ${msg('findOthers')}${fix?' '+msg('fixAnywaySay'):''}`);dgFocus();
}
// How far a section measured while refining a jump (at the fix's rate) is from the fix.
// Success: after fixing (moved) or because they were already in sync.
function dgSuccess(moved,R,det){
  dgClear();clipStop();dvSet('ok');embAs('ok');pill(0,1);
  // With the fix applied, each measured section is judged by how far it still is from it.
  dgOkR=R;dgOkMoved=moved;if(!dgStill)revRange=null;
  // Rechecked sections: no clear speech, in gray; needs review, with an amber outline; a local offset, in amber.
  if(vz){vz.hold=1;vz.pre=vz.ws.map(w=>w.st);if(R&&R.res)vz.ws.forEach((w,i)=>{if(R.nv&&R.nv[i]){if(w.st)w.st='no';return}
    const r=i<R.res.length?R.res[i]:dgResAt(R,w.t0+w.W/2,w.e==null?null:-w.e);if((R.loc||[]).some(x=>x.i===i)){if(w.st)w.st='ok';return}if(w.st&&w.st!=='no'&&r!=null)w.st=r>=DGT&&!(R.sf&&R.sf[i])?((R.rv||[]).some(x=>x.i===i)?'rv':'off'):'ok'});vzTicks(k=>dgRM()?0:250+k*30)}
  if(moved)fixMarks(R);
  const ot=dgOkTxt(R,moved),off=ot.n,EG=off?'':dgEdge(R),FX=moved?dgFixes(R):[],nt=moved?(tf.trim||[]).length:0,TR=nt?msg('trimmedN',nt):'',FS=[FX.length?fixSum(FX):'',TR].filter(Boolean).join(' · '),OKC=msg('fixed')+(FS?' · '+FS:'')+(EG?' · '+EG:'');
  const still=dgStill;
  dgLater(()=>{EM().classList.add('e-merge');if(!still){const f=$('pfl');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');$('pbox').classList.add('cele')}if(vz){vz.done=performance.now();vzKick()}},dgRM()||still?0:(moved?700:250));
  const from=moved&&dgView?dgView.mx:0;
  const az=ot.az,cur=tf,OKT=ot.T,OKL=ot.L;
  zones(`<div class="fig t" id="cf">${moved&&!still?dgS1(from):OKT}</div><div class="lab" id="cl">${moved?(still?(off?OKL:OKC):''):off?OKL:msg(dgNull(cur)?'alreadySynced':'applied')+(EG?' · '+EG:'')}</div>`,az,false,()=>{if(R)dgTip(R)});
  if(moved&&!still)dgLater(()=>{const t0=performance.now(),du=dgRM()?0:400,tick=()=>{const q=du?Math.min(1,(performance.now()-t0)/du):1;if(!$('cf'))return;$('cf').textContent=dgS1(-from*(1-q));if(q<1)requestAnimationFrame(tick);else{$('cf').innerHTML=OKT;$('cl').textContent=off?OKL:OKC;fitFig()}};tick()},dgRM()?160:700);
  dgLive(off?msg('almostSay',moved,OKL):moved?msg('fixedSay',FS.replace(' · ',', '),EG)+(FX.length?' '+msg('seeSay',FX.length):''):msg('syncedSay',EG));dgFocus();
  ovKey='';drawOv();
  if(R&&R.rv&&R.rv.length)dgAutoRev(R,moved&&!still?2400:1500);
}
// The subtitles on the timeline slide from where they were to their place.
// "In sync" only if no measured section is off. Confirmed local offsets are already handled by "Fix";
// if any couldn't be confirmed, "Review section" is offered.
let dgOkR=null,dgOkMoved=false,revRange=null;
const dgSec=v=>dec(Math.abs(v).toFixed(1))+' s',lateBy=v=>msg(v>0?'late':'early',dgSec(v)),dgSpan=x=>`${dgMm(x.t0)}–${dgMm(x.t1)}`;
// One end of the movie without clear sections: the fix hasn't been checked there, and it says so instead of a plain
// "In sync". The threshold is 15% of the lines.
function dgEdge(R){if(!R||!R.span||!vz||!vz.ws.length)return'';const h=vz.ws[0].W/2,a=R.span[0]-h,b=R.span[1]+h,L=doc.cues.map(c=>T(c.s)/1000),n=L.length*.15,
  x=L.filter(t=>t<a).length>=n,y=L.filter(t=>t>b).length>=n;return x&&y?msg('edgeOutside',dgMm(a),dgMm(b)):x?msg('edgeBefore',dgMm(a)):y?msg('edgeAfter',dgMm(b)):''}
function dgOkTxt(R,moved){
  const V=(R&&R.rv)||[],n=vz?vz.ws.filter(w=>w.st==='off'||w.st==='rv').length:V.length;
  const last=moved?`<button type="button" class="go mg" data-a="dl" title="${msg('downloadFixedTitle')}">${DLI}${msg('download')}</button>`:`<button type="button" class="go" data-a="close">${msg('close')}</button>`;
  const F=moved?dgFixes(R):[];
  if(!n)return{n,T:CHK+msg('allSynced'),L:'',az:`<div class="row">${F.length?`<span class="fxs" id="fxs">${fixBtn(F)}</span>`:''}${last}</div>`};
  const rv=V.length?`<button type="button" class="gst bd" data-a="rev">${EYE}${msg('review',V.length)}</button>`:'';
  let lab;
  if(V.length&&V.length===n)lab=msg('toReview',n)+(n===1?' · '+dgSpan(V[0]):'');
  else if(V.length)lab=msg('offAndReview',n-V.length,V.length);
  else lab=msg('stillOffN',n);
  return{n,T:msg('almostSynced'),L:lab,az:`<div class="row">${rv}${last}</div>`};
}
// Reviewing a section: Manual, with "Just this", its first line selected, the playhead right before it and an amber border on its lines.
// The lines are fixed on entering: moving them or changing mode keeps the border; "Done", another analysis or another file removes it.
let rvI=0,rvKs=new Set();
function dgReview(k=0){
  const V=(dgOkR&&dgOkR.rv)||[];if(!V.length)return;
  rvI=(k+V.length)%V.length;const x=V[rvI];revRange=[x.t0*1000-50,x.t1*1000];
  // The ones that fall in the section, not counting what was moved separately: on coming back, the ones already adjusted still belong to it.
  const t1={...tf,one:undefined},t0=tf;tf=t1;const L=doc.cues.filter(c=>cS(c)>=revRange[0]&&cS(c)<=revRange[1]);tf=t0;rvKs=new Set(L.map(c=>c.s));
  pause();setWm('man');scope='one';grp=null;if(abOrig)abSet(false);
  sel=L[0]||sel;seek(Math.max(0,(L.length?cS(L[0]):revRange[0])-500));ovKey='';render();
  say(msg('reviewSay',dgSpan(x)));
}
function rvUI(){
  const V=(dgOkR&&dgOkR.rv)||[],on=!!revRange&&tabNow()==='man'&&!!V[rvI];$('rvBox').hidden=!on;if(!on)return;
  $('rvT').textContent=msg('sectionOf',rvI+1,V.length);$('rvGo').textContent=dgSpan(V[rvI]);$('rvGo').setAttribute('aria-label',msg('sectionGoSay',dgSpan(V[rvI])));
  $('rvNav').hidden=V.length<2;
}
$('rvPrev').addEventListener('click',()=>dgReview(rvI-1));$('rvNext').addEventListener('click',()=>dgReview(rvI+1));$('rvGo').addEventListener('click',()=>dgReview(rvI));
$('rvEnd').addEventListener('click',()=>{revRange=null;ovKey='';render();drawTL(true);say(msg('reviewEnded'))});
// When the analysis ends with sections to review, it goes to Manual by itself, after a moment to read the result and only once
// per analysis. Clicking, pressing a key or using the wheel first cancels it; "Review section" is still there.
function dgAutoRev(R,ms){
  if(R.seen)return;R.seen=true;let no=false;const E=['pointerdown','keydown','wheel'],t=()=>{no=true;E.forEach(e=>removeEventListener(e,t,true))};
  E.forEach(e=>addEventListener(e,t,{capture:true,passive:true}));
  setTimeout(()=>{const go=!no;t();if(go&&dgOkR===R&&dv==='ok'&&wm==='auto'&&!editing&&!pmOn&&!drag&&!dgFixing)dgReview()},ms);
}
// The fixes to a specific section, each jump and each local offset, in movie order. After fixing they stay marked on the
// emblem and the overview, and "View fix" takes the video to each one to check it.
function dgFixes(R){if(!R||R.ver)return[];
  const F=[...(R.cuts||[]).map(c=>({k:'cut',a:c.from,b:c.to,v:c.jump})),...(R.loc||[]).map(x=>({k:'loc',a:x.t0,b:x.t1,v:x.d,i:x.i}))].sort((p,q)=>p.a-q.a);
  for(const k of['cut','loc']){const q=F.filter(f=>f.k===k);if(q.length>1)q.forEach((f,j)=>f.n=j+1)}return F}
// Where it is: a jump refined line by line falls in the gap between two lines; an unrefined one, in a stretch between two measured sections.
function fixAt0(f){return f.k==='cut'&&f.b-f.a<=20?f.b:f.a}
function fixTxt(f){return f.k==='cut'?msg('cutFix',f.n,f.b-f.a>20?msg('atBetween',dgMm(f.a),dgMm(f.b)):msg('atFrom',dgMm(f.b)),dgSg(f.v))
  :msg('localFix',f.n,dgSpan({t0:f.a,t1:f.b}),dgS1(f.v))}
function fixSum(F){const c=F.filter(f=>f.k==='cut').length,l=F.length-c;return[l?msg('localsN',l):'',c?msg('cutsCount',c):''].filter(Boolean).join(` ${msg('and')} `)}
function fixBtn(F){return fixSee<0||F.length<2?`<button type="button" class="gst bd" data-a="see" title="${msg('seeTitle')}">${EYE}${msg('see',F.length)}</button>`
  :`<span class="fxst"><button type="button" data-a="fprev" aria-label="${msg('prevFix')}">‹</button><span aria-live="polite">${msg('timeOf',fixSee+1,F.length)}</span><button type="button" data-a="fnext" aria-label="${msg('nextFix')}">›</button></span>`}
var fixSee=-1;
// The marks on the emblem: the bar of each local offset, lighter, and each jump, a dashed line between the bars it separates.
function fixMarks(R){const g=$('wcuts');if(!g||!vz)return;g.innerHTML='';const F=dgFixes(R);
  vz.ws.forEach((w,i)=>{w.fx=F.some(f=>f.k==='loc'&&f.i===i);w.see=false});
  F.forEach((f,k)=>{if(f.k!=='cut')return;const x=vzXAt((f.a+f.b)/2);if(x==null)return;const l=document.createElementNS('http://www.w3.org/2000/svg','line');
    l.setAttribute('class','gcut fx');l.dataset.f=k;for(const[a,v]of[['x1',x],['x2',x],['y1',8],['y2',68]])l.setAttribute(a,v);g.appendChild(l)});vzTicks()}
// Viewing a fix: the video goes to just before it and plays; the timeline centers on it; in the box, its mark lights up and the line
// below "In sync" says which one it is. The box doesn't change state: Esc or any other tap in the box turns it off.
function fixGo(k){const R=dgOkR,F=dgFixes(R);if(!F.length||dv!=='ok')return;dgTipOff(true);fixSee=(k+F.length)%F.length;const f=F[fixSee],at=fixAt0(f);
  const W=tlw.clientWidth;setZoom(W/(W>=600?16:8),at*1000,W/2);
  seek(Math.max(0,(f.k==='cut'?at-3:at-.5)*1000));if(hasVid())play();
  // In one column, if the video is out of view above, the page scrolls up to it: it's what has to be watched.
  if(matchMedia('(max-width:899px),(max-height:559px)').matches){const v=$('screen').getBoundingClientRect();if(v.bottom<40)$('screen').scrollIntoView({block:'start',behavior:dgRM()?'auto':'smooth'})}
  fixShow(F);dgLive(`${fixTxt(f)}${F.length>1?'. '+msg('timeOf',fixSee+1,F.length):''}. ${msg('compareSay')}`)}
function fixShow(F){const f=fixSee>=0?F[fixSee]:null,e=EM();
  if(vz)vz.ws.forEach((w,i)=>w.see=!!f&&f.k==='loc'&&f.i===i);vzTicks();
  if(e){e.classList.toggle('seeing',!!f);e.querySelectorAll('#wcuts .gcut').forEach(l=>l.classList.toggle('see',!!f&&+l.dataset.f===fixSee))}
  const c=$('cl');if(c&&dv==='ok'){if(f&&c._l0==null)c._l0=c.textContent;if(f)c.textContent=fixTxt(f);else if(c._l0!=null){c.textContent=c._l0;c._l0=null}}
  const b=$('fxs');if(b){const had=b.contains(document.activeElement)&&document.activeElement.dataset.a;b.innerHTML=fixBtn(F);if(had)(b.querySelector(`[data-a="${had}"]`)||b.querySelector('button'))?.focus()}
  drawTL(true);vzDrawOv()}
function fixOff(){if(fixSee<0)return;fixSee=-1;fixShow(dgFixes(dgOkR))}
// On leaving the final state: no marks.
function fixClear(){fixSee=-1;const g=$('wcuts');if(g)g.innerHTML='';const e=EM();if(e)e.classList.remove('seeing');if(vz&&vz.ws.some(w=>w.fx||w.see)){vz.ws.forEach(w=>{w.fx=false;w.see=false});vzTicks()}ovKey=''}
// fill:'backwards': during the delay, each block waits in its previous place; without it, it jumped to the new one and back.
function tlSlide(fn){
  const old=new Map([...$('trk').querySelectorAll('.cb')].map(b=>[b.dataset.i,b.getBoundingClientRect().left]));fn();
  if(dgRM())return;[...$('trk').querySelectorAll('.cb')].forEach((b,k)=>{const o=old.get(b.dataset.i);if(o==null)return;const dx=o-b.getBoundingClientRect().left;if(Math.abs(dx)<1)return;
    b.animate([{transform:`translateX(${dx}px)`},{transform:'none',boxShadow:'0 0 0 1px var(--teal),0 0 14px #45c4b855'},{transform:'none'}],{duration:1100,easing:'cubic-bezier(.34,1.3,.64,1)',delay:Math.min(k,12)*20,fill:'backwards'})});
}
// Each problem of the suggestion, in order, as a cumulative correction: f(c) is what has already been corrected at time c.
// FPS stretch (they correct more towards the end), the offset moves everything equally and each jump only fits what comes after it.
function dgStages(R,pr){
  const E0_=dgErrFn(R),out=[];
  // Local: how far each confirmed section is from the overall fix, only within its edges.
  const lo=(R.loc||[]).map(x=>{const w=vz&&vz.ws[x.i];return{t0:x.t0,t1:x.t1,dl:w&&w.e!=null?w.e-E0_(w.t0+w.W/2):0}}),
    EL=c=>{const x=lo.find(x=>c>=x.t0&&c<=x.t1);return E0_(c)+(x?x.dl:0)},E=E0_;
  if(!pr||!pr.length)return[{row:-1,f:EL}];
  if(R.kind==='lin'){const E0=E(0),F=c=>E(c)-E0;pr.forEach((x,i)=>out.push({row:i,f:x.k==='fps'?F:E}))}
  else{const r=R.r||1,F=c=>-c*(1-1/r),rest=c=>E(c)-F(c),o0=rest(R.pts[0][1]);
    const H=R.cuts.map(x=>{const j=rest(x.to)-rest(x.from);return c=>j*Math.max(0,Math.min(1,(c-x.from)/Math.max(1,x.to-x.from)))});
    const upto=n=>c=>F(c)+o0+H.slice(0,n).reduce((a,h)=>a+h(c),0);
    if(R.ver){const big=R.cuts.map((x,i)=>Math.abs(x.jump)>=DGVJ?i:-1).filter(i=>i>=0);pr.forEach((x,i)=>out.push({row:i,f:upto((big[i]??R.cuts.length-1)+1),cut:R.cuts[big[i]]}))}
    else{let nc=0;pr.forEach((x,i)=>{if(x.k==='fps')out.push({row:i,f:F});else if(x.k==='shift')out.push({row:i,f:upto(0)});else if(x.k==='cut'){nc++;out.push({row:i,f:upto(nc),cut:R.cuts[nc-1]})}else out.push({row:i,f:E})})}}
  pr.forEach((x,i)=>{if(x.k==='local'){const o=out.find(o=>o.row===i);if(o)o.f=EL}});
  out[out.length-1].f=EL;return out}
// Where a moment of the movie falls among the bars, which are evenly spaced and in order.
function vzXAt(c){if(!vz)return null;const o=vz.ws.filter(w=>w.a).sort((a,b)=>a.t0-b.t0),m=w=>w.a.x+w.a.w/2;let k=o.findIndex(w=>w.t0+w.W/2>c);if(k<0)k=o.length;
  const a=o[k-1],b=o[k];return a&&b?(m(a)+m(b))/2:a?m(a)+3:b?m(b)-3:null}
let dgFixing=false,dgHi=-1;
async function dgApply(){
  const R=dgRes;if(!R||dv!=='res'||dgFixing)return;clipStop();const P=dgTf(R),det=dgView?dgView.det:'';
  tlSlide(()=>setTf(P,''));
  dgApplied=tf;dgHi=hist.length;dgFor={wav,doc,vf:vfile};
  if(vz&&!dgRM()){dgFixing=true;$('pbox').classList.add('fixing');const pre=vz.ws.map(w=>w.st),rows=[...$('fz').querySelectorAll('.pr')],cut=$('gcut');
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    try{for(const st of dgStages(R,dgView&&dgView.pr)){
      rows.forEach((r,i)=>r.classList.toggle('now',i===st.row));
      if(st.cut&&cut){const x=vzXAt((st.cut.from+st.cut.to)/2);if(x!=null){cut.setAttribute('x1',x);cut.setAttribute('x2',x);cut.classList.add('on');await wait(330)}}
      vzOffs(w=>w.e-st.f(w.t0+w.W/2));
      vz.ws.forEach(w=>{if(w.st&&w.st!=='no'&&w.e!=null)w.st=Math.abs(w.e-st.f(w.t0+w.W/2))>=DGT?'off':'ok'});vzTicks();
      await wait(520);if(cut)cut.classList.remove('on');if(st.row>=0&&rows[st.row])rows[st.row].classList.replace('now','done')}}
    finally{dgFixing=false;$('pbox').classList.remove('fixing')}
    if(dv!=='res'||dgApplied!==tf)return;
    vz.ws.forEach((w,i)=>w.st=pre[i]);dgSuccess(true,R,det);vzOffs(()=>0);return}
  dgSuccess(true,R,det);vzOffs(()=>0);
}
function dgUndo(){if(dgFixing)return;clipStop();tlSlide(()=>{undo();fut=[]});dgApplied=null;if(dgView){dgRes=dgView.R;if(vz&&vz.pre){vz.hold=0;vz.ws.forEach((w,i)=>{if(vz.pre[i]!=null)w.st=vz.pre[i]});vzTicks()}EM().classList.remove('merge');dgResult(dgView.R)}else dgHide()}
// Listening to before and after: a few seconds around a measured line, with the current or the suggested timing.
let clipT=0,clipTf=null;
function clipStop(){if(clipTf){tf=clipTf;clipTf=null;render()}clearTimeout(clipT);clipT=0;if(hasVid()&&!vid.paused)pause();document.querySelectorAll('.sgc [aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'))}
function clip(after,btn){
  if(!hasVid())return;clipStop();const R=dgView?.R;if(!R)return;
  if(btn&&btn.hasAttribute('aria-pressed'))btn.setAttribute('aria-pressed','true');
  if(after){clipTf=tf;tf=dgTf(R);render()}
  const a=adjusted(),mid=a.length>>1,c=a.slice(mid).find(x=>x.e-x.s>1200)||a[mid];
  seek(Math.max(0,c.s-1500));play();clipT=setTimeout(clipStop,Math.min(6500,c.e-c.s+3000));
}
$('dgGo').addEventListener('click',dgGo);
$('dgv').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.p){clip(b.dataset.p==='1',b);return}
  const a=b.dataset.a;
  if(a==='fix')dgApply();
  else if(a==='rev')dgReview();
  else if(a==='see')fixGo(fixSee<0?0:fixSee);
  else if(a==='fprev'||a==='fnext')fixGo(fixSee+(a==='fnext'?1:-1));
  else if(a==='close'){dgClose()}
  else if(a==='hand'){dgHide()}
  else if(a==='dl'){$('save').click()}
  else if(a==='check'){const x=adjusted(),c=x[x.length>>1];seek(Math.max(0,c.s-1500));play()}
  else if(a==='mark'){dgHide();say(msg('byHandHint'))}
  else if(a==='anyway'){dgForced=true;dv='';dgGo()}
  else if(a==='chv'){dgForced=false;dv='';dgFor=null;unloadVideo();render();$('fvid').click()}
  else if(a==='sample')trySample();
  else if(a==='diag'){dgGo()}
  else if(a==='det'){const l=$('dgDet'),x=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',String(!x));l.hidden=x}
});
$('ph').querySelector('.phv').insertAdjacentHTML('beforeend',ICV);$('ph').querySelector('.phs').insertAdjacentHTML('beforeend',ICS);
$('ph').addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(b)$(b.dataset.pick==='v'?'fvid':'fsub').click()});
$('dfiles').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.pick){$(b.dataset.pick==='v'?'fvid':'fsub').click();return}
  if(b.dataset.rm==='v'){dgForced=false;dgDrop();dgFor=null;unloadVideo();render();dgLive(msg('videoRemoved'));$('chv')?.querySelector('.pick')?.focus()}
  if(b.dataset.rm==='s'){const k=unsaved()?snapAll():null;dgForced=false;dgDrop();dgFor=null;unloadSubs();render();if(!k)dgLive(msg('subsRemoved'));$('chs')?.querySelector('.pick')?.focus();if(k)lostWarn(k,()=>msg('subsRemovedLost'))}
});
// Dragging over: the matching slot lights up.
let dragN=0;
function dragKind(e){const it=[...(e.dataTransfer?.items||[])].filter(i=>i.kind==='file');if(!it.length)return'';const ty=it.map(i=>i.type);return ty.every(t=>t.startsWith('video/'))?'v':ty.some(t=>t.startsWith('video/'))?'vs':'vs'}
function dragHot(k){$('screen').classList.toggle('dv',!!k&&k.includes('v'));$('screen').classList.toggle('ds',!!k&&k.includes('s'));['v','s'].forEach(x=>$('ch'+x)?.classList.toggle('hot',!!k&&k.includes(x)));const m=EM();if(m){m.classList.toggle('dv',!!k&&k.includes('v'));m.classList.toggle('ds',!!k&&k.includes('s'))}}
addEventListener('dragenter',e=>{dragN++;dragHot(dragKind(e))});
addEventListener('dragleave',()=>{if(--dragN<=0){dragN=0;dragHot('')}});
addEventListener('drop',()=>{dragN=0;dragHot('')});

// While analyzing: the needle sweeps the bars (one per measured section), each bar lights up when measured and the pill follows the measured offset.
// The movie overview marks the sections being listened to. It follows the real progress of each section, with no timers.
let vz=null,vzRaf=0;
const vzRM=dgRM;
const vzE=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
// While analyzing, it redraws at about 12 frames per second: that leaves more time to decode the audio.
let vzLast=0;
function vzKick(){if(!vzRaf)vzRaf=requestAnimationFrame(vzStep)}
// The spring of the bars and the pill's motion advance one step per 1/60 s elapsed, so they move at the same speed as at
// 60 frames per second, just with fewer frames. When an analysis stops or starts
// the count is reset, so the first frame takes a single step.
function vzStep(t){if(dv==='work'&&t-vzLast<80){vzRaf=requestAnimationFrame(vzStep);return}const n=vzLast?Math.min(8,Math.max(1,Math.round((t-vzLast)/(1000/60)))):1;vzLast=t;vzLoop(n)}
function vzLoop(n=1){vzRaf=0;vzDrawOv();for(let k=0;k<n;k++){vzSpring();vzPill()}if(vz&&vzBusy())vzRaf=requestAnimationFrame(vzStep);else vzLast=0}
function vzBusy(){const t=performance.now();return vz.mv||(vz.intro&&(!vz.intro.done||t-vz.intro.at<vz.ws.length*90+400))||(dv==='work'&&!vz.end)||vz.cur>=0||vz.ws.some(w=>w.t&&t-w.t<400)||(vz.done&&t-vz.done<1400)||t-vz.t<400}
function vzStart(D){
  vzLast=0;
  vz={D,ws:[],cur:-1,src:0,t:performance.now()};
  const ib=EM()&&!vzRM()?[...$('bgp').querySelectorAll('.b')].map(r=>{const m=getComputedStyle(r).transform.match(/matrix\(([^)]+)\)/),sy=m?+m[1].split(',')[3]:1,h=+r.getAttribute('height')*sy;
    return{r,i:+r.dataset.i,x:+r.getAttribute('x'),w:6,h,vx:0,vh:0,op:+getComputedStyle(r).opacity||1,tx:+r.getAttribute('x'),th:h,top:1}}):[];
  if(!ib.length){emb();$('bgp').innerHTML=''}
  dvSet('work');dvKey='';embAs('work');EM().classList.add('wbs');pill(0,.35);
  // From idle to diagnosis without a break: the bars flatten into dots and gather into the first 6 sections, which wait as dots until measured.
  if(ib.length){ib.forEach(b=>{b.r.style.animation='none';b.r.style.transform='none';b.r.setAttribute('class','b v')});vz.intro={t:performance.now(),ib}}
  zones(`<div class="hint">${msg('analyzing')}</div>`,'');
  dgFor={wav,doc,vf:vfile};dgNote=null;dgLive(msg('analyzing'));vzKick();
}
// The pill looks for the median of what has been measured and only settles at the end; it doesn't shake while analyzing.
function vzPill(){const g=$('pg');if(!g||!vz||vz.end)return;const m=vz.ws.filter(w=>w.st).length,p=m/vz.ws.length,now=performance.now();
  const tg=vz.est!=null?dxOf(vz.est):0,amp=vzRM()||dv==='work'?0:(1-p)*Math.min(7,2+(vz.sp||0)*14);
  vz.px=vz.px==null?0:vz.px+(tg-vz.px)*(vzRM()?1:.07);
  g.style.transition='opacity .5s';g.style.transform=`translateX(${(vz.px+amp*Math.sin(now/380)+amp*.4*Math.sin(now/170)).toFixed(2)}px)`;g.style.opacity=(.35+.4*p).toFixed(2)}
// The emblem's bars are the sections, in movie order and evenly spaced.
// A new one sprouts in its gap from the line while its neighbors make room; each one has the color of its state.
function vzTicks(dl){const g=$('wbg');if(!g||!vz)return;
  const ord=vz.ws.map((w,i)=>i).sort((a,b)=>vz.ws[a].t0-vz.ws[b].t0),n=ord.length,slot=172/Math.max(n,6),bw=Math.max(2.2,Math.min(6,slot*.55)),RM=vzRM();
  const have=new Map([...g.children].map(r=>[+r.dataset.w,r]));
  ord.forEach((i,k)=>{const w=vz.ws[i],a=w.a||(w.a={x:14+slot*(k+.5)-bw/2,w:bw,h:vz.intro&&!vz.intro.done?VZ_DOT:0,vx:0,vh:0,vw:0});a.tx=14+slot*(k+.5)-bw/2;a.tw=bw;
    let r=have.get(i);if(!r){r=document.createElementNS('http://www.w3.org/2000/svg','rect');r.dataset.w=i;g.appendChild(r)}
    const c='wb '+(w.st||(vz.cur===i?'cur':'p'))+(w.fx&&w.st==='ok'?' fx':'')+(w.see?' see':'');if(r.getAttribute('class')!==c){r.style.transitionDelay=dl?dl(k)+'ms':'0ms';r.setAttribute('class',c)}});
  vzSpring();
}
const VZ_HAND=1050,VZ_DOT=5;
function vzIntro(){const I=vz.intro;if(!I||I.done)return false;const el=performance.now()-I.t,g=$('wbg'),first=g?g.children.length>=Math.min(6,vz.ws.length)&&vz.ws.length>0:false;let mv=false;
  I.ib.forEach(b=>{if(el>b.i*25)b.th=VZ_DOT;if(el>520){const k=b.i>>1,slot=172/6,x=14+slot*(k+.5)-3;b.tx=x;b.top=b.i%2?0:1}
    for(const k of['x','h']){b['v'+k]=b['v'+k]*.62+(b['t'+k]-b[k])*.16;b[k]+=b['v'+k];if(Math.abs(b['t'+k]-b[k])>.05)mv=true}
    b.op+=(b.top-b.op)*.12;b.r.setAttribute('x',b.x.toFixed(2));b.r.setAttribute('y',(38-b.h/2).toFixed(2));b.r.setAttribute('height',Math.max(0,b.h).toFixed(2));b.r.setAttribute('rx',Math.max(0,Math.min(3,b.h/2)).toFixed(2));b.r.style.opacity=b.op.toFixed(3)});
  if(el>VZ_HAND&&first){I.ib.forEach(b=>b.r.remove());I.done=true;I.at=performance.now();$('bgp').innerHTML='';return true}
  return true}
// During the entrance the sections aren't visible yet: the dots are the idle bars.
function vzHold(w,k){const I=vz.intro;return I&&!I.done?0:null}
function vzSpring(){const g=$('wbg');if(!g||!vz)return false;const RM=vzRM();let mv=vzIntro();
  const ordK=new Map(vz.ws.map((w,i)=>i).sort((a,b)=>vz.ws[a].t0-vz.ws[b].t0).map((i,k)=>[i,k]));
  for(const r of g.children){const w=vz.ws[+r.dataset.w],a=w&&w.a;if(!a)continue;
    const hd=vzHold(w,ordK.get(+r.dataset.w));if(hd===0){r.style.opacity=0;continue}r.style.opacity='';if(hd===VZ_DOT&&!a.seed){a.h=VZ_DOT;a.vh=0;a.seed=1}
    for(const[k,t]of[['x',a.tx],['w',a.tw],['h',hd!=null?hd:w.st?(w.h||(w.h=vzH(w)))*(w.st==='no'?.45:1):VZ_DOT],['d',a.td||0]]){if(a[k]==null){a[k]=t;a['v'+k]=0}if(RM){a[k]=t;continue}a['v'+k]=a['v'+k]*.62+(t-a[k])*.16;a[k]+=a['v'+k];if(Math.abs(t-a[k])>.05||Math.abs(a['v'+k])>.05)mv=true}
    // A shifted bar reveals its gap: where it should be.
    vzGhost(r,a);
    r.setAttribute('x',(a.x+a.d).toFixed(2));r.setAttribute('width',Math.max(0,a.w).toFixed(2));r.setAttribute('y',(38-a.h/2).toFixed(2));r.setAttribute('height',Math.max(0,a.h).toFixed(2));r.setAttribute('rx',Math.max(0,a.w/2).toFixed(2))}
  vz.mv=mv;return mv}
function vzGhost(r,a){const G=$('wgh');if(!G)return;let g=r._gh;const op=r.classList.contains('off')?Math.min(1,Math.abs(a.d)/1.2)*.8:0;
  if(!g){if(op<.02)return;g=r._gh=document.createElementNS('http://www.w3.org/2000/svg','rect');g.setAttribute('class','wgh');G.appendChild(g)}
  g.setAttribute('x',a.x.toFixed(2));g.setAttribute('width',Math.max(0,a.w).toFixed(2));g.setAttribute('y',(38-a.h/2).toFixed(2));g.setAttribute('height',Math.max(0,a.h).toFixed(2));g.setAttribute('rx',Math.max(0,a.w/2).toFixed(2));g.style.opacity=op.toFixed(2)}
// How far a bar shifts for its offset: the larger the offset the farther, without stepping on its neighbors.
function vzDX(e){if(!vz)return 0;const sl=172/Math.max(vz.ws.length,6);return Math.max(-sl/3,Math.min(sl/3,e*2.4))}
function vzOffs(f){if(!vz)return;for(const w of vz.ws){if(!w.a)continue;w.a.td=w.st&&w.st!=='no'&&w.e!=null?vzDX(f(w)):0}vzKick()}
// A bar's height shows how much dialogue its section has: fixed, so it doesn't jump when reordered.
function vzH(w){let on=0;const a=w.t0*1000,b=(w.t0+w.W)*1000;for(const c of doc.cues){if(c.e<a)continue;if(c.s>b)break;on+=Math.min(b,c.e)-Math.max(a,c.s)}return 14+Math.round(Math.min(1,on/(b-a)/.7)*30)}
// Sections the analysis keeps adding, in batches; each one, a mark.
function vzAdd(t0,W){vz.ws.push({t0,W,st:'',d:[null,null],ok:[false,false],t:0,b:0});return vz.ws.length-1}
function vzPlanned(list){if(!vz)return;for(const p of list)if(vzFind(p.t0,p.W)<0)vzAdd(p.t0,p.W);vzTicks();vzKick()}
const vzFind=(t0,W)=>vz?vz.ws.findIndex(w=>!w.st&&Math.abs(w.t0-t0)<1e-6&&Math.abs(w.W-W)<1e-6):-1;
function vzBegin(t0,W){if(!vz)return;let i=vzFind(t0,W);if(i<0)i=vzAdd(t0,W);{vz.cur=i;vz.ws[i].b=performance.now();vzTicks();vzKick()}}
function vzWin(t0,W,rs,outs){
  const i=vzFind(t0,W);let k=rs.findIndex(r=>Math.abs(r-1)<1e-9);if(k<0)k=0;if(i<0)return;
  const w=vz.ws[i];outs.forEach((o,j)=>{const m=o[k];w.d[j]=m?m.b:null;w.ok[j]=!!(m&&m.ok)});
  const j=w.ok[0]?0:1;w.e=w.ok[j]&&w.d[j]!=null?-w.d[j]:null;
  w.st=w.e==null?'no':Math.abs(w.e)>=DGT?'off':'ok';w.t=performance.now();vz.cur=-1;
  if(w.e!=null){w.e=-w.d[j];const es=vz.ws.filter(x=>x.e!=null).map(x=>x.e);vz.est=dgMed(es);vz.sp=es.length>1?dgMed(es.map(x=>Math.abs(x-vz.est))):1;vz.fig=dgS1(-vz.est)}
  vzTicks();vzKick();
}
async function vzEnd(R){
  if(!vz)return;vz.cur=-1;vz.src=R.src||0;vz.end=1;const pg=$('pg');if(pg)pg.style.transition='';
  // A section with a weak peak doesn't decide by itself: it takes the fix's verdict at its position.
  const ef=R.kind==='lin'||R.kind==='pw'?dgErrFn(R):null;
  // If rate 1 won over another, the refinement measurements on screen belong to the discarded fit: they are removed.
  if(R.r1&&R.okw&&vz.ws.length>R.okw.length){vz.ws.length=R.okw.length;const g=$('wbg');if(g)for(const r of[...g.children])if(+r.dataset.w>=R.okw.length){if(r._gh)r._gh.remove();r.remove()}}
  vz.ws.forEach((w,i)=>{if(!w.st)return;const k=R.okw&&i<R.okw.length?R.okw[i]:w.ok[vz.src];if(k&&R.we&&R.we[i]!=null)w.e=R.we[i];const soft=R.sf&&R.sf[i],ev=soft&&ef?ef(w.t0+w.W/2):w.e;w.st=!k||w.e==null?'no':Math.abs(ev)>=DGT&&(!soft||ef)?'off':'ok';
    // A refinement measurement that doesn't match the fit was discarded: it says nothing about the section.
    if(w.st&&w.st!=='no'&&R.okw&&i>=R.okw.length&&ef&&Math.abs(w.e-ef(w.t0+w.W/2))>1)w.st='no'});
  vzTicks();
  vzKick();if(!vzRM())await new Promise(r=>setTimeout(r,360));
}
function vzCol(){const c=getComputedStyle(document.documentElement),g=k=>c.getPropertyValue(k).trim();return{teal:g('--teal'),ink:g('--ink'),mute:g('--mute'),line:g('--line')}}
function vzCanvas(cv){const dpr=devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);return[g,w,h]}
function vzDrawOv(){
  const cv=$('ovd');const[g,w,h]=vzCanvas(cv);if(!vz)return;const C=vzCol(),RM=vzRM(),now=performance.now(),X=t=>t/vz.D*w,a0=RM?1:vzE((now-vz.t)/300);
  if(!vz.done){g.globalAlpha=.55*a0;g.fillStyle='#060507';g.fillRect(0,0,w,h);g.globalAlpha=1}
  vz.ws.forEach((W_,i)=>{
    const x0=Math.round(X(W_.t0))+.5,bw=Math.max(2,Math.round(X(W_.t0+W_.W))-.5-x0);
    if(!W_.st){g.globalAlpha=.55*a0;g.strokeStyle=C.mute;g.strokeRect(x0,2.5,bw,h-5);g.globalAlpha=1;
      if(i===vz.cur){const p=RM?1:1-Math.exp(-(now-W_.b)/350);g.globalAlpha=.28;g.fillStyle=C.teal;g.fillRect(x0,3,bw*p,h-6);g.globalAlpha=1;g.fillRect(x0+bw*p-1,2,1.5,h-4)}return}
    if(W_.st==='no'){g.setLineDash([2,2]);g.globalAlpha=.5;g.strokeStyle=C.mute;g.strokeRect(x0,2.5,bw,h-5);g.setLineDash([]);g.globalAlpha=1;return}
    const u=RM?1:vzE((now-W_.t)/260);let lift=0;if(vz.done&&!RM){const d=(now-vz.done-i*45)/320;if(d>0&&d<1)lift=Math.sin(d*Math.PI)}
    g.globalAlpha=.35+.2*u+.4*lift;g.fillStyle=C.teal;g.fillRect(x0,3,bw,h-6);g.globalAlpha=1;g.strokeStyle=C.teal;g.strokeRect(x0,2.5,bw,h-5);
  });
  // After fixing, each fix where it happens: the jump, a dashed line; the local offset, a bracket over its stretch.
  if(dv==='ok'&&dgOkMoved)dgFixes(dgOkR).forEach((f,k)=>{g.globalAlpha=fixSee<0?.9:k===fixSee?1:.35;g.strokeStyle=g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--tl').trim();g.lineWidth=1.5;
    if(f.k==='cut'){const x=Math.round(X(fixAt0(f)))+.5;g.setLineDash([2,2]);g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();g.setLineDash([])}
    else{const x0=X(f.a),x1=Math.max(x0+3,X(f.b));g.beginPath();g.moveTo(x0+.75,5);g.lineTo(x0+.75,1);g.lineTo(x1-.75,1);g.lineTo(x1-.75,5);g.stroke()}
    g.globalAlpha=1;g.lineWidth=1});
}
new ResizeObserver(()=>vzDrawOv()).observe($('ovd'));

