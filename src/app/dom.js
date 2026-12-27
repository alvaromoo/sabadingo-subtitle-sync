const $=id=>document.getElementById(id);
// The subtitle list in Edit (its code is under "---- Subtitle list ----").
const G=$('guion');let gKey='',gSel=null,gCh=false,gRepOpen=false,gCurI=-1,gTg=-1,gUser=0,gAuto=0,gAnim=0,gTok=0,gClick=false,gBefore=null,gIdx=null,gPad=0,gTop=0,gBot=0,docV=0;
const GMINI=112,gLand=matchMedia('(max-height:559px) and (orientation:landscape) and (min-width:600px)');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>s.replace(/<[^>]+>/g,'').replace(/\{\\[^}]*\}/g,'');
// The file's formatting that is shown: only <i>, <b> and <u>, as runs of text with their format; other tags and {\an8} are removed, as in clean.
function fmtParts(t){const out=[],f={i:0,b:0,u:0};t=String(t).replace(/\{\\[^}]*\}/g,'');let last=0,m;const re=/<[^>]+>/g;
  while((m=re.exec(t))){if(m.index>last)out.push({t:t.slice(last,m.index),...f});last=re.lastIndex;const g=/^<\s*(\/?)\s*([ibu])\s*>$/i.exec(m[0]);if(g)f[g[2].toLowerCase()]=g[1]?0:1}
  if(last<t.length)out.push({t:t.slice(last),...f});return out}
// That formatting as HTML, with the text escaped (and, if given, highlighted by hl); never the file's own HTML.
function fmtHtml(t,hl=esc){return fmtParts(t).map(p=>{let h=hl(p.t);if(p.u)h=`<u>${h}</u>`;if(p.b)h=`<b>${h}</b>`;if(p.i)h=`<i>${h}</i>`;return h}).join('')}
// Paints one or more subtitles in the element, one below another, with their formatting; the text goes in as text nodes.
function paintSubs(el,cs){el.replaceChildren();cs.forEach((c,k)=>{if(k)el.append('\n');for(const p of fmtParts(c.text)){let n=document.createTextNode(p.t);for(const g of['u','b','i'])if(p[g]){const w=document.createElement(g);w.append(n);n=w}el.append(n)}})}
// For the iPhone's native track: the text of a VTTCue, with the same three tags.
function vttText(t){return fmtParts(t).map(p=>{let h=p.t.replace(/&/g,'&amp;').replace(/</g,'&lt;');for(const g of['u','b','i'])if(p[g])h=`<${g}>${h}</${g}>`;return h}).join('')}

