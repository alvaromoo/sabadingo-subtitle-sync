// ---- Sync ----
// The offset shown is that of the selected line or the one being spoken; if it doesn't change along the movie, it's everyone's.
function refCue(){if(sel)return sel;const a=adjusted();if(!a.length)return null;let i=a.findIndex(c=>now<c.e);if(i<0)i=a.length-1;return doc.cues[i]}
function updOff(){
  const c=refCue();if(!c)return;const d=cS(c)-c.s,varies=npts()>=2||K()!==1||!!tf.cut||!!tf.one;
  if(document.activeElement!==$('offin'))$('offin').value=signS(d);
  $('offnote').textContent=(d>0?msg('later'):d<0?msg('earlier'):'s')+(varies?' · '+msg('refSub',doc.cues.indexOf(c)+1):'');
}
// Comma and period, the −1 to +1 s buttons and the offset field follow the selector, as dragging does: with a subtitle selected and "From here" or "Just this", they move that; otherwise, everything.
// Outside Manual they move the selection and nothing else; with nothing selected, in Auto, everything, switching to Manual.
function keyMove(d){
  const P=picked();
  if(tabNow()!=='man'){if(P.length)moveAp(P,d);else if(!editing){scope='all';shift(d)}return}
  if(P.length>1)moveGrp(P,d);else if(scope!=='all'&&P.length)moveBy(sel,d,scope,true);else if(scope==='one')say(msg('pickOrAll'));else shift(d);
}
function shift(d){
  toMan();
  const l=msg('allShift',signS(d));
  if(npts())setTf({...tf,pts:tf.pts.map(q=>[q[0],q[1]+d])},l);else setTf({...tf,offset:tf.offset+d},l);
}
function cueText(o){let c=null;for(const x of doc.cues)if(!c||Math.abs(x.s-o)<Math.abs(c.s-o))c=x;return c?clean(c.text).replace(/\n/g,' '):''}
// On desktop the panel scrolls under a fixed footer: whatever appears (the card, a new sync point) is brought into view without
// ending up below it, and the footer casts a shadow while there is more panel underneath.
const PNL=document.querySelector('.pbox>.panel');
function footShade(){const f=PNL.querySelector('.foot2');if(f)f.classList.toggle('over',PNL.scrollTop+PNL.clientHeight<PNL.scrollHeight-2)}
PNL.addEventListener('scroll',footShade,{passive:true});addEventListener('resize',footShade);
function seeInPanel(el){
  requestAnimationFrame(()=>{if(!el||!el.isConnected||el.closest('[hidden]')||getComputedStyle(PNL).overflowY!=='auto')return;
    const f=PNL.querySelector('.foot2'),h=PNL.querySelector('.phead'),fh=f&&getComputedStyle(f).position==='sticky'?f.offsetHeight:0,hh=h&&getComputedStyle(h).position==='sticky'?h.offsetHeight:0;
    const r=el.getBoundingClientRect(),q=PNL.getBoundingClientRect(),over=r.bottom+8-(q.bottom-fh),room=r.top-8-(q.top+hh);
    if(over>0)PNL.scrollTop+=Math.min(over,Math.max(0,room));else if(room<0)PNL.scrollTop+=room;footShade()})}
let ptsPrev=[],lnPrev=null;
function renderSync(){
  const p=tf.pts||[];
  $('pts').innerHTML=p.map((q,k)=>`<div class="ap" data-a="${k}" title="${msg('pointGo',k+1)}"><b>${k+1}</b><input class="tm" data-tm="${k}" value="${fmtT(q[1])}" inputmode="text" enterkeyhint="done" autocomplete="off" aria-label="${msg('pointTime',k+1)}" title="${msg('pointTimeTitle')}"><span class="d">${signS(q[1]-q[0])}</span><span class="q">${esc(cueText(q[0]))}</span><button class="ic" data-rm="${k}" aria-label="${msg('pointRemove',k+1)}" title="${msg('remove')}">×</button></div>`).join('');
  const ks=p.map(q=>q[0]),nk=ks.findIndex(k=>!ptsPrev.includes(k));if(nk>=0&&ks.length>ptsPrev.length)seeInPanel($('pts').children[nk]);ptsPrev=ks;
  updOff();renderLine();
}
// Card of the selected subtitle in Manual: where it starts and ends with all the timing applied. Start uses the selector's scope; End only changes that subtitle.
function renderLine(){
  const c=sel&&doc.cues.includes(sel)?sel:null,box=$('lnBox');
  rvUI();box.hidden=!c||tabNow()!=='man';sbUI();if(box.hidden){lnPrev=null;return}
  if(c!==lnPrev){lnPrev=c;seeInPanel(box)}
  const i=doc.cues.indexOf(c)+1,P=picked(),G=P.length>1;
  // With a range: its name and texts, the Start of the first one and "Now"; no End or "Sync here", which are for one.
  $('lnN').textContent=G?msg('nSelected',pkName(P),P.length):msg('subN',i)+(oneOf(c)?' · '+msg('apartTag'):'');
  $('lnTx').textContent=G?P.map(x=>clean(x.text).replace(/\n/g,' ')).join(' · '):clean(c.text).replace(/\n/g,' · ');
  for(const [id,v] of [['lnS',cS(P[0])],['lnE',cE(c)]])if(document.activeElement!==$(id))$(id).value=fmtT(v);
  $('lnBack').hidden=!P.some(oneOf);$('lnPin').hidden=G;$('lnAdd').hidden=!doc.cues[doc.cues.indexOf(P[P.length-1])+1];
  for(const el of [$('lnE'),$('lnBox').querySelector('label[for=lnE]'),$('lnBox').querySelector('[data-ln=e]')])el.hidden=G;
  sbUI();
}
function lineAt(w,t){
  const c=sel;if(!c||t==null||!isFinite(t))return;
  const P=picked();
  if(P.length>1){if(w==='s')moveGrp(P,Math.round(t-cS(P[0])));return}
  if(w==='s')moveBy(c,Math.round(t-cS(c)),scope);
  else moveBy(c,Math.round(Math.max(t,cS(c)+100)-cE(c)),'or');
}
for(const [id,w] of [['lnS','s'],['lnE','e']]){
  $(id).addEventListener('change',e=>{const t=parseT(e.target.value);if(t==null){say(msg('badTime'),true);renderLine();return}lineAt(w,t)});
  $(id).addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
}
$('lnBox').addEventListener('click',e=>{const b=e.target.closest('[data-ln]');if(b)lineAt(b.dataset.ln,now)});
$('lnPin').addEventListener('click',()=>{toMan();anchorNow()});
// Reset this: the selection follows the same timing as the rest again.
function unOne(P){if(!P.some(oneOf))return;const ks=new Set(P.map(c=>c.s));setTf({...tf,one:tf.one.filter(q=>!ks.has(q[0]))},msg('followsRest',pkName(P),P.length))}
$('lnBack').addEventListener('click',()=>unOne(picked()));
$('lnAdd').addEventListener('click',addNext);
document.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('click',()=>keyMove(+b.dataset.d)));
$('offin').addEventListener('change',e=>{
  const v=parseFloat(e.target.value.replace(/\s|s$/g,'').replace('−','-').replace(',','.')),c=refCue();
  if(!isFinite(v)||!c){updOff();return}
  keyMove(Math.round(v*1000)-(cS(c)-c.s));updOff();
});
$('offin').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
$('pts').addEventListener('click',e=>{
  const rm=e.target.closest('[data-rm]');
  if(rm){
    const k=+rm.dataset.rm,p=tf.pts.filter((_,j)=>j!==k);
    if(!p.length){const q=tf.pts[0];setTf({scale:tf.scale,offset:q[1]-tf.scale*q[0],cut:tf.cut,one:tf.one,trim:tf.trim},msg('pointRemoved'))}
    else setTf({...tf,pts:p,curve:0},msg('pointRemoved'));
    return;
  }
  if(e.target.closest('[data-tm]'))return;
  const a=e.target.closest('[data-a]');if(!a)return;
  const q=tf.pts[+a.dataset.a];sel=doc.cues.find(c=>c.s===q[0])||sel;pause();seek(q[1]);render();
});
$('pts').addEventListener('change',e=>{
  const k=e.target.dataset.tm;if(k==null)return;const t=parseT(e.target.value);
  if(t==null){say(msg('badTime'),true);renderSync();return}
  const q=tf.pts[+k],r=anchorAt(tf.pts,q[0],t);setTf({...tf,pts:r.pts,curve:0},msg('pointAt',r.k+1,fmtT(r.pts[r.k][1])));
});
$('pts').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.tm!=null)e.target.blur()});
// A: the selected line (or the closest one) starts now.
function anchorNow(){
  let c=sel;
  if(!c){const a=adjusted();let b=0;a.forEach((x,i)=>{if(Math.abs(x.s-now)<Math.abs(a[b].s-now))b=i});c=doc.cues[b]}
  if(!c)return;sel=c;
  const {pts,k}=anchorAt(tf.pts,c.s,now);
  setTf({...tf,pts,curve:0},msg('pointSet',k+1,doc.cues.indexOf(c)+1,fmtT(pts[k][1])));
}

