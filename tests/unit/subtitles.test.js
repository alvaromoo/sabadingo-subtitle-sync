const test = require("node:test");
const assert = require("node:assert/strict");
const { decode, parseSubs, formatSubs } = require("../../src/core/subtitles.js");

const SRT = "1\n00:00:01,000 --> 00:00:02,500\nHello\nthere\n\n2\n00:00:03,000 --> 00:00:04,000\nBye\n";
const VTT = "WEBVTT\n\nNOTE by hand\n\nintro\n00:01.000 --> 00:02.500 align:start\nHello\n";

test("an SRT comes back the same", () => {
  const doc = parseSubs(SRT);
  assert.equal(doc.cues.length, 2);
  assert.deepEqual([doc.cues[0].s, doc.cues[0].e, doc.cues[0].text], [1000, 2500, "Hello\nthere"]);
  assert.equal(formatSubs(doc, doc.cues, "same"), SRT);
});

test("reads Windows line endings and a byte order mark", () => {
  assert.equal(parseSubs("\uFEFF" + SRT.replace(/\n/g, "\r\n")).cues.length, 2);
});

test("a WebVTT keeps its header, names and settings", () => {
  const doc = parseSubs(VTT);
  assert.ok(doc.vtt);
  assert.equal(doc.bad, 0);
  assert.equal(formatSubs(doc, doc.cues, "same"), "WEBVTT\n\nNOTE by hand\n\nintro\n00:00:01.000 --> 00:00:02.500 align:start\nHello\n");
});

test("converts between the two formats", () => {
  const vtt = parseSubs(VTT), srt = parseSubs(SRT);
  assert.equal(formatSubs(vtt, vtt.cues, "srt"), "1\n00:00:01,000 --> 00:00:02,500\nHello\n");
  assert.match(formatSubs(srt, srt.cues, "vtt"), /^WEBVTT\n\n00:00:01\.000 --> 00:00:02\.500\nHello\nthere\n\n/);
});

test("counts the entries it can't read instead of dropping them quietly", () => {
  const doc = parseSubs(SRT + "\n3\n00:00:xx --> 00:00:06,000\nLost\n\nno times here\n");
  assert.equal(doc.cues.length, 2);
  assert.equal(doc.bad, 2);
});

test("finds the encoding", () => {
  const enc = (bytes, e = "auto") => decode(Uint8Array.from(bytes).buffer, e);
  assert.deepEqual(enc([0xc3, 0xa9]), ["utf-8", "é"]);
  assert.deepEqual(enc([0xe9]), ["windows-1252", "é"]);
  assert.deepEqual(enc([0xff, 0xfe, 0xe9, 0]), ["utf-16le", "é"]);
  assert.deepEqual(enc([0xfe, 0xff, 0, 0xe9]), ["utf-16be", "é"]);
  assert.deepEqual(enc([0xe9], "iso-8859-7"), ["iso-8859-7", "ι"]);
});
