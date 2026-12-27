// ---- Edit ----
// The selected subtitle's text: always the one in its card, in the list. With all the text selected.
function focusText(){setTimeout(()=>{const t=G.querySelector('.gl.sel .gtx');if(!t)return;t.focus({preventScroll:true});t.select();gShow(+t.closest('.gl').dataset.i,false,null,true)},0)}
function renderEdit(){
  if(!(!!sel&&doc.cues.includes(sel)))sel=null;
  edCountUI();frUI();
}
let edKeep=null;
// The tab counts the changed subtitles, the same as "N changed"; "Discard changes" shows up as soon as there is something to undo.
function edCountUI(extra=0){const t=edCountTxt(extra);$('edCount').textContent=t;$('edDrop').hidden=!t;const n=nChanged();$('edTabN').textContent=n?String(n):'';$('sw').querySelector('[data-wm=edit]').setAttribute('aria-label',n?msg('editChanged',n):msg('edit'))}
// Typing happens in the card: the text over the video, the block and the counters change along with it.
function textIn(v){if(!sel)return;sel.text=v;win='';drawTL(true);curIdx=-2;paintNow();edCountUI(edKeep&&edKeep.cues[edKeep.sel]?.text!==v?1:0);gTools()}
// On leaving the text, the list isn't rebuilt: the row is updated in place, so a click on another row isn't lost.
function textDone(){
  if(edKeep&&edKeep.cues[edKeep.sel]?.text!==sel?.text)pushHist(edKeep);
  edKeep=null;renderEdit();$('undo').disabled=!hist.length;gFix();
}
// Find and replace: case-insensitive; what is typed in "Replace with" goes in as is.
const frRe=()=>{const q=$('frQ').value;return q?new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'):null};
const frHas=(c,re)=>{re.lastIndex=0;return re.test(c.text)};
function frUI(){
  const re=frRe(),n=re?doc.cues.filter(c=>frHas(c,re)).length:0;
  $('frAll').disabled=!n;$('frAll').textContent=n?msg('replaceAllN',n):msg('replaceAll');$('frAll').title=n?msg('replaceAllTitle',n):'';$('frOne').disabled=!(re&&sel&&frHas(sel,re));
  gTools();
}
// The next (Enter, ˅) or previous (Shift+Enter, ˄) match.
function frNext(d=1){
  const re=frRe();if(!re)return false;const a=doc.cues,L=a.length,i0=sel?a.indexOf(sel):d>0?-1:L;
  for(let k=1;k<=L;k++){const c=a[((i0+d*k)%L+L)%L];if(frHas(c,re)){sel=c;seek(cS(c)+1);render();return true}}
  return false;
}
$('frQ').addEventListener('input',()=>{frUI();render()});
$('frQ').addEventListener('search',()=>{frUI();render()});
// Enter, in either field, means "Next", and Shift+Enter "Previous": it never replaces.
['frQ','frR'].forEach(id=>$(id).addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopPropagation();frNext(e.shiftKey?-1:1)}}));
// Esc in the search field: with text in it, clears it and brings back the whole list; when empty, leaves the field.
$('frQ').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('frQ').value){e.preventDefault();e.stopPropagation();$('frQ').value='';frUI();render()}});
$('gPrev').addEventListener('click',()=>frNext(-1));$('gNext').addEventListener('click',()=>frNext(1));
$('frOne').addEventListener('click',()=>{
  const re=frRe();if(!re||!sel||!frHas(sel,re))return;const k=keep(),r=$('frR').value;
  sel.text=sel.text.replace(re,()=>r);pushHist(k);say(msg('subChanged',doc.cues.indexOf(sel)+1));render();frNext();
});
$('frAll').addEventListener('click',()=>{
  const re=frRe();if(!re)return;const k=keep(),r=$('frR').value;let n=0;
  for(const c of doc.cues)if(frHas(c,re)){c.text=c.text.replace(re,()=>r);n++}
  if(!n)return;pushHist(k);sayUndo(msg('subsChanged',n));render();
});
const sayUndo=t=>say(msg('undoWith',t,undoKey()));
function delSel(){
  if(!sel)return;const P=picked();if(P.length>1){delGrp(P);return}const k=keep(),i=doc.cues.indexOf(sel);
  if(doc.cues.length<2){say(msg('cantDeleteOnly'),true);return}
  if(tf.one)tf={...tf,one:tf.one.filter(q=>q[0]!==sel.s)};
  tf=noTrim(tf,[sel.s]);
  doc.cues.splice(i,1);sel=doc.cues[Math.min(i,doc.cues.length-1)];pushHist(k);
  sayUndo(msg('subDeleted',i+1));render();
}
// Delete with a range: the whole range goes, as a single undo step, with a notice that can undo it.
function delGrp(P){
  if(P.length>=doc.cues.length){say(msg('cantDeleteAll'),true);return}
  const k=keep(),n=P.length,ks=new Set(P.map(c=>c.s)),i=doc.cues.indexOf(P[0]);
  if(tf.one)tf={...tf,one:tf.one.filter(q=>!ks.has(q[0]))};
  tf=noTrim(tf,ks);
  doc.cues=doc.cues.filter(c=>!P.includes(c));grp=null;sel=doc.cues[Math.min(i,doc.cues.length-1)];pushHist(k);
  render();sayAct(()=>msg('rangeDeleted',msg('subRange',i+1,i+n)),[['undo',undo]]);
}
// A new subtitle that starts at t0 and ends at t1, already corrected. It inherits the cuts of the previous one.
function insertAt(t0,t1){
  const k=keep(),A=new Set((tf.pts||[]).map(q=>q[0]));let prev=null;for(const c of doc.cues)if(cS(c)<=t0)prev=c;
  let s=Math.round(Tinv(t0-(prev?cutOf(prev):0)));if(prev)s=Math.max(s,prev.s+1);while(A.has(s)||doc.cues.some(x=>x.s===s))s++;
  const c={id:'',s,e:s,set:'',text:msg('newSubText')};c.e=Math.round(s+(t1-t0)/kOf(c));
  doc.cues.push(c);doc.cues.sort((a,b)=>a.s-b.s);sel=c;pushHist(k);
  sayUndo(msg('subAdded',doc.cues.indexOf(c)+1));render();focusText();
}
// "+ Add" and N: with a selection, in the gap after it; with nothing selected, at the playhead.
// It lasts between half a second and two, and never overlaps another: if it doesn't fit, it says so and isn't created.
const NEW_MIN=500,NEW_MAX=2000,NEW_GAP=50;
function addCue(){
  if(!editing)setWm('edit');
  const A=adjusted(),P=picked(),last=P.length?P[P.length-1]:null,t0=last?A[doc.cues.indexOf(last)].e+100:now;
  const nx=Math.min(...A.filter(x=>x.s>=t0-NEW_GAP).map(x=>x.s),Infinity),t1=Math.min(t0+NEW_MAX,nx-NEW_GAP);
  if(A.some(x=>x.s<t0+NEW_GAP&&x.e>t0-NEW_GAP&&x.s<t1)||t1-t0<NEW_MIN){
    say(!last?msg('noGapHere'):P.length>1?msg('noGapAfterMany'):msg('noGapAfter',doc.cues.indexOf(last)+1),true);return}
  grp=null;insertAt(t0,t1);
}
// Split and merge. The first one keeps its start in the file, which is the key of tf.cut and tf.one, and the times on
// screen don't change: what the file can't express on its own is kept in tf.one. The list isn't reordered.
const SPLIT_MIN=300;
let edCaret=null;
function caretKeep(t){if(t&&t.classList&&t.classList.contains('gtx')&&sel)edCaret={c:sel,p:t.selectionStart}}
document.addEventListener('focusout',e=>caretKeep(e.target),true);
// Without the trimmed end of those lines: when deleted, or when split or merged, which moves it to tf.one with their end.
function noTrim(t,ks){if(!t.trim)return t;ks=new Set(ks);const r=t.trim.filter(q=>!ks.has(q[0])),n={...t};if(r.length)n.trim=r;else delete n.trim;return n}
const normOne=one=>one.map(q=>[q[0],Math.round(q[1]),Math.round(q[2])]).filter(q=>q[1]||q[2]);
function splitSel(){
  if(!editing||!sel)return;
  if(isGrp()){say(msg('splitOne'),true);return}
  const c=sel,i=doc.cues.indexOf(c),nx=doc.cues[i+1],a=cS(c),b=cE(c),tx=c.text,L=tx.length;
  if(b-a<2*SPLIT_MIN||c.e-c.s<2){say(msg('splitShort'),true);return}
  let p=edCaret&&edCaret.c===c?edCaret.p:-1;const fromCaret=p>0&&p<L&&!!tx.slice(0,p).trim()&&!!tx.slice(p).trim();if(!fromCaret)p=-1;
  // When: the playhead if it falls inside and leaves something on each side; otherwise, in proportion to the text.
  let t=now>=a+SPLIT_MIN&&now<=b-SPLIT_MIN?now:null;
  if(p<0){
    const nl=[];for(let k=1;k<L;k++)if(tx[k]==='\n')nl.push(k);
    if(nl.length===1)p=nl[0];
    else{const want=t==null?L/2:L*(t-a)/(b-a);let best=-1;for(let k=1;k<L;k++)if(/\s/.test(tx[k])&&(best<0||Math.abs(k-want)<Math.abs(best-want)))best=k;p=best}
  }
  const t1=p>0?tx.slice(0,p).trim():'',t2=p>0?tx.slice(p).trim():'';
  if(!t1||!t2){say(msg('splitWhere'),true);return}
  if(t==null)t=Math.min(b-SPLIT_MIN,Math.max(a+SPLIT_MIN,a+(b-a)*p/L));
  // In the file, the split goes at the same proportion and before the start of the next one.
  const A=new Set((tf.pts||[]).map(q=>q[0]));let s2=Math.round(c.s+(c.e-c.s)*(t-a)/(b-a));
  s2=Math.max(c.s+1,Math.min(s2,c.e-1));if(nx)s2=Math.min(s2,nx.s-1);
  while(s2<=c.s||A.has(s2)||doc.cues.some(x=>x!==c&&x.s===s2)){s2++;if(nx&&s2>=nx.s||s2>=c.e){say(msg('splitNoRoom'),true);return}}
  const k=keep(),o=oneOf(c),cut=cutOf(c);
  const c1={...c,e:s2,text:t1},c2={id:'',s:s2,e:c.e,set:c.set,text:t2};
  const one=(tf.one||[]).filter(q=>q[0]!==c.s);
  const out1=t-(endT(c1)+cut),in2=t-(T(s2)+cutOf(c2)),out2=b-(endT(c2)+cutOf(c2));
  one.push([c.s,o?o[1]:0,out1],[s2,in2,out2]);
  const no=normOne(one);tf=noTrim({...tf},[c.s]);if(no.length)tf.one=no;else delete tf.one;
  Object.assign(c,c1);doc.cues.splice(i+1,0,c2);sel=c2;edCaret=null;pushHist(k);
  sayUndo(msg('subSplit',i+1));render();
  if(fromCaret){const l=G.querySelector('.gl.sel .gtx');if(l){l.focus({preventScroll:true});l.setSelectionRange(0,0)}}
}
function joinSel(){
  if(!editing||!sel)return;
  if(isGrp()){say(msg('joinOne'),true);return}
  const c=sel,i=doc.cues.indexOf(c),n=doc.cues[i+1];
  if(!n){say(msg('joinLast'),true);return}
  const k=keep(),o=oneOf(c),b=Math.max(cE(c),cE(n)),j={...c,e:Math.max(c.e,n.e),text:[c.text.trim(),n.text.trim()].filter(Boolean).join('\n')};
  const one=(tf.one||[]).filter(q=>q[0]!==c.s&&q[0]!==n.s);
  one.push([c.s,o?o[1]:0,b-(endT(j)+cutOf(j))]);
  const no=normOne(one);tf=noTrim({...tf},[c.s,n.s]);if(no.length)tf.one=no;else delete tf.one;
  Object.assign(c,j);doc.cues.splice(i+1,1);edCaret=null;pushHist(k);
  sayUndo(msg('subsJoined',i+1,i+2));render();
}
$('edAdd').addEventListener('click',addCue);

