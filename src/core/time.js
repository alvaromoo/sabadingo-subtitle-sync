// Times as subtitle files write them, to and from milliseconds.
export const pad=(n,w=2)=>String(n).padStart(w,'0');
export function fmtT(ms,sep=','){ms=Math.max(0,Math.round(ms));const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(ms%1000,3)}`}
export function parseT(str){
  const m=String(str).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[,.](\d{1,3}))?$/);
  if(!m)return null;
  return ((+m[1]||0)*3600+ +m[2]*60+ +m[3])*1000+ +((m[4]||'0').padEnd(3,'0'));
}
