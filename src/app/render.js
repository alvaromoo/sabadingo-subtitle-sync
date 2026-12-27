// ---- Rendering ----
function span(){const a=adjusted();let m=0;for(const c of doc.cues)m=Math.max(m,c.e);for(const c of a)m=Math.max(m,c.e);if(!vid.hidden&&isFinite(vid.duration))m=Math.max(m,vid.duration*1000);return Math.max(m+2000,10000)}
let curIdx=-1,abOrig=false;
function paintNow(f){
  const a=adjusted();
  const i=a.findIndex(c=>now>=c.s&&now<c.e),on=c=>now>=c.s&&now<c.e;
  // Overlapping subtitles are all shown, one below another, as in a player.
  paintSubs($('sub'),(abOrig?doc.cues:abProp()?abPrev():a).filter(on));$('sub').classList.toggle('orig',abOrig);
  $('tc').textContent=fmtT(now);
  curIdx=i;
  if(f||mode!=='stop')follow();
  drawTL();markCur();updOff();gFollow();
}
function render(){
  if(sel!==navC||(sel&&Math.abs(now-Math.max(0,cS(sel)))<2)){navC=sel;navT=now}
  $('screen').classList.toggle('hassub',doc.cues.length>0);
  if(typeof dgUI==="function")dgUI();
  $('dur').textContent=fmtT(dur());
  // Those that would land before zero: the status line says so.
  let neg=0;for(const c of adjusted())if(c.s<0)neg++;
  const sc=tf.scale===1?'':` · ×${dec(tf.scale.toFixed(5))}`,n=npts();
  const nc=(tf.cut||[]).length,no=(tf.one||[]).length,mv=[nc?msg('cutsMoved',nc):'',no?msg('onesMoved',no):''].filter(Boolean);
  const base=n?msg('points',n)+(n===1?sc:''):tf.scale===1&&tf.offset===0?(mv.length?'':msg('noTiming')):`${signS(tf.offset)} s${sc}`;
  // "Reset timing" can only be pressed when there is something to reset.
  $('reset').disabled=!n&&tf.scale===1&&tf.offset===0&&!mv.length;
  // What was moved is a button that names each case in a tooltip; the timing part, .sb, is hidden next to "Download".
  const sb=(pv?msg('trying',dec(sf))+' · ':'')+(base||''),mk=mv.map((t,k)=>`<button type="button" class="mvk" data-mv="${nc&&!k?'cut':'one'}" aria-controls="dgTipx" aria-expanded="false">${t}</button>`);
  const st=$('state');st.innerHTML=(sb?`<span class="sb">${esc(sb)}${mk.length?' · ':''}</span>`:'')+mk.join('<span class="sep"> · </span>');
  if(neg&&!editing)st.insertAdjacentHTML('beforeend',(st.innerHTML?'<span class="sep"> · </span>':'')+`<button type="button" class="mvk ngk" data-mv="neg" aria-controls="dgTipx" aria-expanded="false">${msg('beforeStart',neg)}</button>`);
  st.classList.toggle('hasmv',mk.length>0||(neg>0&&!editing));st.querySelectorAll('.mvk').forEach(mvBind);
  // In Manual, with several selected, the selector is "Just these", and it stays on "Just this" once they are dropped.
  if(isGrp()&&tabNow()==='man')scope='one';
  scopeUI();
  $('undo').disabled=!hist.length;
  renderSync();renderEdit();renderChips();ovKey='';
  curIdx=-2;win='';gRender();paintNow();
}

