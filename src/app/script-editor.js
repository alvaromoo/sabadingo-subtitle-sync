// ---- Subtitle list ----
// In Edit, the panel is the subtitle list: a short row per subtitle, with its number, its full text and its start
// as m:ss; the selected one expands in place into a card, with its exact times, its text and its buttons.
// On desktop it scrolls inside the panel; on phones it is part of the page. Outside Edit it isn't mounted.
function isEd(c){return!!(editing&&edKeys&&(!edKeys.has(cueKey(c))||edOne(c)))}
// A nudge made in Edit counts as a change: "Discard changes" removes it.
function edOne(c){if(!edSnap)return false;const b=(edSnap.tf.one||[]).find(q=>q[0]===c.s);return JSON.stringify(oneOf(c)||null)!==JSON.stringify(b||null)}
function gQ(){return $('frQ').value}
// How things were: the copy Edit saves on entering, keyed by the start in the file.
function gOld(){if(!edSnap)return null;if(!gBefore||gBefore.k!==edSnap){gBefore=new Map(edSnap.cues.map(c=>[c.s,c]));gBefore.k=edSnap}return gBefore}
function gGone(){const b=gOld();if(!b)return[];const on=new Set(doc.cues.map(c=>c.s));return[...b.values()].filter(c=>!on.has(c.s))}
// The subtitles changed since entering: edited, new and deleted.
function nChanged(){return editing&&edKeys?doc.cues.filter(isEd).length+gGone().length:0}
function gHl(t,re){t=esc(t);if(!re)return t;const q=esc(gQ()).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return t.replace(new RegExp(q,'gi'),m=>`<mark>${m}</mark>`)}
function gRow(i,a,re){
  const c=doc.cues[i],x=a[i],mv=x.s!==c.s||x.e!==c.e,e=isEd(c),s=c===sel,P=s?picked():null;
  const cl='gl'+(s?' sel':gIn&&gIn.has(c)?' grp':'')+(e?' ed':'')+(x.s<0?' neg':'')+(i===gCurI?' cur':'');
  // If the text is the same, what changed is the nudge: it says by how much, instead of "Was".
  const b=e?gOld()?.get(c.s):null,o=oneOf(c),only=b&&b.text===c.text&&edOne(c);
  const was=e&&(s||gCh)&&!(only&&s)?only?`<div class="gwas">${o?msg('apartBy',signS(o[1])):msg('followsAgain')}</div>`:`<div class="gwas"${b?` title="${msg('was')} ${esc(clean(b.text))}"`:''}>${b?`${msg('was')} <s>${esc(clean(b.text))}</s>`:msg('new')}</div>`:'';
  if(!s)return `<div class="${cl}" role="listitem" data-i="${i}"><span class="gn">${i+1}</span><span class="gt">${fmtHtml(c.text,t=>gHl(t,re))}</span><span class="gs" title="${fmtT(x.s)} → ${fmtT(x.e)}${mv?` · ${msg('original')}: ${fmtT(c.s)} → ${fmtT(c.e)}`:''}">${x.s<0?'−'+dgMm(-x.s/1000):dgMm(x.s/1000)}</span>${was}</div>`;
  // The match can't be highlighted inside the text being typed: the card says so in the line with the times.
  const hit=re&&frHas(c,re),last=i===doc.cues.length-1,G=P.length>1,mo=!abOrig&&P.some(oneOf),nx=!!doc.cues[doc.cues.indexOf(P[P.length-1])+1];
  // Below the times, only when there is something to say: moved separately or the selected range, with "Reset this".
  const st=G?msg('nSelected',pkName(P),P.length):o&&!abOrig?msg('apartBy',signS(o[1])):'';
  const gst=st||mo?`<div class="gst"><span>${st}</span><span class="gsb">${mo?`<button type="button" data-ga="back" title="${msg('unpinTitle')}">${msg('unpin')}</button>`:''}</span></div>`:'';
  // With a range, only what applies to a range: deleting it. Split and Merge are for one.
  const ga=G?`<span class="sp"></span><button type="button" class="del" data-ga="del" title="${msg('deleteTitle',P.length)}" aria-label="${msg('deleteLabel',doc.cues.indexOf(P[0])+1,doc.cues.indexOf(P[P.length-1])+1)}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>${msg('delete',P.length)}</button>`
    :`<button type="button" data-ga="split" title="${msg('splitTitle')}">${msg('split')}</button><button type="button" data-ga="join" title="${msg('joinTitle')}"${last?' disabled':''}>${msg('join')}</button><span class="sp"></span><button type="button" class="ic" data-ga="del" title="${msg('deleteTitle',1)}" aria-label="${msg('deleteLabel',i+1)}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg></button>`;
  return `<div class="${cl}" role="listitem" aria-current="true" data-i="${i}"><span class="gn">${i+1}</span><span class="gm"${mv?` title="${msg('original')}: ${fmtT(c.s)} → ${fmtT(c.e)}"`:''}><span class="a">${fmtT(x.s)}</span><span class="ar">→</span><span class="a">${fmtT(x.e)}</span>${hit?`<span class="gk"> · ${msg('matches')}</span>`:''}</span>${gst}<textarea class="gtx" rows="${Math.max(1,c.text.split('\n').length)}" aria-label="${msg('subText',i+1)}">${esc(c.text)}</textarea>${was}<div class="ga">${ga}${nx?`<button type="button" class="sr srb" data-ga="grow">${msg('addNext')}</button>`:''}</div></div>`;
}
// Which rows show: all; with a search, those that contain it and the selected one; with "N changed", the changed, the selected and the deleted ones.
function gVis(){
  const re=frRe();let idx=doc.cues.map((c,i)=>i);
  if(gCh)idx=idx.filter(i=>isEd(doc.cues[i])||doc.cues[i]===sel);
  if(re)idx=idx.filter(i=>frHas(doc.cues[i],re)||doc.cues[i]===sel);
  return idx;
}
function gK(){const P=picked();return[doc.cues.length,docV,gQ(),gCh,doc.cues[0]?.s??'',edKeys?edKeys.size:'',P.length>1?P.map(c=>c.s).join('+'):''].join('|')}
function gRowEl(i){return G.querySelector(`.gl[data-i="${i}"]`)}
// Rebuilds the whole list: only when its contents or the filter change, not when selecting or typing.
let gIn=null;
function gBuild(){
  const a=adjusted(),re=frRe(),idx=gVis(),P=picked();gIdx=idx;gPadOff(true);gIn=P.length>1?new Set(P):null;
  let h=idx.map(i=>gRow(i,a,re)).join('');
  if(gCh)h+=gGone().map(c=>`<div class="gl gone" role="listitem"><span class="gn">—</span><span class="gt">${fmtHtml(c.text)}</span><span class="gs">${msg('deleted')}</span></div>`).join('');
  G.classList.toggle('f',!!(gQ()||gCh));
  G.innerHTML=h||`<div class="gempty">${gQ()?msg('emptyFind',esc(gQ())):gCh?msg('emptyChanged'):''}</div>`;
  gSel=sel;gKey=gK();gTg=-2;
}
// Selecting without rebuilding: the old card becomes a row again and the new one expands.
function gSwap(){
  const a=adjusted(),re=frRe(),put=c=>{const i=doc.cues.indexOf(c),r=i>=0?gRowEl(i):null;if(!r)return false;const t=document.createElement('div');t.innerHTML=gRow(i,a,re);r.replaceWith(t.firstChild);return true};
  if(gSel&&doc.cues.includes(gSel))put(gSel);
  if(sel&&!put(sel)){gBuild();return}
  gSel=sel;
}
function gRender(){
  if(!editing){if(G.firstChild){G.innerHTML='';gPadOff(true)}gKey='';gSel=null;gIdx=null;gPage();return}
  if(gCh&&!nChanged())gCh=false;
  // With a click, the clicked row stays under the pointer, even if the click changes the range and the list has to be rebuilt.
  const ni=sel?doc.cues.indexOf(sel):-1,nr=gClick&&ni>=0?gRowEl(ni):null,an=nr?nr.getBoundingClientRect().top:null;
  if(gK()!==gKey){gBuild();if(sel)gShow(ni,an)}
  else if(sel!==gSel){
    gPadOff();
    if(gQ()||gCh)gBuild();else gSwap();
    if(sel)gShow(ni,an);
  }
  gClick=false;gTools();gPill();gPage();
}
// After leaving the text, the row is updated in place: its edited mark and its "Was".
function gFix(){
  if(!editing)return;const i=sel?doc.cues.indexOf(sel):-1,r=i>=0?gRowEl(i):null;
  if(r&&r.classList.contains('sel')){r.classList.toggle('ed',isEd(sel));const t=document.createElement('div');t.innerHTML=gRow(i,adjusted(),frRe());
    const nw=t.firstChild.querySelector('.gwas'),w=r.querySelector('.gwas'),ta=r.querySelector('.gtx');if(w)w.remove();if(nw&&ta)ta.after(nw)}
  gKey=gK();gTools();
}
// What scrolls: the list itself on desktop; on phones, the page (or the panel, in full screen).
function gScroller(){
  if(getComputedStyle(G).overflowY!=='visible')return G;
  for(let e=G.parentElement;e&&e!==document.body;e=e.parentElement){const o=getComputedStyle(e).overflowY;if(o==='auto'||o==='scroll')return e}
  return null;
}
// The part of the screen where the list is read: in the page, without what the small video, the bar and the footer cover while stuck.
function gView(){const s=gScroller();if(s){const b=s.getBoundingClientRect();return{t:b.top,b:b.bottom}}const vv=visualViewport;return{t:gTop,b:(vv?vv.offsetTop+vv.height:innerHeight)-gBot}}
// Is the list in view? In the page, when it takes at least the bottom half of the screen.
function gSeen(){if(gScroller())return true;const q=G.getBoundingClientRect();return q.top<innerHeight*.5&&q.bottom>gTop}
function gBy(dy){if(Math.abs(dy)<.5)return;gAuto=Date.now();const s=gScroller();if(s)s.scrollTop+=dy;else scrollBy(0,dy)}
// Moves row r to top. Near the start of the list there is no room above to make up for it: a temporary spacer provides it.
function gTo(r,top){
  let dy=r.getBoundingClientRect().top-top;
  if(gScroller()===G&&G.scrollTop+dy<-.5){gPad+=-(G.scrollTop+dy);G.style.paddingTop=gPad+'px';dy=-G.scrollTop}
  gBy(dy);
}
// The spacer is removed when the selection changes or once the list has scrolled far enough for it not to be noticed.
function gPadOff(all){if(!gPad)return;const p=gPad;gPad=0;G.style.paddingTop='';if(!all)G.scrollTop=Math.max(0,G.scrollTop-p)}
// Brings the card into view: if already visible, nothing; if partly visible, the minimum; if far away, a third of the way down.
// anchor: where the clicked row was, restored on every pass. force: for typing, even if the list isn't in view.
function gShow(i,anchor=null,force=false){
  const r=gRowEl(i);if(!r)return;const tok=++gTok;
  const go=()=>{if(tok!==gTok||!r.isConnected||!editing||(!force&&!gSeen()))return;
    if(anchor!=null)gTo(r,anchor);
    const v=gView(),q=r.getBoundingClientRect();let dy=0;
    if(q.bottom<v.t||q.top>v.b)dy=q.top-(v.t+(v.b-v.t)*.3);
    else if(q.top<v.t)dy=q.top-v.t-4;
    else if(q.bottom>v.b)dy=Math.min(q.top-v.t-4,q.bottom-v.b+4);
    if(dy){cancelAnimationFrame(gAnim);gBy(dy)}};
  go();
  // Rows not drawn yet have an estimated height: a second pass corrects it.
  requestAnimationFrame(()=>{go();gPill();setTimeout(()=>{go();gPill()},60)});
}
// Scrolls the list until row i is a little above the center.
function gGlide(i){
  const r=gRowEl(i);if(!r)return;const v=gView(),q=r.getBoundingClientRect(),D=q.top+q.height/2-(v.t+(v.b-v.t)*.42),T=dgRM()?0:420,t0=performance.now();let done=0;
  cancelAnimationFrame(gAnim);
  const st=()=>{const u=T?Math.min(1,(performance.now()-t0)/T):1,w=D*(1-Math.pow(1-u,3));gBy(w-done);done=w;if(u<1)gAnim=requestAnimationFrame(st);else gPill()};st();
}
// The current line: the one being spoken or, if none, the last one shown.
function lTarget(){if(curIdx>=0)return curIdx;const a=adjusted();let j=-1;for(let k=0;k<a.length;k++){if(a[k].s<=now)j=k;else break}return Math.max(0,j)}
// "Go to the current subtitle", when the one being spoken isn't visible but the list is.
function gPill(){
  const t=editing&&doc.cues.length?lTarget():-1,r=t>=0?gRowEl(t):null;let see=false;
  if(r){const v=gView(),q=r.getBoundingClientRect();see=q.bottom>v.t&&q.top<v.b}
  $('gNow').hidden=!r||see||!gSeen();
}
function gWriting(){const a=document.activeElement;return!!a&&!!a.classList&&a.classList.contains('gtx')}
// The list follows along only during playback and while in view; never with the cursor in the card, nor for 4 s after scrolling by hand.
function gFollow(){
  if(!editing||!G.firstChild)return;
  if(curIdx!==gCurI){G.querySelector('.gl.cur')?.classList.remove('cur');if(curIdx>=0)gRowEl(curIdx)?.classList.add('cur');gCurI=curIdx}
  const tg=doc.cues.length?lTarget():-1;
  if(tg!==gTg){gTg=tg;if(tg>=0&&mode!=='stop'&&!gWriting()&&Date.now()-gUser>4000&&gSeen())gGlide(tg);else gPill()}
}
function gScrolled(){if(!editing)return;if(Date.now()-gAuto>150){gUser=Date.now();if(gPad&&G.scrollTop>=gPad)gPadOff()}gPill()}
G.addEventListener('scroll',gScrolled,{passive:true});
$('gNow').addEventListener('click',()=>{gUser=0;gGlide(lTarget())});
// The search bar: the position inside the field, the arrows, ⇄ and "N changed".
function gTools(){
  const re=frRe(),q=!!gQ(),H=re?doc.cues.filter(c=>frHas(c,re)):[],k=sel?H.indexOf(sel):-1,n=H.length,nc=nChanged();
  $('gPos').textContent=!q?'':!n?msg('findNone'):k>=0?msg('timeOf',k+1,n):`${n}`;
  $('gPrev').disabled=$('gNext').disabled=!n;
  $('gSr').classList.toggle('q',q);$('gBar').classList.toggle('q',q);
  // The count is part of the field's text; next to "N changed", or when it doesn't fit (360 px or less), just "Find", so it isn't cut off.
  const lg=msg('findIn',doc.cues.length);$('frQ').placeholder=nc||!gFits(lg)?msg('find'):lg;
  const open=q&&gRepOpen;$('gRep').hidden=!open;$('gRepT').setAttribute('aria-pressed',String(open));
  $('gCh').hidden=!nc;$('gCh').textContent=msg('changedN',nc);$('gCh').setAttribute('aria-pressed',String(gCh&&nc>0));
}
function gFits(t){const q=$('frQ'),w=q.clientWidth-14;if(w<=0)return true;const c=gFits.c||(gFits.c=document.createElement('canvas').getContext('2d'));c.font=getComputedStyle(q).font;return c.measureText(t).width<=w}
$('gRepT').addEventListener('click',()=>{gRepOpen=!gRepOpen;gTools();if(gRepOpen)$('frR').focus()});
$('gCh').addEventListener('click',()=>{gCh=!gCh;if(gCh&&gQ()){$('frQ').value='';frUI()}render();const s=gScroller();if(s===G)G.scrollTop=0;else if(!s)gBy(G.getBoundingClientRect().top-gTop-8)});
// Tapping a row selects it and moves the video to it; tapping the card again, or a double-click, goes to its text.
G.addEventListener('click',e=>{
  const r=e.target.closest('.gl[data-i]');if(!r)return;const i=+r.dataset.i,c=doc.cues[i];
  const b=e.target.closest('[data-ga]');
  if(b){if(b.disabled)return;const w=b.dataset.ga;if(w==='split')splitSel();else if(w==='join')joinSel();else if(w==='back')unOne(picked());else if(w==='grow')addNext();else delSel();return}
  if(e.target.closest('.gtx')&&!e.ctrlKey&&!e.metaKey)return;
  if(e.ctrlKey||e.metaKey){gClick=true;if(e.shiftKey)pickTo(c,'add');else togglePick(c);render();return}
  if(e.shiftKey&&sel&&c!==sel){gClick=true;pickTo(c);seek(cS(c)+1);render();return}
  if(smTap(c)){gClick=true;return}
  if(dbl(c))return;
  if(c===sel&&!isGrp()){focusText();return}
  gClick=true;grp=null;sel=c;seek(cS(c)+1);render();lpHint();
});
G.addEventListener('focusin',e=>{if(e.target.classList.contains('gtx'))edKeep=keep()});
G.addEventListener('input',e=>{if(e.target.classList.contains('gtx'))textIn(e.target.value)});
G.addEventListener('change',e=>{if(e.target.classList.contains('gtx'))textDone()});
// ↑ ↓ with a filter on: the previous or next of those showing.
addEventListener('keydown',e=>{
  if(!editing||pmOn||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||(e.key!=='ArrowUp'&&e.key!=='ArrowDown')||!(gQ()||gCh)||!gIdx||!gIdx.length)return;
  const el=document.activeElement;if(el&&(el.tagName==='TEXTAREA'||el.tagName==='SELECT'||(el.tagName==='INPUT'&&el.type!=='range')))return;
  e.preventDefault();e.stopImmediatePropagation();
  const d=e.key==='ArrowDown'?1:-1,ci=sel?gIdx.indexOf(doc.cues.indexOf(sel)):-1,j=ci<0?(d>0?0:gIdx.length-1):ci+d;
  if(j<0||j>=gIdx.length)return;pause();sel=doc.cues[gIdx[j]];seek(cS(sel)+1);render();
},true);
// On phones, the list is part of the page. In portrait, on reaching it, the video stays at the top, small, with the search bar below;
// the footer sticks to the bottom once the bar is stuck. The list, which doesn't stick, is the reference, and everything is measured
// again on scrolling, rotating and opening or closing the keyboard. With less than 260 px left to read, the video doesn't stick.
function gH(el){return el?el.getBoundingClientRect().height:0}
function gStrip(){return 6+GMINI+8+gH(document.querySelector('.transport'))}
function gTyping(){const a=document.activeElement;return!!a&&$('t-edit').contains(a)&&/^(INPUT|TEXTAREA)$/.test(a.tagName)}
function gMiniOK(ty){if(gLand.matches)return false;const vh=visualViewport?visualViewport.height:innerHeight;return vh-gStrip()-gH($('gTool'))-(ty?0:gH(document.querySelector('.foot2')))>=260}
function gPage(){
  const W=$('work');
  if(!editing||pmOn||gScroller()){if(W.classList.contains('gmini')||W.classList.contains('gfoot'))W.classList.remove('gmini','gfoot');W.style.removeProperty('--gstick');gTop=gBot=0;return}
  const ty=gTyping(),strip=gStrip(),th=gH($('gTool')),gt=G.getBoundingClientRect().top,mini=gMiniOK(ty)&&gt<strip+th+8;
  if(mini){const h=$('screen').offsetHeight;W.style.setProperty('--gs',(GMINI/h).toFixed(4));W.style.setProperty('--gd',(h-GMINI)+'px');W.style.setProperty('--gvh',strip+'px')}
  W.classList.toggle('gmini',mini);
  const st=mini?strip:0,stuck=gt-th<=st+1;W.style.setProperty('--gstick',st+'px');
  W.classList.toggle('gfoot',stuck&&!ty);
  gTop=st+th;gBot=stuck&&!ty?gH(document.querySelector('.foot2')):0;
}
addEventListener('scroll',()=>{if(!editing)return;gPage();if(!gScroller())gScrolled()},{passive:true});
addEventListener('resize',()=>{gPage();gPill();if(editing)gTools()});
visualViewport&&visualViewport.addEventListener('resize',()=>{gPage();gPill()});
$('t-edit').addEventListener('focusin',()=>requestAnimationFrame(gPage));$('t-edit').addEventListener('focusout',()=>requestAnimationFrame(gPage));
// On phones, tapping the search field scrolls the page to it: the field at the top and the matches below.
$('frQ').addEventListener('focus',()=>{if(!editing||gScroller())return;const y=G.getBoundingClientRect().top-gH($('gTool'))-(gMiniOK(true)?gStrip():0);if(Math.abs(y)>4)gBy(y)});

