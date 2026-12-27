// ---- Long press (touch and pen): extends the selection to that subtitle, like Shift+click ----
// On timeline blocks and list rows. 500 ms without moving more than 10 px; it isn't armed right after scrolling, so the tap that
// stops the momentum doesn't select anything. On the selection, in the timeline, you can press, wait and drag: it only applies
// if you lift without moving. On one inside the range, it shrinks the range to it.
const LP_MS=500,LP_PX=10,LP_SCROLL=250;
let lp=null,lpPend=null,lpDone=0,lpScr=0,lastPt='mouse';
function lpStop(){if(lp){clearTimeout(lp.t);lp=null}}
function lpIdx(t){const b=t.closest?.('#tlw .cb');if(b)return abOrig?null:{i:+b.dataset.i,tl:true};const r=t.closest?.('#guion .gl[data-i]');return r&&!t.closest('textarea,button,input')?{i:+r.dataset.i,tl:false}:null}
function lpFire(){
  if(!lp)return;const q=lp;lp=null;
  const c=doc.cues[q.i];if(!c)return;
  if(q.tl&&drag&&drag.kind!=='pan'&&picked().includes(c)){lpPend=q;return}
  lpApply(q);
}
function lpApply(q){
  const c=doc.cues[q.i];if(!c)return;lpDone=Date.now();smOn();
  if(drag){if(drag.tf0&&drag.moved)tf=drag.tf0;drag=null;dragLabel(0,'');guide(null);tlw.classList.remove('panning')}
  const before=picked().map(x=>x.s).join();
  if(sel&&doc.cues.includes(sel))pickTo(c);else{grp=null;sel=c}
  if(!q.tl)gClick=true;
  seek(cS(sel||c)+1);render();
  if(picked().map(x=>x.s).join()===before)return;
  try{navigator.vibrate?.(15)}catch(_){}
  const el=q.tl?tlw.querySelector(`.cb[data-i="${q.i}"]`):gRowEl(q.i);if(el){el.classList.remove('lp');void el.offsetWidth;el.classList.add('lp');setTimeout(()=>el.classList.remove('lp'),220)}
  const P=picked(),t=P.length>1?msg('nSelected',pkName(P),P.length):msg('oneSelected',pkName(P));
  // In the timeline the card is usually off screen, so a short notice says it, unless one with buttons is showing. In the list, the card says it.
  if(q.tl&&!$('toast').classList.contains('act'))say(t);else tLive(t);
}
addEventListener('scroll',()=>{if(mode==='stop'&&Date.now()-gAuto>150)lpScr=Date.now()},{capture:true,passive:true});
addEventListener('pointerdown',e=>{
  lastPt=e.pointerType;lpDone=0;lpPend=null;if(lp){lpStop();return}
  if(e.pointerType==='mouse'||!e.isPrimary||Date.now()-lpScr<LP_SCROLL)return;
  const q=lpIdx(e.target);if(!q)return;
  lp={...q,x:e.clientX,y:e.clientY,id:e.pointerId,t:setTimeout(lpFire,LP_MS)};
},true);
addEventListener('pointermove',e=>{if(lp&&e.pointerId===lp.id&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>LP_PX)lpStop()},true);
addEventListener('pointerup',()=>{lpStop();const q=lpPend;lpPend=null;if(q&&!drag?.moved){drag=null;lpApply(q)}else if(lpDone)drag=null},true);
addEventListener('pointercancel',()=>{lpStop();lpPend=null},true);
// After a long press, neither the mouse events that follow the finger, nor the click on lifting it, nor the system menu do anything else.
addEventListener('touchend',e=>{if((lpDone||lpPend)&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
addEventListener('click',e=>{if(lpDone&&Date.now()-lpDone<1500){lpDone=0;e.stopPropagation();e.preventDefault()}},true);
addEventListener('contextmenu',e=>{if(lastPt==='mouse'||!lpIdx(e.target))return;e.preventDefault();if(lp)lpFire()},true);
// How it is discovered: a short notice, just once, the first time a subtitle is selected with a finger.
function lpHint(){
  if(lastPt!=='touch'||!sel||isGrp()||$('toast').classList.contains('act'))return;
  try{if(localStorage.getItem('ssLp'))return;localStorage.setItem('ssLp','1')}catch(_){return}
  say(msg('longPressHint'));
}
