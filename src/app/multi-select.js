// ---- Selecting several, on touch: a long press opens it; while it's on, a tap adds or removes; "Done" closes it ----
var selMode=false;
function smOn(){if(selMode)return;selMode=true;document.body.classList.add('sm');say(msg('selectSeveral'))}
function smOff(){if(!selMode)return;selMode=false;document.body.classList.remove('sm');scopeHook()}
// On touch the selection is one contiguous range: tapping outside extends it to there; tapping an end removes it; tapping one in the middle leaves the range up to it.
function smTap(c){
  if(!selMode||lastPt==='mouse'||!c)return false;
  const P=picked(),I=x=>doc.cues.indexOf(x);let K;
  if(!P.length)K=[c];
  else if(!P.includes(c)){const lo=Math.min(I(P[0]),I(c)),hi=Math.max(I(P[P.length-1]),I(c));K=doc.cues.slice(lo,hi+1)}
  else{const i=P.indexOf(c);K=i===0?P.slice(1):i===P.length-1?P.slice(0,-1):P.slice(0,i+1)}
  setPick(new Set(K),K[K.length-1],K[0]);if(sel)seek(cS(sel)+1);render();
  try{navigator.vibrate?.(10)}catch(_){}
  const Q=picked();tLive(!Q.length?msg('noneSelected'):Q.length>1?msg('nSelected',pkName(Q),Q.length):msg('oneSelected',pkName(Q)));
  if(!Q.length)smOff();
  return true}
// Deleting the range, "All" or "From here", Esc and "Done" close the mode.
{const d0=delSel;delSel=function(){d0.apply(this,arguments);smOff()};const s0=pickScope;pickScope=function(v){smOff();s0.apply(this,arguments)}}
$('smDone').addEventListener('click',()=>{smOff();tLive(msg('done'))});
addEventListener('keydown',e=>{if(e.key==='Escape')smOff()},true);
// Where the row goes and whether it shows. On window resize, only this: on phones it also fires while scrolling, and the page must not move.
// On desktop, only in Manual or when selecting several: otherwise the overview takes its place. In the phone row, always, so
// the timeline doesn't jump when the mode changes.
function scShow(){scPlace();const s=$('scrow'),n=doc.cues.length,h0=s.hidden;s.hidden=!n||(scDesk.matches&&!selMode&&(editing||tabNow()!=='man'));
  if(h0!==s.hidden){ovKey='';if(n)requestAnimationFrame(()=>drawTL(true))}}
// After every change of selection or mode: where the selector goes, what it says outside Manual, and the number on its button.
function scopeHook(){scShow();const s=$('scrow'),man=tabNow()==='man'&&!editing,P=picked();
  s.classList.toggle('nomv',!man);
  if(!man)$('mvt').innerHTML=P.length?`${msg('willMove',P.length)} <b>${P.length>1?pkName(P)+' ('+P.length+')':pkName(P)}</b>`:msg('pickToMove');
  sbClear();if(selMode&&!P.length)smOff();s.classList.toggle('sm',selMode);
  const m=movSet();$('scope').querySelectorAll('[data-sc]').forEach(b=>{if(b.getAttribute('aria-checked')==='true'&&m)b.dataset.n=m.P.length;else delete b.dataset.n})}
i18nDom();
start();
