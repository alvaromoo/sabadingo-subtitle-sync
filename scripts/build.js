// Assembles site/index.html, the single file that gets published, from src/.
// Usage: node scripts/build.js          write site/index.html
//        node scripts/build.js --check  fail if site/index.html is out of date
// The modules of src/core say what they import and export, and only their exports are visible outside. The parts of src/app
// share one scope. Both run in the order listed here, so the order matters.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "site", "index.html");

const STYLES = [
  "base", "player", "film", "panel", "toast", "timeline", "modes",
  "script-editor", "diagnosis", "responsive", "move-scope",
];
const LANGS = ["en", "es"];
const CORE = ["time", "frame-rates", "subtitles", "mp4", "diagnosis"];
const APP = [
  "dom", "i18n", "state", "decoding", "video", "playback",
  "fullscreen", "film", "render", "timeline", "long-press", "selection-bar",
  "overview", "audio", "modes", "sync", "edit", "frame-rate", "diagnosis-fit",
  "diagnosis-panel", "video-rate", "script-editor", "undo", "shortcuts", "options",
  "export", "drag-and-drop", "startup", "move-scope", "multi-select",
];

const read = (...p) => fs.readFileSync(path.join(ROOT, "src", ...p), "utf8");
const join = (dir, names, ext) => names.map((n) => read(dir, n + ext)).join("");

// Turns a module into a function that receives nothing and returns its exports, so the page stays a single plain script.
const loaded = new Map();
function wrap(name) {
  const file = `src/core/${name}.js`;
  const fail = (why) => { throw new Error(`${file}: ${why}`); };
  const names = [];
  const code = read("core", name + ".js")
    .replace(/^import \{ ([\w$, ]+) \} from "\.\/([\w-]+)\.js";\n/gm, (_, list, from) => {
      if (!loaded.has(from)) fail(`${from}.js must come before it in scripts/build.js`);
      for (const n of list.split(", ")) if (!loaded.get(from).includes(n)) fail(`${from}.js doesn't export ${n}`);
      return "";
    })
    .replace(/^export (?=(?:async function|function|const) ([\w$]+))/gm, (_, n) => { names.push(n); return ""; });
  if (/^(import|export)\b/m.test(code)) fail('only import { a, b } from "./x.js" and export before a function or const are supported');
  loaded.set(name, names);
  return `const {${names.join(",")}}=(()=>{\n${code}return {${names.join(",")}};\n})();\n`;
}

function fill(page, marker, content) {
  const parts = page.split(marker + "\n");
  if (parts.length !== 2) throw new Error(`src/index.html must contain ${marker} exactly once`);
  return parts.join(content);
}

function listed(dir, names, ext) {
  const extra = fs.readdirSync(path.join(ROOT, "src", dir)).filter((f) => !names.includes(path.basename(f, ext)));
  if (extra.length) throw new Error(`Not listed in scripts/build.js: ${extra.map((f) => `src/${dir}/${f}`).join(", ")}`);
}

listed("styles", STYLES, ".css");
listed("i18n", LANGS, ".js");
listed("core", CORE, ".js");
listed("app", APP, ".js");
let page = read("index.html");
page = fill(page, "/* build:styles */", join("styles", STYLES, ".css"));
page = fill(page, "/* build:app */", "const I18N={};\n" + join("i18n", LANGS, ".js") + CORE.map(wrap).join("") + join("app", APP, ".js"));

if (process.argv.includes("--check")) {
  if (fs.readFileSync(OUT, "utf8") !== page) {
    console.error("site/index.html is out of date: run node scripts/build.js");
    process.exit(1);
  }
  console.log("site/index.html is up to date");
} else {
  fs.writeFileSync(OUT, page);
  console.log("Built site/index.html");
}
