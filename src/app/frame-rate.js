// ---- Frame rate ----
let vf='23.976',vfHow='';
function setVf(v,how){
  vf=v;vfHow=how;
  if(![...$('fTo').options].some(o=>o.value===v))$('fTo').insertAdjacentHTML('beforeend',`<option value="${esc(v)}">${esc(dec(v))}</option>`);
  $('fTo').value=v;$('vfBig').innerHTML=`<b>${esc(dec(v))}</b> fps`;const t=msg(how?'rateFrom_'+how:'rateFrom');$('vfSrc').textContent=how==='wait'||how==='vfr'?'· '+t:'';$('vfSrc').title=t;
  renderChips();
}
function renderChips(){
  // The chosen rate is read from the timing: picking one applies it at once, like the other controls, and Ctrl+Z undoes it.
  const sfOn=FPS.find(k=>Math.abs(fpsV(k)/fpsV(vf)-tf.scale)<5e-5);
  $('sfChips').innerHTML=FPS.slice(0,5).map(k=>`<button data-sf="${k}" class="${k===sfOn?'on':''}" aria-pressed="${k===sfOn}"${k===vf?` title="${msg('rateSame')}"`:''}>${dec(k)}${k===vf?`<small>${msg('rateVideoTag')}</small>`:''}</button>`).join('');
  const lock=npts()>=2;$('sfChips').querySelectorAll('button').forEach(b=>b.disabled=lock);$('fpsNote').hidden=!lock;
}
function preview(v){
  if(npts()>=2)return;
  const r=fpsV(v)/fpsV(vf)/tf.scale;if(Math.abs(r-1)<1e-9)return;
  setTf({...tf,scale:tf.scale*r,offset:tf.offset*r},v===vf?msg('rateSameDone'):msg('rateConverted',dec(v),dec(vf)));
}
function fpsOptions(){const s=$('fTo'),v=[...new Set([...FPS,...[...s.options].map(o=>o.value)])];s.innerHTML=v.map(v=>`<option value="${esc(v)}">${esc(dec(v))}</option>`).join('');s.value=vf}
fpsOptions();
$('sfChips').addEventListener('click',e=>{const b=e.target.closest('[data-sf]');if(b)preview(b.dataset.sf)});
$('vfEdit').addEventListener('click',()=>{const h=$('vfPick').hidden;$('vfPick').hidden=!h;$('vfEdit').setAttribute('aria-expanded',h)});
$('fTo').addEventListener('change',e=>setVf(e.target.value,'manual'));
$('dlMan').addEventListener('click',()=>$('save').click());
// Original / Synced: "Original" shows the file's own times; any new change goes back to "Synced".
// With a suggested fix, the switch compares the current timing with the suggested one, without applying it; otherwise, the file with the timing.
// What is shown, depending on the switch: the text over the video and the timeline blocks; the waveform doesn't change.
function shownCues(){return abOrig?doc.cues.map(c=>({...c})):abProp()?abPrev():adjusted()}
// The other version, the synced one: in "Original" it leaves its outline on the timeline.
const abSync=()=>abProp()?abPrev():adjusted();
function abProp(){return dv==='res'&&!!dgRes&&!dgFixing}
let abPC=null;
function abPrev(){const P=dgTf(dgRes),k=JSON.stringify(P)+doc.cues.length;if(abPC&&abPC.k===k)return abPC.a;const o=tf;tf=P;const a=adjusted();tf=o;abPC={k,a};return a}
function abVis(){const dlOk=doc.cues.length>0&&(!dgNull(tf)||hist.length>0),on=abProp()||dlOk;$('ab').hidden=!on;if(!on&&abOrig)abSet(false)}
function abSet(o){const ch=o!==abOrig;abOrig=o;$('ab').querySelectorAll('button').forEach(b=>b.setAttribute('aria-checked',String((b.dataset.ab==='0')===o)));if(ch&&doc.cues.length)tlSlide(()=>render());else paintNow(true)}
$('ab').addEventListener('click',e=>{const b=e.target.closest('[data-ab]'),r=$('ab').getBoundingClientRect();abSet(b?b.dataset.ab==='0':e.clientX<r.left+r.width/2)});

