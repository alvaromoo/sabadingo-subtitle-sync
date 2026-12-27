const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");

test("site/index.html is up to date with src", () => {
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "build.js"), "--check"], { stdio: "pipe" });
});

test("the modules of src/core don't touch the page", () => {
  for (const f of fs.readdirSync(path.join(ROOT, "src", "core"))) {
    const code = fs.readFileSync(path.join(ROOT, "src", "core", f), "utf8").replace(/\/\/.*/g, "");
    assert.doesNotMatch(code, /\b(document|window|localStorage|msg)\b|\$\(/, f);
  }
});
