// ---- State ----
let doc={vtt:false,head:'WEBVTT',cues:[]},name=msg('sampleName'),bytes=null,encUsed='utf-8';
let tf={scale:1,offset:0},hist=[],fut=[],sel=null,now=0,src='';
// Sync points tf.pts: [time in the file, time it should show at]. None: scale and offset. One: everything moves with it. Two or more: each section between points is fitted separately.
const seg=(r,ge)=>{const p=tf.pts;let j=1;while(j<p.length-1&&(ge?r>=p[j][0]:r>p[j][0]))j++;return j};
const slope=j=>{const p=tf.pts;return(p[j][1]-p[j-1][1])/(p[j][0]-p[j-1][0])};
let pv=null,sf=null;
const K=()=>tf.scale*(pv||1);
const npts=()=>tf.pts?tf.pts.length:0;
function T(x){const p=tf.pts,n=npts();if(!n)return K()*x+tf.offset*(pv||1);if(n===1)return p[0][1]+K()*(x-p[0][0]);const j=seg(x);return p[j-1][1]+(x-p[j-1][0])*slope(j)}
function Tinv(y){const p=tf.pts,n=npts();if(!n)return(y-tf.offset*(pv||1))/K();if(n===1)return p[0][0]+(y-p[0][1])/K();let j=1;while(j<n-1&&y>p[j][1])j++;return p[j-1][0]+(y-p[j-1][1])/slope(j)}
// Each line's duration uses the scale of the section where it starts; if it starts right on a point, that of the neighboring section closest to normal speed, so it isn't stretched across a jump.
function kOf(c){if(npts()<2)return K();const k1=slope(seg(c.s)),k2=slope(seg(c.s,1));return Math.abs(Math.log(k1))<=Math.abs(Math.log(k2))?k1:k2}
const endT=c=>T(c.s)+(c.e-c.s)*kOf(c);
// What moves on top of the transform. tf.cut, "from here": [start in the file, ms] moves that line and the ones after it. tf.one, "just this": [start in the file, ms at the start, ms at the end].
const cutOf=c=>{let d=0;for(const q of tf.cut||[])if(c.s>=q[0])d+=q[1];return d};
const oneOf=c=>(tf.one||[]).find(q=>q[0]===c.s);
// tf.trim, "trimmed end": [start in the file, ms]. Set by the analysis when its fix would leave one line over the next.
const trimOf=c=>{const q=(tf.trim||[]).find(q=>q[0]===c.s);return q?q[1]:0};
const cS=c=>{const o=oneOf(c);return T(c.s)+cutOf(c)+(o?o[1]:0)};
const cE=c=>{const o=oneOf(c);return endT(c)+cutOf(c)+(o?o[2]:0)+trimOf(c)};
const adjusted=()=>doc.cues.map(c=>({...c,s:cS(c),e:cE(c)}));
// History: timing and lines, so edits can be undone too.
const keep=()=>({tf:JSON.parse(JSON.stringify(tf)),cues:doc.cues.map(c=>({...c})),sel:doc.cues.indexOf(sel),pk:isGrp()?picked().map(c=>doc.cues.indexOf(c)):null,pa:isGrp()?doc.cues.indexOf(grp.a):-1,pb:isGrp()?[...grp.base].map(c=>doc.cues.indexOf(c)):null});
// Going back to a saved state also brings back its selection, with its anchor.
function grpBack(h){const V=I=>new Set((I||[]).map(i=>doc.cues[i]).filter(Boolean)),S=V(h.pk);grp=S.has(sel)?{set:S,a:doc.cues[h.pa]||sel,b:sel,base:V(h.pb)}:null}
// A new change clears what could be redone, and closes the notice with buttons from the previous one: they would no longer do what they say.
function pushHist(k){docV++;hist.push(k);if(hist.length>100)hist.shift();fut=[];if($('toast').classList.contains('act'))actClose()}
// Work not downloaded: whatever differs from what was last opened, downloaded or copied. The sample doesn't count.
const workSig=()=>doc.cues.length&&!isSample?JSON.stringify([tf,doc.cues]):'';
let savedSig='',encPrev=$('enc').value;
const unsaved=()=>{const w=workSig();return!!w&&w!==savedSig};
// Removing the subtitles, opening others or changing the encoding discards changes: everything is saved first, and the notice offers "Undo".
function snapAll(){return{doc,name,src,bytes,encUsed,tf,hist,fut,sel,isSample,subErr,savedSig,scope,revRange,info:$('fileinfo').textContent,fmt:$('fmt').value,enc:encPrev}}
function restoreAll(k){({doc,name,src,bytes,encUsed,tf,hist,fut,sel,isSample,subErr,savedSig,scope,revRange}=k);pv=null;sf=null;$('fileinfo').textContent=k.info;$('fmt').value=k.fmt;$('enc').value=encPrev=k.enc;
  if(editing){ed0=hist.length;edSnap=keep();edKeys=new Set(doc.cues.map(cueKey))}renderChips();render();say(msg('restored'))}
const encName=e=>[...$('enc').options].find(o=>o.value===e)?.text||e;
function lostWarn(k,t){sayAct(t,[['undo',()=>restoreAll(k)]])}
addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue=''}});

function setTf(n,label){
  const nt={scale:n.scale,offset:Math.round(n.offset)};if(n.pts&&n.pts.length){nt.pts=n.pts.map(q=>[q[0],Math.round(q[1])]);if(n.curve)nt.curve=1}
  const cut=(n.cut||[]).map(q=>[q[0],Math.round(q[1])]).filter(q=>q[1]);if(cut.length)nt.cut=cut;
  const one=(n.one||[]).map(q=>[q[0],Math.round(q[1]),Math.round(q[2])]).filter(q=>q[1]||q[2]);if(one.length)nt.one=one;
  const trim=(n.trim||[]).map(q=>[q[0],Math.round(q[1])]).filter(q=>q[1]);if(trim.length)nt.trim=trim;
  if(pv){pv=null;sf=null;renderChips()}
  if(abOrig)abSet(false);
  if(JSON.stringify(nt)===JSON.stringify(tf))return;
  pushHist(keep());
  tf=nt;
  say(label||'');render();
}
let tt0=0;
// Without a keyboard, the notice names the undo button instead of the shortcut.
const NOKEYS=matchMedia('(hover:none) and (pointer:coarse)').matches,undoKey=()=>NOKEYS?msg('undoButton'):'Ctrl+Z';
let privSaid=false;
// A notice with buttons doesn't close by itself (WCAG 2.2.1): any of its buttons, Esc, another notice or the next change close it.
// If it closes with focus inside, focus returns to where it was.
let actBack=null;
const TI={i:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',w:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17h.01"/>'};
const tIcon=k=>`<svg class="ti" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TI[k]}</svg>`;
// What the notice says is read by two separate regions, without the buttons: status and, for errors, alert.
function tLive(t,err){const r=$(err?'talert':'tlive');r.textContent='';setTimeout(()=>{r.textContent=t},0)}
// Places the notice in the header gap between the end of the title and the buttons.
function tPlace(){const m=$('toast'),bar=document.querySelector('.work>.bar'),f=bar?.querySelector('.files'),h=bar?.querySelector('h1');
  if(innerWidth<=600||!f||!h||!bar.offsetHeight){for(const v of ['--tt','--tr','--tw'])m.style.removeProperty(v);return}
  const br=bar.getBoundingClientRect(),fr=f.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(h);const hr=rg.getBoundingClientRect();
  m.style.setProperty('--tt',Math.max(8,br.top+br.height/2-22)+'px');m.style.setProperty('--tr',Math.max(12,innerWidth-fr.left+12)+'px');m.style.setProperty('--tw',Math.max(280,fr.left-hr.right-36)+'px')}
addEventListener('resize',()=>{if($('toast').classList.contains('show'))tPlace()});
function actClose(){const m=$('toast');clearTimeout(tt0);const back=m.contains(document.activeElement)?actBack:null;const inside=m.contains(document.activeElement);m.classList.remove('show','act');actBack=null;if(back&&back.isConnected)back.focus({preventScroll:true});else if(inside)document.activeElement.blur()}
// A notice with buttons: the first is the main action; ✕ closes it. text() returns the text or [title, detail]; each action is
// [text key, what it does, text argument]. That way the notice can be written again when the language changes.
let toastAct=null;
function toastRelabel(){const m=$('toast');for(const k of['tlive','talert','dglive'])$(k).textContent='';
  if(m.classList.contains('show')&&m.classList.contains('act')&&toastAct)sayAct(...toastAct);else{say('');m.replaceChildren()}}
function sayAct(text,acts){const m=$('toast'),t=text();toastAct=[text,acts];clearTimeout(tt0);tPlace();const [h,d]=Array.isArray(t)?t:[t];
  m.innerHTML=tIcon('i');const tx=document.createElement('div');tx.className='tx';if(d){const b=document.createElement('b'),sp=document.createElement('span');b.textContent=h;sp.textContent=d;tx.append(b,sp)}else tx.textContent=h;m.append(tx);
  const box=document.createElement('div');box.className='acts';
  acts.forEach(([k,f,x],i)=>{const b=document.createElement('button');b.type='button';b.textContent=msg(k,x);b.dataset.act=k;if(i===0&&acts.length>1)b.className='pri';b.addEventListener('click',()=>{actClose();f()});box.append(b)});
  const x=document.createElement('button');x.type='button';x.className='tx2';x.title=msg('dismiss');x.setAttribute('aria-label',x.title);x.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';x.addEventListener('click',actClose);box.append(x);m.append(box);
  m.className='toast act show';const u=acts.some(([k])=>k==='undo');tLive((d?h+'. '+d:h)+(u&&!NOKEYS?' '+msg('undoHint'):''))}
// While a notice with "Undo" is showing, Ctrl+Z does the same as that button.
function actUndo(){const m=$('toast');if(!m.classList.contains('act')||!m.classList.contains('show'))return false;const b=m.querySelector('[data-act=undo]');if(!b)return false;b.click();return true}
$('toast').addEventListener('focusin',e=>{if(!$('toast').classList.contains('act'))return;clearTimeout(tt0);if(!$('toast').contains(e.relatedTarget))actBack=e.relatedTarget});
$('toast').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('toast').classList.contains('act')){e.preventDefault();e.stopPropagation();actClose()}});
function say(t,err){const m=$('toast');clearTimeout(tt0);if(!t){m.classList.remove('show','act');return}tPlace();m.innerHTML=tIcon(err?'w':'i');const tx=document.createElement('div');tx.className='tx';tx.textContent=t;m.append(tx);m.className='toast show'+(err?' err':'');tLive(t,err);tt0=setTimeout(()=>m.classList.remove('show'),err?6000:2800)}

