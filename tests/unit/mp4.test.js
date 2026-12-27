const test = require("node:test");
const assert = require("node:assert/strict");
const { mp4Fps } = require("../../src/core/mp4.js");

// The smallest header with one video track. stts: [number of frames, duration of each one] rows.
const u32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32BE(x, 4 * i)); return b; };
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(type), body]); };
const movie = (timescale, stts, handler = "vide") => new Blob([
  box("ftyp", Buffer.from("isom")),
  box("mdat", Buffer.alloc(100)),
  box("moov", box("trak", box("mdia",
    box("mdhd", u32(0, 0, 0, timescale, 0, 0)),
    box("hdlr", u32(0, 0), Buffer.from(handler), u32(0, 0, 0)),
    box("minf", box("stbl", box("stts", u32(0, stts.length, ...stts.flat()))))))),
]);

test("reads the exact frame rate from the header", async () => {
  assert.deepEqual(await mp4Fps(movie(24000, [[1000, 1001]])), { fps: 24000 / 1001, vfr: false });
});

test("tells a variable frame rate apart, with the most common one", async () => {
  assert.deepEqual(await mp4Fps(movie(600, [[60, 20], [40, 25]])), { fps: 30, vfr: true });
});

test("returns null without a video track or a readable header", async () => {
  assert.equal(await mp4Fps(movie(48000, [[10, 1024]], "soun")), null);
  assert.equal(await mp4Fps(new Blob([Buffer.from("this is not a movie at all")])), null);
  assert.equal(await mp4Fps(new Blob([])), null);
});
