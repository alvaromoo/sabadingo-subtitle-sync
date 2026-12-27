// SRT and WebVTT: reading a file's bytes, its subtitles, and writing them back.
import { fmtT, parseT } from "./time.js";

// The encoding and the text of a file. With "auto": the byte order mark, UTF-8 or, if it isn't valid, Windows-1252.
export function decode(buf,enc){
  const u=new Uint8Array(buf);
  if(enc==='auto'){
    if(u[0]===0xFF&&u[1]===0xFE)return['utf-16le',new TextDecoder('utf-16le').decode(u)];
    if(u[0]===0xFE&&u[1]===0xFF)return['utf-16be',new TextDecoder('utf-16be').decode(u)];
    try{return['utf-8',new TextDecoder('utf-8',{fatal:true}).decode(u)]}catch(e){return['windows-1252',new TextDecoder('windows-1252').decode(u)]}
  }
  return[enc,new TextDecoder(enc).decode(u)];
}
export function parseSubs(text){
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const vtt=/^WEBVTT/.test(text);
  const cues=[];let head='',bad=0;
  const blocks=text.split(/\n{2,}/);
  // An entry that can't be read wouldn't be in the download: it is counted to warn about it. In VTT, blocks without times are notes or styles.
  for(const b of blocks){
    const lines=b.split('\n');
    const i=lines.findIndex(l=>l.includes('-->'));
    if(i<0){if(vtt&&!cues.length)head+=(head?'\n\n':'')+b.trim();else if(!vtt&&b.trim())bad++;continue}
    const [a,rest]=lines[i].split('-->');
    const r=rest.trim().split(/\s+/);
    const s=parseT(a),e=parseT(r[0]);
    if(s==null||e==null){bad++;continue}
    cues.push({id:vtt&&i>0?lines[i-1].trim():'',s,e,set:r.slice(1).join(' '),text:lines.slice(i+1).join('\n').trim()});
  }
  return {vtt,head:head||'WEBVTT',cues,bad};
}
// The text of a file with the subtitles "cues" and the header and settings of "doc". fmt: "srt", "vtt" or "same", the one it had.
export function formatSubs(doc,cues,fmt){
  const vtt=fmt==='vtt'||(fmt==='same'&&doc.vtt);
  if(vtt)return doc.head.replace(/^(?!WEBVTT)/,'WEBVTT\n\n')+'\n\n'+cues.map(c=>(c.id?c.id+'\n':'')+`${fmtT(c.s,'.')} --> ${fmtT(c.e,'.')}${c.set&&doc.vtt?' '+c.set:''}\n${c.text}`).join('\n\n')+'\n';
  return cues.map((c,i)=>`${i+1}\n${fmtT(c.s)} --> ${fmtT(c.e)}\n${c.text}`).join('\n\n')+'\n';
}
