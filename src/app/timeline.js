// ---- Timeline ----
const tlw=$('tlw'),tli=$('tli'),PMAX=400;
let pps=60,win='';
const X=ms=>ms/1000*pps;
const pmin=()=>Math.min(PMAX/2,(tlw.clientWidth||600)/(span()/1000));
const STEPS=[.5,1,2,5,10,15,30,60,120,300,600,900,1800,3600];
const tickLabel=(t,st)=>{const h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=t%60;const ss=st<1?dec(s.toFixed(1)).padStart(4,'0'):pad(Math.floor(s));return(h?h+':'+pad(m):m)+':'+ss};
function markCur(){
  $('trk').querySelector('.cb.cur')?.classList.remove('cur');
  if(curIdx>=0)$('trk').querySelector(`.cb[data-i="${curIdx}"]`)?.classList.add('cur');
}
function drawTL(force){
  const S=span(),W=tlw.clientWidth||600;
  tli.style.width=Math.max(W,X(S))+'px';
  $('phd').style.left=X(now)+'px';
  drawWave();drawOv();
  const L=tlw.scrollLeft,key=[Math.floor(L/W),pps,S,W].join();
  if(!force&&key===win)return;
  win=key;
  const a0=(Math.floor(L/W)-1)*W/pps*1000,a1=(Math.floor(L/W)+3)*W/pps*1000;
  const st=STEPS.find(s=>s*pps>=90)||3600;
  let h='';
  for(let t=Math.max(0,Math.floor(a0/1000/st)*st);t*1000<=Math.min(a1,S);t+=st)h+=`<div class="tk" style="left:${X(t*1000)}px">${tickLabel(t,st)}</div>`;
  $('rul').innerHTML=h;
  const a=shownCues(),anc=new Set(tf.curve?[]:(tf.pts||[]).map(p=>p[0]));let o='',c='';
  // The fix being viewed: the point of the jump or the stretch of the local offset, with its subtitles highlighted.
  const fx=fixSee>=0&&dv==='ok'&&!abOrig?dgFixes(dgOkR)[fixSee]:null,inFx=z=>fx&&fx.k==='loc'&&z.s>=fx.a*1000&&z.s<=fx.b*1000;
  const dh=drag&&drag.moved&&drag.how&&drag.how!=='all'?drag:null,inMv=q=>dh&&(dh.P?dh.P.includes(q):dh.how==='from'?q.s>=(dh.org||dh.c).s:q===dh.c);tlw.classList.toggle('abA',abOrig);tlw.classList.toggle('loose',tabNow()!=='man');
  const pv=drag&&drag.moved?null:movSet(),pvS=new Set(pv?pv.P:[]);const PK=picked(),inG=new Set(PK.length>1?PK:[]);const gs=abOrig?abSync():null;
  doc.cues.forEach((q,i)=>{
    if(q.e>=a0&&q.s<=a1)o+=`<div class="ob" style="left:${X(q.s)}px;width:${Math.max(2,X(q.e-q.s))}px"></div>`;
    const z=a[i],s=Math.max(0,z.s),w=X(z.e-s);
    if(gs){const g=gs[i],gx=Math.max(0,g.s);if(g.e>=a0&&gx<=a1)c+=`<div class="cbg" style="left:${X(gx)}px;width:${Math.max(3,X(g.e-gx))}px"></div>`}
    if(z.e>=a0&&s<=a1){const t=esc(clean(z.text));c+=`<div class="cb${revRange&&rvKs.has(q.s)?' rv':''}${inFx(z)?' fx':''}${z.s<0?' neg':''}${anc.has(q.s)?' anc':''}${!abOrig&&oneOf(q)?' solo':''}${pvS.has(q)?' will'+(pv.how==='one'?' one':''):''}${dh?(inMv(q)?' mv'+(dh.how==='from'?'':' one'):' still'):''}${q===sel?' sel':inG.has(q)?' grp':''}${isEd(q)?' ed':''}${drag&&drag.c===q&&drag.moved?' drag':''}" data-i="${i}" style="left:${X(s)}px;width:${Math.max(10,w)}px" title="${i+1}. ${t}${!abOrig&&oneOf(q)?` · ${msg('apartTag')} ${signS(oneOf(q)[1])} s`:''}${!abOrig&&trimOf(q)?` · ${msg('endTrimmedTag')} ${signS(trimOf(q))} s`:''}${isEd(q)?` · ${msg('editedTag')}`:''}">${w>30?`<span>${t}</span>`:''}</div>`}
  });
  // A curve has dozens of points and nobody placed them: they aren't marked until one is touched in Manual.
  if(!tf.curve)(tf.pts||[]).forEach((p,k)=>{const t=T(p[0]);if(t>=a0&&t<=a1)c+=`<div class="pm" style="left:${X(Math.max(0,t))}px"><b>${k+1}</b></div>`});
  if(!abOrig)(tf.cut||[]).forEach(q=>{const z=doc.cues.find(x=>x.s>=q[0]);if(!z)return;const t=cS(z)-150;if(t>=a0&&t<=a1)c+=`<div class="cutm" style="left:${X(Math.max(0,t))}px" title="Desde este: ${signS(q[1])} s"></div>`});
  if(fx){const x0=fixAt0(fx)*1000;if(fx.k==='cut'){if(x0>=a0&&x0<=a1)c+=`<div class="fxm" style="left:${X(x0)}px"></div>`}
    else if(fx.b*1000>=a0&&fx.a*1000<=a1)c+=`<div class="fxb" style="left:${X(fx.a*1000)}px;width:${X((fx.b-fx.a)*1000)}px"></div>`}
  $('orig').innerHTML=o;$('trk').innerHTML=c;markCur();
}
function follow(){const x=X(now),W=tlw.clientWidth;if(x<tlw.scrollLeft||x>tlw.scrollLeft+W*.92)tlw.scrollLeft=x-W*.2}
function setZoom(p,ms,ax){
  const W=tlw.clientWidth;p=Math.min(PMAX,Math.max(pmin(),p));
  if(ms==null){const x=X(now)-tlw.scrollLeft;if(x>=0&&x<=W){ms=now;ax=x}else{ax=W/2;ms=(tlw.scrollLeft+ax)/pps*1000}}
  pps=p;
  drawTL(true);tlw.scrollLeft=X(ms)-ax;drawTL();
}
$('zin').addEventListener('click',()=>setZoom(pps*1.6));
$('zout').addEventListener('click',()=>setZoom(pps/1.6));
$('zfit').addEventListener('click',()=>setZoom(0,0,0));
tlw.addEventListener('scroll',()=>drawTL(),{passive:true});
tlw.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey){e.preventDefault();const r=tli.getBoundingClientRect(),ax=e.clientX-tlw.getBoundingClientRect().left;setZoom(pps*Math.exp(-e.deltaY*.002),(e.clientX-r.left)/pps*1000,ax)}
  // The vertical wheel scrolls the timeline; at its start or end, or without zoom (with a few pixels of slack), it scrolls the page.
  else if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){const m=tlw.scrollWidth-tlw.clientWidth;if(m<24||(e.deltaY<0&&tlw.scrollLeft<=0)||(e.deltaY>0&&tlw.scrollLeft>=m-1))return;e.preventDefault();tlw.scrollLeft+=e.deltaY}
},{passive:false});
// Dragging: a block moves whatever the selector says, all, from it on or just it (with "Just this", its edges stretch it); in Edit, blocks are selected but don't move. The background scrolls the view; a click without dragging goes to that moment.
let scope='all';
// The selection: the selected subtitle (sel) or any set that includes it, as in a file manager: grp.set, with its
// anchor grp.a for Shift, and grp.base, what was selected before that anchor. Changing sel without touching grp leaves only sel selected.
let grp=null;
function picked(){const c=sel&&doc.cues.includes(sel)?sel:null;if(!c)return[];if(!grp||grp.b!==c||!grp.set.has(c))return[c];return doc.cues.filter(x=>grp.set.has(x))}
function isGrp(){return picked().length>1}
const liveGrp=()=>grp&&grp.b===sel?grp:null;
// Selects the set S. "act" is the active one (the one on the card); if it is not in S, the nearest.
function setPick(S,act,a,base){
  const L=doc.cues.filter(x=>S.has(x));if(!L.length){grp=null;sel=null;return}
  if(!S.has(act)){const i=doc.cues.indexOf(act);act=L.reduce((m,x)=>Math.abs(doc.cues.indexOf(x)-i)<Math.abs(doc.cues.indexOf(m)-i)?x:m,L[0])}
  sel=act;grp={set:S,a:a||act,b:act,base:base||new Set()};
}
// Range from the anchor to c: 'add' adds it to the selection (Ctrl+Shift); 'grow' keeps what was picked separately before (Shift+arrows); with no mode, it replaces it.
function pickTo(c,how){if(!c)return;const g=liveGrp(),a=g?g.a:sel&&doc.cues.includes(sel)?sel:c;let i=doc.cues.indexOf(a),j=doc.cues.indexOf(c);if(i<0)i=j;
  const S=new Set(how==='add'?picked():how==='grow'&&g?g.base:[]);for(const x of doc.cues.slice(Math.min(i,j),Math.max(i,j)+1))S.add(x);setPick(S,c,a,how==='add'?new Set(picked()):how&&g?g.base:null)}
// Ctrl or Cmd + click: adds or removes one.
function togglePick(c){const S=new Set(picked()),had=S.has(c);had?S.delete(c):S.add(c);if(tabNow()==='man'&&!editing)scope='one';setPick(S,had?sel:c,c,new Set(S))}
// Ctrl or Cmd + A: all of them; in Edit, while searching or with "N changed", the visible ones.
function pickAll(){const re=editing?frRe():null,L=doc.cues.filter(c=>editing?(!gCh||isEd(c))&&(!re||frHas(c,re)):true);if(!L.length)return;const act=L.includes(sel)?sel:L[0];setPick(new Set(L),act,act,new Set());render();say(msg('nPicked',L.length))}
// "Subtitles 3–5", "Subtitles 2, 4 and 7" or "Subtitle 3".
function pkName(P){const I=P.map(c=>doc.cues.indexOf(c)+1),n=I.length;if(n<2)return msg('subN',I[0]);if(I[n-1]-I[0]===n-1)return msg('subRange',I[0],I[n-1]);
  return n<=4?msg('subList',I.slice(0,-1).join(', '),I[n-1]):msg('subSpread',I[0],I[n-1])}
// With Shift+↑ ↓: the range grows or shrinks on the selected side. "Also select the next one" adds the one after the range.
function growSel(d){const i=sel?doc.cues.indexOf(sel):-1,n=i>=0?doc.cues[i+d]:null;if(!n)return;
  if(tabNow()==='man'&&!editing&&scope==='from'&&!isGrp()){if(d>0)return;pause();sel=n;if(n===doc.cues[0])scope='all';seek(cS(n)+1);render();return}pause();pickTo(n,'grow');seek(cS(sel)+1);render()}
function addNext(){const P=picked();if(!P.length)return;const n=doc.cues[doc.cues.indexOf(P[P.length-1])+1];if(!n)return;const seg=doc.cues.indexOf(P[P.length-1])-doc.cues.indexOf(P[0])===P.length-1;setPick(new Set([...P,n]),n,seg?P[0]:n,seg?null:new Set(P));seek(cS(sel)+1);render()}
// In Manual, with a range selected, the third option of the selector is "Just these (N)" and stays on while the range lasts.
function scopeUI(){const n=wm==='man'&&!editing?picked().length:0,v=n>1?'one':scope;$('scope').querySelectorAll('[data-sc]').forEach(b=>{const on=b.dataset.sc===v;b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1});
  const o=$('scope').querySelector('[data-sc=one]');o.lastChild.textContent=n>1?msg('scopeOneN',n):msg('scopeOne');
  const m=movSet(),f=$('scope').querySelector('[data-sc=from]');f.lastChild.textContent=m&&m.how==='from'?msg('scopeFromN',m.P.length):msg('scopeFrom');
  // The −1 to +1 s buttons move whatever the selector says: on hover, and for screen readers, they say what.
  if(wm==='man'&&!editing){const P=picked(),k=doc.cues.indexOf(P[0]),t=v==='one'?P.length?msg('nudgePicked',pkName(P)):msg('nudgeNone'):v==='from'&&k>0?msg('nudgeFrom',k+1):msg('nudgeTitle');$('nudge').title=t;$('nudge').setAttribute('aria-label',t)}
  scopeHook()}
function setScope(v){scope=v;scopeUI();ovKey='';if(doc.cues.length)drawTL(true)}
function pickScope(v){if(isGrp()&&v!=='one'){if(v==='from')sel=picked()[0];grp=null;setScope(v);render()}else setScope(v)}
$('scope').addEventListener('click',e=>{const b=e.target.closest('[data-sc]');if(b)pickScope(b.dataset.sc)});
// After clicking a selector, ← and → still belong to the video; with keyboard focus on it, they change the option.
function byPtr(el){el.addEventListener('pointerdown',()=>el._ptr=1);el.addEventListener('focusout',e=>{if(!el.contains(e.relatedTarget))el._ptr=0})}
byPtr($('scope'));byPtr($('sw'));
$('scope').addEventListener('keydown',e=>{const o=['all','from','one'],d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d||$('scope')._ptr)return;e.preventDefault();e.stopPropagation();const v=o[(o.indexOf(isGrp()?'one':scope)+d+3)%3];pickScope(v);$('scope').querySelector(`[data-sc="${v}"]`).focus()});
// A new transform: b's, with line c (and, depending on the scope, others) d ms later. "ol" and "or" move only the start or the end of c.
function scoped(b,c,d,how){
  const n=JSON.parse(JSON.stringify(b));
  if(how==='from'&&c===doc.cues[0])how='all';
  if(how==='all'){if(n.pts&&n.pts.length)n.pts=n.pts.map(q=>[q[0],q[1]+d]);else n.offset+=d}
  else if(how==='from'){n.cut=n.cut||[];const q=n.cut.find(q=>q[0]===c.s);if(q)q[1]+=d;else n.cut.push([c.s,d]);n.cut.sort((x,y)=>x[0]-y[0])}
  else{n.one=n.one||[];let o=n.one.find(q=>q[0]===c.s);if(!o){o=[c.s,0,0];n.one.push(o)}if(how!=='or')o[1]+=d;if(how!=='ol')o[2]+=d}
  return n;
}
const scN=(c,how)=>how==='all'||(how==='from'&&c===doc.cues[0])?doc.cues.length:how==='from'?doc.cues.filter(x=>x.s>=c.s).length:1;
const nSub=n=>msg('subs',n);
function scLabel(c,how,d){const i=doc.cues.indexOf(c)+1;return how==='all'||(how==='from'&&i===1)?msg('allBy',signS(d)):msg({from:'fromBy',ol:'startBy',or:'endBy'}[how]||'oneBy',i,signS(d))}
// Each one in P, d ms, as "Just this": moved separately.
function scopedP(b,P,d){
  if(P.length>1&&tabNow()==='man'&&!editing&&doc.cues.indexOf(P[0])===doc.cues.length-P.length)return scoped(b,P[0],d,'from');
  const n=JSON.parse(JSON.stringify(b));n.one=n.one||[];const M=new Map(n.one.map(q=>[q[0],q]));
  for(const c of P){let o=M.get(c.s);if(!o){o=[c.s,0,0];n.one.push(o);M.set(c.s,o)}o[1]+=d;o[2]+=d}return n}
function moveGrp(P,d){if(P.length&&d)setTf(scopedP(tf,P,d),`${pkName(P)}: ${signS(d)} s`)}
// Outside Manual the selection moves and nothing else: it ends up moved separately. The notice
// adds up consecutive nudges of the same thing; "Move all" switches to Manual and moves everything by that amount, from how it was before.
let apRun=null;
function moveAp(P,d){if(!P.length||!d)return;const t0=tf;setTf(scopedP(tf,P,d),'');if(tf!==t0)apSay(P,d,t0)}
function apSay(P,d,t0){
  const k=P.map(c=>c.s).join(),run=apRun&&apRun.k===k&&apRun.h===hist.length-1?apRun:{k,t0,d:0};run.d+=d;run.h=hist.length;apRun=run;
  const tot=run.d,base=run.t0,c=P[0];
  sayAct(()=>[msg('movedApart',pkName(P),P.length,signS(tot)),msg('restStays')],[['undo',undo],['moveAll',()=>{apRun=null;if(tabNow()!=='man')setWm('man');if(doc.cues.includes(c))setTf(scoped(base,c,tot,'all'),msg('allBy',signS(tot)))}]]);
}
// Applies a move with the chosen scope. "Just this" stays on until it is changed, to adjust several in a row; after a drag,
// "From here" goes back to "All" or, while reviewing a section, to "Just this"; with keys and buttons (keep) it stays, because
// they are pressed several times in a row.
const scHome0=()=>revRange?'one':'all';
function moveBy(c,d,how,keep){if(!c||!d)return;const t0=tf,n=scoped(tf,c,d,how);setTf(n,scLabel(c,how,d));if(how==='from'&&!keep)setScope(scHome0());allWarn(c,how,d,t0)}
// With "All", moving a second subtitle knocks the one already placed out of position, if it came earlier. The notice says so and
// offers to make that move "from here", which leaves the first one where it was.
let allLast=null;
function allWarn(c,how,d,t0){
  const J=JSON.stringify,prev=allLast;allLast=how==='all'&&J(tf)!==J(t0)?{c,tf:J(tf)}:null;
  if(!allLast||!prev||prev.tf!==J(t0)||prev.c===c||!doc.cues.includes(prev.c))return;
  const i0=doc.cues.indexOf(prev.c),i1=doc.cues.indexOf(c);if(i0<0||i1<=i0)return;
  sayAct(()=>[msg('outOfPlace',i0+1),msg('outOfPlaceWhy',i1+1)],[['moveFrom',()=>{undo();const c1=doc.cues[i1];if(c1)moveBy(c1,d,'from')},i1+1],['undo',undo]]);
}
let drag=null,lastC=null,lastT0=0;
// Handmade double-click: the first click repaints the block and the browser doesn't recognize it.
function dbl(c){if(!editing)return false;const t=performance.now(),is=c===lastC&&t-lastT0<400;lastC=c;lastT0=t;if(is){sel=c;render();focusText();lastC=null}return is}
function anchorAt(base,o,t){
  const pts=(base||[]).map(q=>[...q]);let j=pts.findIndex(q=>q[0]===o);
  if(j<0){pts.push([o,t]);pts.sort((x,y)=>x[0]-y[0]);j=pts.findIndex(q=>q[0]===o)}
  const p=pts[j-1],n=pts[j+1];let lo=-Infinity,hi=Infinity;
  if(p){lo=Math.max(lo,p[1]+.5*(o-p[0]));hi=Math.min(hi,p[1]+2*(o-p[0]))}
  if(n){hi=Math.min(hi,n[1]-.5*(n[0]-o));lo=Math.max(lo,n[1]-2*(n[0]-o))}
  pts[j][1]=lo>hi?lo:Math.min(hi,Math.max(lo,t));
  return{pts,k:j};
}
function guide(t){const g=$('gd');g.hidden=t==null;if(t!=null)g.style.left=X(Math.max(0,t))+'px'}
const gdT=d=>d.kind==='or'?cE(d.c):cS(d.c);
function dragLabel(x,t){const d=$('drg');d.hidden=!t;if(t){d.textContent=t;d.style.left=Math.max(0,x)+'px'}}
tlw.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;hovC=null;
  const b=e.target.closest('.cb');
  // In "Original" the blocks show the file: grabbing one goes back to "Synced", where timing is adjusted.
  if(b&&abOrig){abSet(false);return}
  if(b){
    const i=+b.dataset.i,c=doc.cues[i],r=b.getBoundingClientRect(),ex=e.clientX-r.left,out=tabNow()!=='man',P=picked(),inP=P.includes(c);
    // Shift+click extends the selection to a contiguous range. Outside Manual, a tap selects a block and the selection is what gets
    // dragged, with mouse and on touch; in Manual, on touch, the first tap only selects.
    const mod=e.ctrlKey||e.metaKey;
    if(mod||(e.shiftKey&&P.length))drag={kind:'pan',x0:e.clientX,L0:tlw.scrollLeft,moved:false,pick:c,shift:e.shiftKey,mod};
    else if(out?!inP:e.pointerType!=='mouse'&&!inP)drag={kind:'pan',x0:e.clientX,L0:tlw.scrollLeft,moved:false,pick:c};
    else{
      if(!inP)grp=null;
      const G=inP&&(out||P.length>1)?P:null,one=!G&&wm==='man'&&scope==='one',sc=G?'grp':wm==='man'?scope:'all',hw=e.pointerType==='mouse'?8:Math.min(16,r.width/4);
      drag={kind:one&&ex<hw&&r.width>24?'ol':one&&ex>r.width-hw&&r.width>24?'or':'sync',sc,c,P:G,ap:out,x0:e.clientX,L0:tlw.scrollLeft,moved:false,k:keep(),s0:cS(c),e0:cE(c),tf0:JSON.parse(JSON.stringify(tf)),dd:0};
      guide(gdT(drag));
    }
  }else if(e.target.closest('#rul')){drag={kind:'scrub',x0:e.clientX,moved:true};const r=tli.getBoundingClientRect();seek((e.clientX-r.left)/pps*1000)}
  else drag={kind:'pan',x0:e.clientX,L0:tlw.scrollLeft,moved:false};
  // Capture fails if the pointer is no longer active (a tap the browser canceled at once); the drag goes on without it.
  try{tlw.setPointerCapture(e.pointerId)}catch(_){}
});
tlw.addEventListener('pointermove',e=>{if(drag)return dragAt(e.clientX);if(e.pointerType!=='mouse')return;const b=e.target.closest('.cb'),c=b?doc.cues[+b.dataset.i]:null;if(c!==hovC){hovC=c;ovKey='';drawTL(true);scopeUI()}});
tlw.addEventListener('pointerleave',()=>{if(hovC){hovC=null;ovKey='';drawTL(true);scopeUI()}});
// Near the edges, the view scrolls by itself while a block is dragged, and the block follows the pointer.
let edgeRaf=0;
function dragEdge(){edgeRaf=0;if(!drag||drag.kind==='pan'||drag.kind==='scrub'||!drag.moved)return;const r=tlw.getBoundingClientRect(),E=40,x=drag.cx;
  const v=x<r.left+E?-(r.left+E-x):x>r.right-E?x-(r.right-E):0;if(!v)return;const L=tlw.scrollLeft;tlw.scrollLeft+=Math.sign(v)*Math.min(24,Math.abs(v)/2+2);if(tlw.scrollLeft!==L)dragAt(x);if(!edgeRaf)edgeRaf=requestAnimationFrame(dragEdge)}
function dragAt(cx){
  drag.cx=cx;const dx=cx-drag.x0+(drag.L0!=null&&drag.kind!=='pan'?tlw.scrollLeft-drag.L0:0);
  // On the ruler, dragging moves the playhead: the view doesn't move.
  if(drag.kind==='scrub'){const r=tli.getBoundingClientRect();seek(Math.max(0,(cx-r.left)/pps*1000));return}
  if(!drag.moved&&Math.abs(dx)<(lastPt==='mouse'?4:10))return;
  if(!drag.moved&&drag.kind==='sync'&&!drag.ap)toMan();
  drag.moved=true;
  if(drag.kind==='pan'){tlw.classList.add('panning');tlw.scrollLeft=drag.L0-dx;return}
  const c=drag.c;let t=(drag.kind==='or'?drag.e0:drag.s0)+dx/pps*1000,sn=false;
  if(Math.abs(X(t)-X(now))<8){t=now;sn=true}
  let lbl='';
  {
    if(drag.kind==='ol')t=Math.min(t,drag.e0-100);if(drag.kind==='or')t=Math.max(t,drag.s0+100);
    const how=drag.kind==='sync'?drag.sc:drag.kind,d=Math.round(t-(drag.kind==='or'?drag.e0:drag.s0));drag.dd=d;drag.how=how;
    const oc=how==='from'&&drag.org?drag.org:c;tf=drag.P?scopedP(drag.tf0,drag.P,d):scoped(drag.tf0,oc,d,how);const N=drag.P?drag.P.length:scN(oc,how);
    lbl=`${nSub(N)} · ${signS(d)} s`;$('scLive').textContent=msg('moving',N);
  }
  const x=X(Math.max(0,drag.kind==='or'?cE(c):cS(c)));dragLabel(x,lbl+(sn?' · '+msg('atPlayhead'):''));guide(gdT(drag));
  ovKey='';drawTL(true);paintNow();updOff();
  if(!edgeRaf)edgeRaf=requestAnimationFrame(dragEdge);
}
function dragEnd(e){
  if(!drag)return;const d=drag;drag=null;tlw.classList.remove('panning');dragLabel(0,'');guide(null);$('scLive').textContent='';
  if(d.kind==='scrub')return;
  if(!d.moved){
    if(d.pick&&d.shift){pickTo(d.pick,d.mod?'add':'');seek(cS(sel)+1);render()}
    else if(d.pick&&d.mod){togglePick(d.pick);render()}
    else if(d.pick){if(smTap(d.pick))return;if(dbl(d.pick))return;grp=null;sel=d.pick;seek(cS(d.pick)+1);render();lpHint()}
    else if(d.kind==='pan'){const r=tli.getBoundingClientRect();seek((e.clientX-r.left)/pps*1000)}
    else{if(smTap(d.c))return;if(dbl(d.c))return;grp=null;sel=d.c;seek(cS(d.c)+1);render()}
    return;
  }
  if(d.kind==='pan')return;
  const dc=d.how==='from'&&d.org?d.org:d.c;if(!d.P||d.P.length<2)sel=dc;
  const nt=tf;tf=d.tf0;
  if(!d.dd)render();
  else if(d.P){const t0=tf;setTf(nt,d.ap?'':`${pkName(d.P)}: ${signS(d.dd)} s`);if(d.ap&&tf!==t0)apSay(d.P,d.dd,t0)}
  else setTf(nt,scLabel(dc,d.how,d.dd));
  if(d.how==='from')setScope(scHome0());
  if(d.dd&&!d.P)allWarn(dc,d.how||'all',d.dd,d.tf0);
}
tlw.addEventListener('pointerup',dragEnd);
// If the browser takes over the gesture (to scroll the page, for example), a block drag in progress goes back to its timing; the ruler and the background don't touch the timing.
// Esc does the same with a drag in progress.
function dragCancel(){if(drag&&drag.tf0&&drag.moved)tf=drag.tf0;drag=null;dragLabel(0,'');guide(null);$('scLive').textContent='';tlw.classList.remove('panning');render()}
tlw.addEventListener('pointercancel',dragCancel);
tlw.addEventListener('contextmenu',e=>{if(e.ctrlKey&&e.target.closest('.cb'))e.preventDefault()});
// iOS scrolls the timeline on its own even though the block asks for pan-y, and then cancels the drag: the block goes back to its place.
// So, if the finger starts on a draggable block and its first movement is more horizontal than vertical, that gesture is the drag and
// the browser doesn't take it; if more vertical, the page scrolls.
let tGes=null;
tlw.addEventListener('touchstart',e=>{const t=e.touches[0];tGes=e.touches.length===1&&e.target.closest&&e.target.closest('.cb.sel,.cb.grp')?{x:t.clientX,y:t.clientY,lock:''}:null},{passive:true});
tlw.addEventListener('touchmove',e=>{if(!tGes||e.touches.length!==1){tGes=null;return}const t=e.touches[0];
  if(!tGes.lock){const dx=Math.abs(t.clientX-tGes.x),dy=Math.abs(t.clientY-tGes.y);if(!dx&&!dy)return;tGes.lock=dx>=dy?'x':'y'}
  if(tGes.lock==='x'&&e.cancelable)e.preventDefault()},{passive:false});

