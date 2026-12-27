// Fake “different cut” pairs: a scene is removed from or added to good subtitles, as if they were for
// another edit of the movie, and what the diagnosis should say is written down.
// Usage: node tests/fake-pairs.js movies.json folder
// movies.json: rows of [name, video, good subtitles], as in tests/real-movies.js.
// Writes to the folder one .srt per pair, pairs.json (for tests/real-movies.js) and expected.json.
// “Missing scene”: the video has a scene the subtitles don't; from there on, the subtitles are early.
// “Extra scene”: the subtitles have a scene the video doesn't; it is filled with lines from elsewhere in the movie.
const fs = require("fs");
const path = require("path");

const [LIST, DIR] = process.argv.slice(2);
if (!LIST || !DIR) {
  console.error("Usage: node tests/fake-pairs.js movies.json folder");
  process.exit(2);
}

// Each pair: where (fraction of the movie) and how much (s); positive, a scene is missing; negative, there is an extra one.
const CASES = [
  ["missing-45s", [[0.3, 45]]],
  ["missing-3min", [[0.55, 180]]],
  ["extra-50s", [[0.4, -50]]],
  ["extra-4min", [[0.7, -240]]],
  ["missing-end", [[0.85, 30]]],
  ["extra-start", [[0.12, -70]]],
  ["two-scenes", [[0.25, 60], [0.65, -90]]],
];

const rx = /(\d+):(\d\d):(\d\d)[,.](\d{3}) --> (\d+):(\d\d):(\d\d)[,.](\d{3})/;
const ms = (m, o) => ((+m[o] * 60 + +m[o + 1]) * 60 + +m[o + 2]) * 1000 + +m[o + 3];
const ts = (v) => {
  v = Math.max(0, Math.round(v));
  const p = (x, k = 2) => String(x).padStart(k, "0");
  return `${p(Math.floor(v / 3600000))}:${p(Math.floor(v / 60000) % 60)}:${p(Math.floor(v / 1000) % 60)},${p(v % 1000, 3)}`;
};
// latin1 reads and writes the bytes as they are: the fake file keeps the encoding of the good one.
function readSubs(f) {
  const t = fs.readFileSync(f, "latin1").replace(/\r/g, "");
  const out = [];
  for (const b of t.split(/\n{2,}/)) {
    const ls = b.split("\n").filter((l) => l !== "");
    const i = ls.findIndex((l) => rx.test(l));
    if (i < 0) continue;
    const m = ls[i].match(rx);
    out.push({ s: ms(m, 1), e: ms(m, 5), text: ls.slice(i + 1).join("\n") });
  }
  return out.sort((a, b) => a.s - b.s);
}
const writeSubs = (f, cs) =>
  fs.writeFileSync(f, cs.map((c, i) => `${i + 1}\n${ts(c.s)} --> ${ts(c.e)}\n${c.text}\n`).join("\n"), "latin1");

// The cut goes in the longest gap between lines near the requested point: that's where the scene would change.
function gapNear(cs, t) {
  let best = null;
  for (let i = 1; i < cs.length; i++) {
    const g = cs[i].s - cs[i - 1].e,
      c = (cs[i].s + cs[i - 1].e) / 2;
    if (Math.abs(c - t) > 120000) continue;
    const sc = g - Math.abs(c - t) / 20;
    if (!best || sc > best.sc) best = { sc, t: Math.round(c) };
  }
  return best ? best.t : t;
}

// Applies the scenes from last to first, so each point is read in the time of the good subtitles.
function fake(cs, D, scenes) {
  let out = cs.map((c) => ({ ...c }));
  const expectedScenes = [];
  for (const [f, d] of [...scenes].sort((a, b) => b[0] - a[0])) {
    const a = gapNear(out, f * D),
      dm = Math.abs(d) * 1000;
    if (d > 0) {
      // Missing scene: its lines are removed and what follows moves earlier.
      out = out.filter((c) => c.e <= a || c.s >= a + dm).map((c) => (c.s >= a + dm ? { ...c, s: c.s - dm, e: c.e - dm } : c));
      expectedScenes.push({ k: "Missing scene", at: a / 1000, until: (a + dm) / 1000, d });
    } else {
      // Extra scene: what follows moves later and the gap is filled with shifted lines from elsewhere.
      const src = a > D / 2 ? a - 0.3 * D : a + 0.15 * D;
      const filler = cs
        .filter((c) => c.s >= src && c.e <= src + dm)
        .map((c) => ({ ...c, s: c.s - src + a, e: c.e - src + a }));
      out = out.map((c) => (c.s >= a ? { ...c, s: c.s + dm, e: c.e + dm } : c)).concat(filler);
      expectedScenes.push({ k: "Extra scene", at: a / 1000, d });
    }
    out.sort((x, y) => x.s - y.s);
  }
  return { cs: out, expectedScenes: expectedScenes.reverse() };
}

const films = JSON.parse(fs.readFileSync(LIST, "utf8"));
fs.mkdirSync(DIR, { recursive: true });
const pairs = [],
  expected = {};
for (const [n, v, s] of films) {
  const cs = readSubs(s),
    D = cs[cs.length - 1].e;
  for (const [k, scenes] of CASES) {
    const pairName = `${n} · ${k}`,
      f = path.resolve(DIR, `${n}.${k}.srt`.replace(/[^\w.-]+/g, "_"));
    const r = fake(cs, D, scenes);
    writeSubs(f, r.cs);
    pairs.push([pairName, v, f]);
    expected[pairName] = r.expectedScenes;
  }
}
fs.writeFileSync(path.join(DIR, "pairs.json"), JSON.stringify(pairs, null, 1));
fs.writeFileSync(path.join(DIR, "expected.json"), JSON.stringify(expected, null, 1));
console.log(`${pairs.length} pairs in ${DIR}`);
