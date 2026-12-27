// ---- Selection bar, in Manual on touch with a subtitle selected: after tapping a block, "Sync here" is usually off screen ----
// Shown only while the card's "Sync here" isn't visible; never while a notice is showing, and in landscape only over the panel column.
const SB=document.createElement('div');SB.className='selbar';SB.hidden=true;SB.setAttribute('role','region');SB.dataset.i18nLabel='selectedSub';
SB.innerHTML='<b></b><button type="button" data-sb="pin" data-i18n-title="pinHereTitle" data-i18n="pinHere"></button><button type="button" data-sb="back" data-i18n-title="unpinTitle" data-i18n="unpin"></button>';
document.body.appendChild(SB);
const sbTouch=matchMedia('(pointer:coarse)');let sbPinSeen=true;
function sbUI(){
  const P=picked(),box=$('lnBox'),show=sbTouch.matches&&P.length===1&&tabNow()==='man'&&!editing&&!pmOn&&!box.hidden&&!sbPinSeen&&!$('toast').classList.contains('show');
  if(SB.hidden!==!show){SB.hidden=!show;document.body.style.paddingBottom=show?'64px':''}
  if(!show)return;
  const c=P[0];SB.querySelector('b').textContent=msg('subN',doc.cues.indexOf(c)+1)+(oneOf(c)?' · '+msg('apartTag'):'');
  SB.querySelector('[data-sb=back]').hidden=!oneOf(c);
  const pr=PNL.getBoundingClientRect();SB.style.left=Math.max(8,pr.left+8)+'px';
}
new IntersectionObserver(es=>{for(const e of es)sbPinSeen=e.isIntersecting;sbUI()},{rootMargin:'0px 0px -64px 0px'}).observe($('lnPin'));
new MutationObserver(sbUI).observe($('toast'),{attributes:true,attributeFilter:['class']});
addEventListener('resize',sbUI);
SB.addEventListener('click',e=>{const b=e.target.closest('[data-sb]');if(!b)return;if(b.dataset.sb==='pin'){toMan();anchorNow()}else unOne(picked())});

