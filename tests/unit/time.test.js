const test = require("node:test");
const assert = require("node:assert/strict");
const { fmtT, parseT } = require("../../src/core/time.js");

test("writes a time as SRT and as WebVTT", () => {
  assert.equal(fmtT(3723004), "01:02:03,004");
  assert.equal(fmtT(3723004, "."), "01:02:03.004");
});

test("rounds to the millisecond and never goes below zero", () => {
  assert.equal(fmtT(59999.6), "00:01:00,000");
  assert.equal(fmtT(-500), "00:00:00,000");
});

test("keeps counting past 99 hours", () => assert.equal(fmtT(100 * 3600000), "100:00:00,000"));

test("reads times with or without hours, and with a comma, a period or no decimals", () => {
  assert.equal(parseT("01:02:03,004"), 3723004);
  assert.equal(parseT(" 02:03.5 "), 123500);
  assert.equal(parseT("2:03"), 123000);
});

test("returns null for anything else", () => {
  for (const t of ["", "12", "1:2:3:4", "00:00:01,0000", "a:b"]) assert.equal(parseT(t), null, t);
});
