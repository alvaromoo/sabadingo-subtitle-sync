// End-to-end checks of Sabadingo Subtitle Sync with Playwright, by area: each file of tests/e2e is one.
// Usage: node tests/e2e.js [area…]  (needs the playwright package and Chromium)
// Several areas run at once, each in its own browser, and each one's results are printed together when it ends.
// JOBS sets how many; by default, up to three.
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const DIR = path.join(__dirname, "e2e");
const all = fs.readdirSync(DIR).map((f) => path.basename(f, ".js")).filter((n) => n !== "helpers");
const areas = process.argv.length > 2 ? process.argv.slice(2) : all;
const unknown = areas.filter((a) => !all.includes(a));
if (unknown.length) {
  console.error(`No such area: ${unknown.join(", ")}. There are: ${all.join(", ")}`);
  process.exit(2);
}
const JOBS = +process.env.JOBS || Math.max(1, Math.min(3, os.cpus().length - 1));

(async () => {
  let failed = 0;
  // The largest files first, so that the last ones to finish are short.
  const size = (a) => fs.statSync(path.join(DIR, a + ".js")).size;
  const queue = [...areas].sort((a, b) => size(b) - size(a));
  const run = async (area) => {
    const lines = [], start = Date.now();
    const ok = (cond, label, details = "") => {
      lines.push(`${cond ? "✓" : "✗"} ${label}${details ? " — " + details : ""}`);
      if (!cond) failed++;
    };
    const browser = await chromium.launch();
    // An error ends its area, not the others.
    try { await require(path.join(DIR, area + ".js"))(browser, ok); } catch (e) { ok(false, `${area} stopped`, e.stack); }
    await browser.close();
    console.log(`\n== ${area} (${Math.round((Date.now() - start) / 1000)} s)\n${lines.join("\n")}`);
  };
  await Promise.all([...Array(JOBS)].map(async () => { while (queue.length) await run(queue.shift()); }));
  console.log(failed ? `\n${failed} failure(s)` : "\nAll good");
  process.exit(failed ? 1 : 0);
})();
