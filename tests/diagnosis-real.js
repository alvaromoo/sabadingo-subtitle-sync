// Runs the diagnosis on real audio, without a browser.
// Usage: node tests/diagnosis-real.js audio.wav subtitles.srt
// audio.wav: 16-bit PCM, mono or stereo (for example, extracted from the video with ffmpeg or afconvert).
const fs = require('fs');

const [wavPath, srtPath] = process.argv.slice(2);
if (!wavPath || !srtPath) {
  console.error('Usage: node tests/diagnosis-real.js audio.wav subtitles.srt');
  process.exit(2);
}
const { dgLag, dgRun, dgVoice } = require('../src/core/diagnosis.js');
const { RATIOS } = require('../src/core/frame-rates.js');

// WAV: find fmt and data
const w = fs.readFileSync(wavPath);
let p = 12, fmt = null, data = null;
while (p + 8 <= w.length) {
  const id = w.toString('ascii', p, p + 4), sz = w.readUInt32LE(p + 4);
  if (id === 'fmt ') fmt = { ch: w.readUInt16LE(p + 10), sr: w.readUInt32LE(p + 12), bits: w.readUInt16LE(p + 22) };
  if (id === 'data') data = [p + 8, Math.min(w.length, p + 8 + sz)];
  p += 8 + sz + (sz & 1);
}
if (!fmt || !data || fmt.bits !== 16) throw new Error('A 16-bit PCM WAV is needed');
const frames = Math.floor((data[1] - data[0]) / (2 * fmt.ch));
const D = frames / fmt.sr;

// Same as the page: speech-band energy every 10 ms, from the center channel (with 3 or more) and from the mix
const NV = Math.ceil(D * 100), ec = new Float64Array(NV), em = new Float64Array(NV), cn = new Uint32Array(NV);
const fc = dgVoice(fmt.sr), fm = dgVoice(fmt.sr), smp = (i, c) => w.readInt16LE(data[0] + (i * fmt.ch + c) * 2) / 32768;
for (let i = 0; i < frames; i++) {
  let m = 0;
  for (let c = 0; c < fmt.ch; c++) m += smp(i, c);
  m /= fmt.ch;
  const y = fc(fmt.ch >= 3 ? smp(i, 2) : m), z = fm(m), b = Math.floor((i / fmt.sr) * 100);
  ec[b] += y * y; em[b] += z * z; cn[b]++;
}
const env = (src) => (t0, W) => {
  const n = Math.floor(W * 10), e = new Float32Array(n), E = src === 'c' ? ec : em;
  for (let f = 0; f < n; f++) {
    const b0 = Math.round((t0 + f / 10) * 100);
    let v = 0, c = 0;
    for (let b = b0; b < b0 + 10; b++) if (b >= 0 && b < NV && cn[b]) { v += E[b] / cn[b]; c++; }
    e[f] = 10 * Math.log10((c ? v / c : 0) + 1e-10);
  }
  return e;
};

const srt = fs.readFileSync(srtPath, 'latin1');
const cs = [...srt.matchAll(/(\d+):(\d\d):(\d\d)[,.](\d{3}) --> (\d+):(\d\d):(\d\d)[,.](\d{3})/g)].map((m) => ({
  s: ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 + +m[4],
  e: ((+m[5] * 60 + +m[6]) * 60 + +m[7]) * 1000 + +m[8],
}));

(async () => {
  const t0 = Date.now();
  // Same as the page: each measurement returns [center channel, mix]; batches of sections are listed as they are planned.
  const measure = async (a, W, rs, L) => ['c', 'm'].map((src) => { const e = env(src)(a, W); return rs.map((r) => dgLag(e, a, cs, r, L)); });
  const res = await dgRun(cs, D, RATIOS, measure, (add) => console.log(`Batch: ${add.length} sections`), null, (t0, W, s) => env(s ? 'm' : 'c')(t0, W));
  for (const k of ['okw', 'res', 'we', 'sf']) delete res[k];
  console.log(`Duration ${(D / 60).toFixed(1)} min, ${cs.length} lines, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(JSON.stringify(res, null, 1));
})();
