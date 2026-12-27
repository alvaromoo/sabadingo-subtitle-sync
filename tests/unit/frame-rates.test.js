const test = require("node:test");
const assert = require("node:assert/strict");
const { fpsV, snap, RATIOS } = require("../../src/core/frame-rates.js");

test("the NTSC rates have their exact value", () => {
  assert.equal(fpsV("23.976"), 24000 / 1001);
  assert.equal(fpsV("29.97"), 30000 / 1001);
  assert.equal(fpsV("25"), 25);
});

test("a measured rate takes the name of the nearest usual one", () => {
  assert.equal(snap(23.98), "23.976");
  assert.equal(snap(25.01), "25");
  assert.equal(snap(18), "18.000");
});

test("the ratios include no change and 25 ↔ 23.976, in order and without repeats", () => {
  const has = (r) => RATIOS.some((x) => Math.abs(x - r) < 1e-9);
  assert.ok(has(1) && has(25 / fpsV("23.976")) && has(fpsV("23.976") / 25));
  assert.ok(RATIOS.every((r, i) => !i || r > RATIOS[i - 1]));
});
