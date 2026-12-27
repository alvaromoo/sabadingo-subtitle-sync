// ---- Movie view ----
// The editor's own full screen, with the pm class: just the video and the synced subtitles, with controls that hide by themselves.
// Entered with the button next to full screen, or with P.
var pmDrag=false,pmOn=false,pmHide=0,pmFrom=false,pmAb=false,pmMouse=true,pmTab=false;
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
async function pmEnter(){
  if(!hasVid()){say(msg('watchNeedsVideo'),true);return}
  const w=$('work');pmFrom=!!fsEl();
  if(!fsEl()){
    const rq=w.requestFullscreen||w.webkitRequestFullscreen;let ok=false;
    if(rq){try{await rq.call(w);ok=true}catch(e){}}
    // Where full screen isn't allowed (inside a frame, for example), the movie fills the window; on iPhone, the system player with the track.
    if(!ok&&!rq&&vid.webkitEnterFullscreen){nativeFs();return}
  }
  pmOn=true;w.classList.add('film');pmAb=abOrig;if(abOrig)abSet(false);pmUI();pmWake();pmBright(true);$('pmPlay').focus({preventScroll:true});dispatchEvent(new Event('resize'));
}
// Leaving goes back to how things were: the "Original" view if it was on, and focus on the button used to enter.
// When leaving full screen too, the class is removed once the browser has left it, so the editor doesn't flash at full size.
// Leaving pauses the movie. With "Editor" or P (work), the subtitle on screen, or the last one shown, is also selected so it can be fixed.
function pmLeave(toEditor,work){$('pmTip').hidden=true;pmDrag=false;
  if(!pmOn)return;pause();
  if(work&&doc.cues.length){const a=adjusted();let i=a.findIndex(c=>now>=c.s&&now<c.e);if(i<0)for(let j=a.length-1;j>=0;j--)if(a[j].s<=now){i=j;break}if(i>=0){sel=doc.cues[i];render()}}
  pmOn=false;$('pmo').hidden=true;$('pmAa').setAttribute('aria-expanded','false');clearTimeout(pmHide);const w=$('work');
  const done=()=>{w.classList.remove('film','filmui');if(pmAb)abSet(true);pmAb=false;dispatchEvent(new Event('resize'));$('bPm').focus({preventScroll:true});requestAnimationFrame(()=>setZoom(pps,now,$('tlw').clientWidth/2))};
  if(!toEditor&&fsEl()){const r=(document.exitFullscreen||document.webkitExitFullscreen).call(document);if(r&&r.then)r.then(done,done);else done()}else done();
}
const pmFmt=ms=>{ms=Math.max(0,ms);const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;return (h?h+':'+pad(m):m)+':'+pad(s)};
function pmUI(){
  if(!pmOn)return;const on=mode!=='stop',d=dur();
  $('pmPlay').innerHTML=`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="${on?ICON.pause:ICON.play}"/></svg>`;
  $('pmPlay').setAttribute('aria-label',msg(on?'pause':'play'));
  if(!pmDrag)$('pmSeek').value=d?Math.round(now/d*1000):0;
  $('pmSeek').setAttribute('aria-valuetext',msg('timeOf',pmFmt(now),pmFmt(d)));
  $('pmT').textContent=`${pmFmt(now)} / ${pmFmt(d)}`;
  $('pmMute').innerHTML=$('bMute').innerHTML;$('pmMute').setAttribute('aria-pressed',vid.muted);$('pmMute').setAttribute('aria-label',$('bMute').getAttribute('aria-label'));
  // "Editor" goes back to where you were, like P; the corners exit both full screen and the movie. Without full screen there are no corners: "Editor" is enough.
  const fs=!!fsEl();$('pmEd').title=msg('backToEditor');$('pmX').title=msg('exitFilmTitle');$('pmX').hidden=!fs;
  $('pmX').innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M5 16h3v3h2v-5H5zm3-8H5v2h5V5H8zm6 11h2v-3h3v-2h-5zm2-11V5h-2v5h5V8z"/></svg>`;
}
// The controls show on mouse move or tap, and hide after 2.5 s if the movie is playing; while paused they stay.
// With a mouse, the bar stays while the pointer is over it; with a keyboard, while visible focus is in it. On touch, only time counts.
const pmHold=()=>!$('pmo').hidden||(pmMouse&&$('pmb').matches(':hover'))||(pmTab&&$('pmb').contains(document.activeElement));
function pmWake(){if(!pmOn)return;$('work').classList.add('filmui');clearTimeout(pmHide);if(mode!=='stop')pmHide=setTimeout(function h(){if(!pmOn)return;if(pmHold()){pmHide=setTimeout(h,2500);return}$('work').classList.remove('filmui')},2500)}
$('screen').addEventListener('pointerdown',e=>{pmMouse=e.pointerType==='mouse'},true);
$('pmb').addEventListener('focusin',()=>pmWake());
// Only tabbing through the bar keeps it visible; after entering with P and pressing Space, it hides as usual.
addEventListener('keydown',e=>{if(pmOn)pmTab=e.key==='Tab'},true);addEventListener('pointerdown',()=>{pmTab=false},true);
for(const ev of['timeupdate','play','pause','volumechange'])vid.addEventListener(ev,()=>{pmUI();if(ev!=='timeupdate')pmWake()});
$('screen').addEventListener('pointermove',e=>{if(pmOn&&e.pointerType==='mouse')pmWake()});
// Double-click exits without its two clicks having moved the movie: the first one records where and how it was.
let pmClk=null;
$('screen').addEventListener('click',e=>{if(!pmOn||e.target.closest('#pmb,#pmo'))return;if(e.detail===1)pmClk={t:now,on:mode!=='stop'};if(!$('pmo').hidden){$('pmo').hidden=true;$('pmAa').setAttribute('aria-expanded','false');return}// With a finger, a tap shows or hides the bar, as in mobile players; with a mouse, a click plays or pauses.
  if(!pmMouse){if($('work').classList.contains('filmui')){clearTimeout(pmHide);$('work').classList.remove('filmui')}else pmWake();return}toggle();pmWake()});
$('screen').addEventListener('dblclick',e=>{if(!pmOn||!pmMouse||e.target.closest('#pmb,#pmo'))return;if(pmClk){const c=pmClk;pmClk=null;if(c.on)play(1);else pause();seek(c.t)}pmLeave()});
$('pmPlay').addEventListener('click',()=>{toggle();pmWake()});
$('pmPrev').addEventListener('click',()=>{jumpSub(-1);pmUI();pmWake()});$('pmNext').addEventListener('click',()=>{jumpSub(1);pmUI();pmWake()});
$('pmSeek').addEventListener('input',e=>{seek(+e.target.value/1000*dur());if(pmDrag)pmTipAt(+e.target.value/1000);pmUI();pmWake()});
// Hovering or dragging the seek bar shows a bubble with the time at that point and the line spoken there.
const pmAt=e=>{const r=$('pmSeek').getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-r.left-8)/(r.width-16)))};
function pmTipAt(f){const r=$('pmSeek').getBoundingClientRect(),pr=$('pmb').getBoundingClientRect(),t=f*dur(),c=(abProp()?abPrev():adjusted()).find(c=>t>=c.s&&t<c.e),tp=$('pmTip');
  tp.innerHTML=`<b>${pmFmt(t)}</b>${c?' · '+esc(clean(c.text)):''}`;tp.hidden=false;const x=r.left+8+f*(r.width-16)-pr.left,h=tp.offsetWidth/2;tp.style.left=Math.min(pr.width-8-h,Math.max(8+h,x))+'px'}
$('pmSeek').addEventListener('pointerdown',()=>{pmDrag=true});
addEventListener('pointerup',()=>{if(!pmDrag)return;pmDrag=false;if(!$('pmSeek').matches(':hover'))$('pmTip').hidden=true;pmUI()});
addEventListener('pointercancel',()=>{pmDrag=false;$('pmTip').hidden=true});
$('pmSeek').addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!pmDrag)pmTipAt(pmAt(e))});
$('pmSeek').addEventListener('pointerleave',()=>{if(!pmDrag)$('pmTip').hidden=true});
// If the mouse leaves the window, the bar goes away at once.
document.documentElement.addEventListener('mouseleave',()=>{if(pmOn&&mode!=='stop'&&$('pmo').hidden&&!pmTab){clearTimeout(pmHide);$('work').classList.remove('filmui')}});
$('pmMute').addEventListener('click',()=>{vid.muted=!vid.muted;muteUI();pmUI()});
$('pmEd').addEventListener('click',()=>pmLeave(pmFrom,true));
$('pmX').addEventListener('click',()=>pmLeave());
$('bPm').addEventListener('click',()=>pmEnter());
for(const ev of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,()=>{if(!fsEl()&&pmOn)pmLeave(true)});

// The "Aa" menu: each option is saved in the browser. "Auto" puts a box behind the subtitle only when the picture below is bright.
const PMO={f:['styleFont',[['inter','Inter','Inter,system-ui,sans-serif'],['verdana','Verdana','Verdana,Geneva,sans-serif'],['georgia','Georgia','Georgia,"Times New Roman",serif'],['narrow','fontNarrow','"Arial Narrow","Roboto Condensed","Helvetica Neue",sans-serif-condensed,sans-serif']]],
  s:['styleSize',[['.8','sizeSmall'],['1','sizeNormal'],['1.25','sizeLarge'],['1.5','sizeHuge']]],
  bg:['styleBackground',[['auto','bgAuto'],['shadow','bgShadow'],['outline','bgOutline'],['box','bgBox'],['solid','bgSolid']]],
  c:['styleColor',[['white','colorWhite'],['yellow','colorYellow']]],
  p:['stylePosition',[['bottom','posBottom'],['top','posTop']]]};
let pmSt={f:'inter',s:'1',bg:'auto',c:'white',p:'bottom'};try{Object.assign(pmSt,JSON.parse(localStorage.getItem('ssFilmStyle')||'{}'))}catch(e){}
function pmApply(){const w=$('work');const f=PMO.f[1].find(o=>o[0]===pmSt.f);w.style.setProperty('--pmf',f?f[2]:'inherit');w.style.setProperty('--pms',pmSt.s);w.dataset.pmbg=pmSt.bg;w.dataset.pmc=pmSt.c;w.dataset.pmp=pmSt.p;
  $('pmo').innerHTML=Object.entries(PMO).map(([k,[t,os]])=>`<div><b>${msg(t)}</b><div class="seg">${os.map(o=>`<button type="button" data-pk="${k}" data-pv="${o[0]}" aria-pressed="${pmSt[k]===o[0]}"${k==='f'?` style="font-family:${esc(o[2])}"`:''}>${msg(o[1])}</button>`).join('')}</div></div>`).join('');
  pmBright(true)}
$('pmo').addEventListener('click',e=>{const b=e.target.closest('[data-pk]');if(!b)return;e.stopPropagation();pmSt[b.dataset.pk]=b.dataset.pv;try{localStorage.setItem('ssFilmStyle',JSON.stringify(pmSt))}catch(e){}const k=b.dataset.pk;pmApply();$('pmo').querySelector(`[data-pk="${k}"][data-pv="${b.dataset.pv}"]`)?.focus()});
$('pmo').addEventListener('pointerdown',e=>e.stopPropagation());
$('pmAa').addEventListener('click',e=>{e.stopPropagation();const o=$('pmo'),on=o.hidden;o.hidden=!on;$('pmAa').setAttribute('aria-expanded',on);pmWake()});
// Measures the brightness of the strip where the subtitle goes, on a 48×12 thumbnail, at most 4 times per second.
const pmCv=document.createElement('canvas');pmCv.width=48;pmCv.height=12;let pmLuma=0;
function pmBright(force){if(!pmOn||pmSt.bg!=='auto'||!vid.videoWidth)return $('work').classList.remove('pmbright');const t=performance.now();if(!force&&t-pmLuma<250)return;pmLuma=t;
  try{const g=pmCv.getContext('2d',{willReadFrequently:true}),vw=vid.videoWidth,vh=vid.videoHeight,top=pmSt.p==='top';g.drawImage(vid,vw*.15,top?vh*.04:vh*.72,vw*.7,vh*.22,0,0,48,12);
    const d=g.getImageData(0,0,48,12).data;let n=0;for(let i=0;i<d.length;i+=4)if(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]>170)n++;
    $('work').classList.toggle('pmbright',n/(d.length/4)>.18)}catch(e){}}
vid.addEventListener('timeupdate',()=>pmBright());vid.addEventListener('seeked',()=>pmBright(true));
pmApply();

function fsUI(){const on=!!fsEl();$('bFs').setAttribute('aria-pressed',on);$('bFs').setAttribute('aria-label',msg(on?'exitFullscreen':'fullscreen'));$('bFs').title=msg(on?'exitFullscreenTitle':'fullscreenTitle');$('bFs').querySelector('path').setAttribute('d',on?'M5 16h3v3h2v-5H5zm3-8H5v2h5V5H8zm6 11h2v-3h3v-2h-5zm2-11V5h-2v5h5V8z':'M7 14H5v5h5v-2H7zm-2-4h2V7h3V5H5zm12 7h-3v2h5v-5h-2zM14 5v2h3v3h2V5z')}
for(const ev of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,fsUI);

function seek(ms){now=Math.max(0,ms);if(hasVid())vid.currentTime=now/1000;paintNow(true)}

