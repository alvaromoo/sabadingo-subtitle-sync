// A “hard” synthetic movie, already in sync: weak speech under loud noise, some of the lines without speech
// and noise hits without a subtitle. It imitates the real movies where few sections give a clear peak.
const fs = require('fs'), path = require('path');
// clear: stretches [from, to] in seconds where the speech is loud (clearSpeech), so that only they give a clear peak.
module.exports = function (out, { D = 1800, speech = 0.12, noise = 0.45, silent = 0.5, seed = 5, clear = [], clearSpeech = 0.6 } = {}) {
  const SR = 8000;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const truth = [];
  for (let t = 5; t < D - 10; ) { const d = 1 + rnd() * 2.5; truth.push([t, t + d]); t += d + (rnd() < 0.7 ? 0.3 + rnd() * 1.7 : 3 + rnd() * 12); }
  const n = D * SR, pcm = new Int16Array(n);
  const add = (i, v) => { pcm[i] = Math.max(-32767, Math.min(32767, pcm[i] + v * 32767)); };
  let g = 1;
  for (let i = 0; i < n; i++) { if (i % SR === 0) g = 0.5 + rnd(); add(i, (rnd() - 0.5) * noise * g); }
  for (let t = 0; t < D; t += 2 + rnd() * 6) { const a = Math.floor(t * SR), b = Math.min(n, a + Math.floor((0.3 + rnd()) * SR)); for (let i = a; i < b; i++) add(i, (rnd() - 0.5) * noise); }
  for (const [a, b] of truth) {
    const isClear = clear.some(([x, y]) => a >= x && b <= y);
    if (!isClear && rnd() < silent) continue;
    const v = isClear ? clearSpeech : speech;
    for (let i = Math.floor(a * SR); i < Math.min(n, b * SR); i++) add(i, (rnd() - 0.5) * v * (0.6 + 0.4 * Math.sin((2 * Math.PI * 4 * i) / SR)));
  }
  const wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  Buffer.from(pcm.buffer).copy(wav, 44);
  const ts = (s) => { const ms = Math.max(0, Math.round(s * 1000)), p = (v, k = 2) => String(v).padStart(k, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  fs.writeFileSync(path.join(out, 'weak.wav'), wav);
  fs.writeFileSync(path.join(out, 'weak.srt'), truth.map(([a, b], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\nLine\n`).join('\n'));
  return { wav: path.join(out, 'weak.wav'), srt: path.join(out, 'weak.srt') };
};
