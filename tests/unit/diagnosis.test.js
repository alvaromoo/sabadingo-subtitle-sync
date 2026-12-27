const test = require("node:test");
const assert = require("node:assert/strict");
const { dgLag, dgRun, dgCurveR, dgVoice } = require("../../src/core/diagnosis.js");
const { RATIOS } = require("../../src/core/frame-rates.js");

// A made-up movie of about 50 minutes: speech (loud) in every line and silence in between. The subtitles are those lines moved by "from".
async function diagnose(from) {
  let seed = 7, t = 12;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const speech = [];
  while (t < 3000) { const d = 1 + rnd() * 2.5; speech.push([t, t + d]); t += d + 0.6 + rnd() * 9; }
  const D = t + 20, energy = new Float32Array(Math.ceil(D * 10)).map(() => -65 + rnd() * 5);
  for (const [a, b] of speech) for (let i = Math.round(a * 10); i < b * 10; i++) energy[i] = -25 + rnd() * 8;
  const env = (t0, W) => { const o = Math.round(t0 * 10); return Float32Array.from({ length: Math.floor(W * 10) }, (_, i) => energy[o + i] ?? -100); };
  const cues = speech.map(([a, b]) => ({ s: from(a) * 1000, e: from(b) * 1000 }));
  const measure = async (t0, W, ratios, L) => [0, 1].map(() => { const e = env(t0, W); return ratios.map((r) => dgLag(e, t0, cues, r, L)); });
  return dgRun(cues, D, RATIOS, measure, () => {}, null, async (t0, W) => env(t0, W));
}

test("finds a constant offset", async () => {
  const R = await diagnose((t) => t - 2.5);
  assert.equal(R.kind, "lin");
  assert.equal(R.S, 1);
  assert.ok(Math.abs(R.B - 2.5) < 0.1, `offset ${R.B}`);
});

test("finds a frame rate conversion", async () => {
  const R = await diagnose((t) => (t * 24) / 25);
  assert.equal(R.kind, "lin");
  assert.ok(Math.abs(R.S - 25 / 24) < 1e-6, `ratio ${R.S}`);
});

test("the voice filter keeps speech and removes hum and hiss", () => {
  const level = (hz) => {
    const f = dgVoice(48000);
    let e = 0;
    for (let i = 0; i < 48000; i++) { const y = f(Math.sin((2 * Math.PI * hz * i) / 48000)); if (i > 24000) e += y * y; }
    return e;
  };
  assert.ok(level(1000) > 10 * level(50) && level(1000) > 10 * level(15000));
});

// With the differences between the two halves of its lines in a real movie (from 58:56 to 60:49), the section goes from the
// first doubtful line, at 59:16, and not from the start of the measurement window, at 59:28.
test("the section to review on a curve is its doubtful lines, even if they start before the window", () => {
  const doubtful = [
    [3536, 0.05], [3539, 0.35], [3541, 0.4], [3543, 0.4], [3546, 0.75], [3551, 0.75], [3554, 0.75],
    [3556, 1.35], [3559, 1.35], [3563, 1.35], [3566, 1.35], [3568, 1.35], [3570, 1.35], [3573, 1.35],
    [3576, 1.35], [3578, 1.35], [3580, 1.35], [3582, 1.35], [3584, 1.2], [3586, 1.1], [3589, 1.1],
    [3592, 1.1], [3595, 1], [3598, 1], [3601, 0.9], [3604, 0.85], [3606, 0.8], [3608, 0.7], [3610, 0.7],
    [3614, 0.65], [3619, 0.55], [3624, 0.45], [3630, 0.35], [3649, 0.4],
  ];
  const R = dgCurveR(
    { r: 1, s: 0, pts: [], ln: doubtful.map(([y, h]) => ({ x: y, y, z: y + 2, v: 1, h })) },
    {},
    [{ t0: 3568.4, W: 120, c: 3628 }],
  );
  assert.deepEqual(R.rv?.map((x) => [x.t0, x.t1]), [[3556, 3603]]);
});
