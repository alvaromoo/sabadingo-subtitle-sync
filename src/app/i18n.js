// ---- Language ----
// Every text comes from src/i18n: msg('key', …) in code, data-i18n, -title, -label (aria-label) and -placeholder in markup.
const LANGS={en:'English',es:'Español'};
let lang=(()=>{let l;try{l=localStorage.getItem('ssLang')}catch(e){}
  if(!LANGS[l])l=(navigator.languages||[navigator.language]).map(x=>String(x).slice(0,2).toLowerCase()).find(x=>LANGS[x]);
  return l||'en'})();
function msg(key,...a){const v=I18N[lang][key];return typeof v==='function'?v(...a):v??key}
// Decimal mark: 23.976 in English, 23,976 in Spanish. SRT timecodes always use a comma.
const dec=s=>lang==='es'?String(s).replace('.',','):String(s);
const signS=ms=>(ms<0?'−':'+')+dec((Math.abs(ms)/1000).toFixed(3));
function i18nDom(root=document){
  const each=(a,f)=>root.querySelectorAll(`[${a}]`).forEach(e=>f(e,msg(e.getAttribute(a))));
  each('data-i18n',(e,t)=>{e.textContent=t});each('data-i18n-title',(e,t)=>{e.title=t});
  each('data-i18n-label',(e,t)=>e.setAttribute('aria-label',t));each('data-i18n-placeholder',(e,t)=>{e.placeholder=t});
  document.documentElement.lang=lang;$('langNow').textContent=lang.toUpperCase();$('lang').value=lang;
  document.querySelectorAll('[data-d]').forEach(b=>{const v=+b.dataset.d;b.textContent=(v<0?'−':'+')+dec(Math.abs(v)/1000)});
}
$('lang').innerHTML=Object.entries(LANGS).map(([k,n])=>`<option value="${k}" lang="${k}">${n}</option>`).join('');
$('lang').addEventListener('change',e=>setLang(e.target.value));
// Switches in place: the files, the timing, the selection and the analysis stay as they are.
function setLang(l){
  if(!LANGS[l]||l===lang)return;lang=l;try{localStorage.setItem('ssLang',l)}catch(e){}
  i18nDom();keyRows();wlSet(...wlNow);wstat(wsNow);setVf(vf,vfHow);fpsOptions();pmApply();playUI();muteUI();fsUI();pmUI();
  dvKey='';win='';gKey='';dgTipOff(true);render();dgRelabel();swPlace();toastRelabel();
}
