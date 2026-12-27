// ---- What moves ----
var hovC=null;
// What a drag would move right now, in Manual: null if everything, or if there is nowhere to start from.
function movSet(){if(abOrig||editing||tabNow()!=='man'||!doc.cues.length)return null;const P=picked(),h=hovC&&doc.cues.includes(hovC)?hovC:null;
  if(P.length>1&&(!h||P.includes(h)))return{P,how:'one'};const r=h||(sel&&doc.cues.includes(sel)?sel:null);if(!r||scope==='all')return null;
  if(scope==='one')return{P:[r],how:'one'};const i=doc.cues.indexOf(r);return i?{P:doc.cues.slice(i),how:'from'}:null}
// Keys 1, 2 and 3 during a Manual drag change what moves.
function dragScope(v){if(!drag||!drag.tf0||drag.ap)return false;
  if(drag.P){if(v==='one')return true;drag.org=drag.P[0];sel=drag.P[0];drag.P=null;grp=null}
  else if(drag.kind!=='sync'){if(v==='one')return true;drag.kind='sync'}
  drag.sc=v;setScope(v);if(drag.moved)dragAt(drag.cx);return true}
addEventListener('keydown',e=>{const v={1:'all',2:'from',3:'one'}[e.key];if(v&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&dragScope(v)){e.preventDefault();e.stopImmediatePropagation()}},true);
// If the Manual bar covers the block just selected (the row pushes the timeline down), the page scrolls up just enough,
// once per selection and never during a drag.
var sbClrFor=null;
function sbClear(){const c=sel&&doc.cues.includes(sel)?sel:null;if(!c||c===sbClrFor||drag)return;
  requestAnimationFrame(()=>{if(SB.hidden||drag)return;const b=$('trk').querySelector(`.cb[data-i="${doc.cues.indexOf(c)}"]`);if(!b)return;sbClrFor=c;
    const r=b.getBoundingClientRect(),s=SB.getBoundingClientRect(),o=Math.ceil(r.bottom+8-s.top);if(o>0&&r.top-o>=0)scrollBy(0,o)})}
// Where the selector goes: on phones, in a row above the timeline (in landscape, below the transport controls); on desktop, in the
// overview row, without taking height from the video, or in the panel if the timeline is under 700 px wide. When selecting several
// outside Manual, always in the row: "Done" goes inside it and the Manual panel isn't visible.
const scDesk=matchMedia('(min-width:900px) and (min-height:560px)'),scHome=$('lnBox');
function scPlace(){const s=$('scrow');let w;
  if(scDesk.matches)w=document.querySelector('.tlzone').clientWidth>=700||(selMode&&(editing||tabNow()!=='man'))?'inov':'inpn';else w=gLand.matches?'inv':'intl';
  if(s.dataset.w===w)return;s.dataset.w=w;s.classList.remove('inov','inpn','inv','intl');s.classList.add(w);
  if(w==='inov')document.querySelector('.ovrow .zctl').before(s);else if(w==='inpn')scHome.before(s);
  else if(w==='inv')document.querySelector('.vcol').appendChild(s);else $('tlw').before(s);
  ovKey='';if(doc.cues.length)requestAnimationFrame(()=>drawTL(true))}
for(const q of[window,scDesk,gLand])q.addEventListener(q===window?'resize':'change',()=>scShow());
