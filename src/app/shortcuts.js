// ---- Keyboard shortcuts ----
function keyRows(){$('keyrows').innerHTML=msg('shortcutRows').map(([k,d])=>`<tr role="row"><td class="k" role="cell">${k.split(' · ').map(x=>`<span class="kc">${x.split(' + ').map(y=>`<kbd>${esc(y)}</kbd>`).join(' + ')}</span>`).join(' · ')}</td><td role="cell">${esc(d)}</td></tr>`).join('')}
keyRows();
let khBack=null;
function keyHelp(show){const h=$('keyhelp');show=show??h.hidden;if(show===!h.hidden)return;h.hidden=!show;$('keys').setAttribute('aria-expanded',show);
  if(show){khBack=document.activeElement;h.focus({preventScroll:true})}else{const b=h.contains(document.activeElement)||document.activeElement===document.body?khBack:null;khBack=null;if(b&&b.isConnected)b.focus({preventScroll:true})}}
$('keyhelp').addEventListener('keydown',e=>{if(e.key!=='Tab')return;const f=[$('keyhelp'),...$('keyhelp').querySelectorAll('button,a')],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()});
$('keys').addEventListener('click',()=>keyHelp());$('keysX').addEventListener('click',()=>keyHelp(false));
// A time field stores its value on focus: Esc restores it instead of applying what was typed.
const TMF='#lnS,#lnE,#offin,[data-tm]';
document.addEventListener('focusin',e=>{if(e.target.matches?.(TMF))e.target._v0=e.target.value},true);
const typing=el=>el&&(el.tagName==='TEXTAREA'||el.tagName==='SELECT'||el.isContentEditable||(el.tagName==='INPUT'&&!/^(range|checkbox|radio|button|file)$/.test(el.type)));
addEventListener('keydown',e=>{
  const el=document.activeElement;
  if(e.key==='Escape'&&drag){e.preventDefault();dragCancel();return}
  if(e.key==='Escape'&&pmOn&&!$('pmo').hidden){e.preventDefault();$('pmo').hidden=true;$('pmAa').setAttribute('aria-expanded','false');$('pmAa').focus();return}
  if(e.key==='Escape'&&pmOn&&!fsEl()){e.preventDefault();pmLeave();return}
  if(e.key==='Escape'){if(!$('optbox').hidden){opts(false);e.preventDefault()}else if(!$('keyhelp').hidden){keyHelp(false);e.preventDefault()}else if(typing(el)){if(el.matches(TMF)&&el._v0!=null)el.value=el._v0;el.blur()}else if(fixSee>=0)fixOff();else if(isGrp()){grp=null;render()}else if(sel){sel=null;render()}else if(['res','nc','warn','ok'].includes(dv)&&!dgTok)dgClose();else if(editing)setWm(edPrev);return}
  // Ctrl+Enter also splits from the text, at the cursor.
  if(editing&&(e.ctrlKey||e.metaKey)&&!e.altKey&&e.key==='Enter'&&(!typing(el)||el.classList.contains('gtx'))){e.preventDefault();if(typing(el)){caretKeep(el);textDone()}splitSel();return}
  // Alt+↑ / Alt+↓ from the text: saves what was typed and goes to the previous or next subtitle, with the cursor in its text.
  if(editing&&e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')&&el&&el.classList.contains('gtx')){e.preventDefault();textDone();render();jumpSub(e.key==='ArrowUp'?-1:1);focusText();return}
  if(typing(el))return;
  const ag=e.getModifierState?.('AltGraph')||(e.ctrlKey&&e.altKey&&e.key==='\\');
  if(ag&&e.key==='\\'){e.preventDefault();setZoom(0,0,0);return}
  if((e.ctrlKey||e.metaKey)&&!e.altKey){const z=e.key.toLowerCase();if(z==='z'&&!e.shiftKey){e.preventDefault();if(!actUndo())undoAny()}else if((z==='z'&&e.shiftKey)||z==='y'){e.preventDefault();redo()}else if(z==='a'&&!e.shiftKey&&!pmOn&&doc.cues.length&&(editing||wm==='man')){e.preventDefault();pickAll()}return}
  if(e.altKey)return;
  if(el?.type==='range'&&/^Arrow/.test(e.key)&&!pmOn)return;
  // In the movie only the viewing keys work: play, jump 5 s, previous and next subtitle, mute and exit to the editor (F).
  if(pmOn){const k=e.key;let ok=true;
    if(e.code==='Space'||k==='k'||k==='K'){if(!e.repeat)toggle()}
    else if(k==='ArrowLeft')seek(Math.max(0,now-5000));else if(k==='ArrowRight')seek(Math.min(dur(),now+5000));
    else if(k==='ArrowUp')jumpSub(-1);else if(k==='ArrowDown')jumpSub(1);
    else if(k==='m'||k==='M'){vid.muted=!vid.muted;muteUI()}
    else if(k==='f'||k==='F')pmLeave();else if(k==='p'||k==='P')pmLeave(pmFrom,true);
    else ok=false;
    if(ok){e.preventDefault();pmUI();pmWake()}return}
  if((e.key==='p'||e.key==='P')&&!e.ctrlKey&&!e.metaKey){e.preventDefault();pmEnter();return}
  const k=e.key,c=e.code;let ok=true;
  if(c==='Space'){if(!e.repeat)toggle()}
  else if(k==='k'||k==='K')pause();
  else if(k==='l'||k==='L')play(mode==='fwd'?Math.min(rate*2,8):1);
  else if(k==='j'||k==='J')reverse(mode==='rev'?Math.min(rate*2,8):1);
  else if(k==='ArrowLeft')step(e.shiftKey?-5:-1);
  else if(k==='ArrowRight')step(e.shiftKey?5:1);
  else if(e.shiftKey&&(k==='ArrowUp'||k==='ArrowDown')){if(sel)growSel(k==='ArrowUp'?-1:1)}
  else if(k==='ArrowUp')jumpSub(-1);
  else if(k==='ArrowDown')jumpSub(1);
  else if(k==='Home'){pause();seek(0)}
  else if(k==='End'){pause();seek(dur())}
  // In Edit, Enter or F2 go to the selected subtitle's text.
  else if(editing&&(k==='Enter'||k==='F2')&&!(el&&el.closest&&el.closest('button,a,summary'))){if(sel)focusText();else ok=false}
  // In Edit, A, I, O and D do nothing: timing everything belongs to Manual. Comma and period move the selection.
  else if(editing&&(k==='a'||k==='A'||k==='d'||k==='D'||k==='Enter'))ok=false;
  else if(c==='Comma')keyMove(e.shiftKey?-1000:-100);
  else if(c==='Period')keyMove(e.shiftKey?1000:100);
  else if(k==='a'||k==='A'){toMan();anchorNow()}
  else if((k==='b'||k==='B')&&!$('ab').hidden&&!editing)abSet(!abOrig);
  else if(k==='e'||k==='E')setWm(editing?edPrev:'edit');
  else if(k==='d'||k==='D')dgGo();
  else if(k==='Enter'&&dgRes&&dv==='res'&&!(el&&el.closest&&el.closest('button,a,summary')))dgApply();
  // I, O, 1, 2 and 3 belong to Manual: from Auto they switch to it, like A.
  else if(!editing&&sel&&(k==='i'||k==='I')){toMan();lineAt('s',now)}
  else if(!editing&&sel&&(k==='o'||k==='O')){toMan();lineAt('e',now)}
  else if(!editing&&['1','2','3'].includes(k)){toMan();pickScope(['all','from','one'][+k-1])}
  else if(editing&&(k==='n'||k==='N'))addCue();
  else if(editing&&(k==='Delete'||k==='Backspace')&&sel)delSel();
  else if(editing&&(k==='u'||k==='U')&&sel)joinSel();
  else if(k==='+'||k==='=')setZoom(pps*1.6);
  else if(k==='-'||k==='_')setZoom(pps/1.6);
  else if(k==='\\')setZoom(0,0,0);
  else if(k==='f'||k==='F')fullscreen();
  else if(k==='m'||k==='M'){vid.muted=!vid.muted;muteUI()}
  else if(k==='?')keyHelp();
  else ok=false;
  if(ok)e.preventDefault();
});
// Keep Space from pressing the focused button
addEventListener('keyup',e=>{if(e.code==='Space'&&!typing(document.activeElement))e.preventDefault()},true);

