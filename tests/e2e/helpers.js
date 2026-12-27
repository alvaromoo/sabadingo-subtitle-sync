// What the end-to-end checks share: opening the page, reading its subtitles and selecting one.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const PAGE = "file://" + path.join(ROOT, "site", "index.html");

// A silent WAV, s seconds long (8 kHz, 8 bits, mono): stands in for a video where all that matters is having one.
function silentWav(s) {
  const n = s * 8000, b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write("data", 36);
  b.writeUInt32LE(n, 40);
  return b;
}

async function openPage(browser, viewport = { width: 1280, height: 800 }) {
  const p = await browser.newPage({ locale: "en-US", viewport });
  const pageErrors = [];
  p.on("pageerror", (e) => pageErrors.push(e.message));
  await p.goto(PAGE);
  await p.waitForTimeout(300);
  await p.click('[data-a="sample"]');
  await p.waitForTimeout(300);
  return { p, pageErrors };
}

// Clicks a download button and returns the file: its name and its text.
const download = async (p, button) => {
  const [d] = await Promise.all([p.waitForEvent("download"), p.click(button)]);
  return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), "utf8") };
};

// The subtitles as they would be downloaded (with all timing changes): the source for times and texts, however they are drawn.
const subs = (p) =>
  p.evaluate(() =>
    build("srt").trim().split(/\n\n+/).filter(Boolean).map((b) => {
      const l = b.split("\n"), t = l[1].split(" --> ");
      return { s: t[0], e: t[1], x: l.slice(2).join("\n") };
    }),
  );
const startOf = async (p, i) => (await subs(p))[i].s;
const ms = (v) => {
  const [h, m, r] = v.split(":");
  return (+h * 3600 + +m * 60 + parseFloat(r.replace(",", "."))) * 1000;
};
const subCount = async (p) => (await subs(p)).length;

// Selects subtitle i with the keyboard (Home and ↓), as someone without a mouse would; the selected block tells which one it is.
async function selectSub(p, i) {
  await p.mouse.click(5, 5);
  await p.keyboard.press("Home");
  for (let k = 0; k < 400; k++) {
    await p.keyboard.press("ArrowDown");
    const s = await p.evaluate(() => document.querySelector("#trk .cb.sel")?.dataset.i);
    if (s !== undefined && +s >= i) break;
  }
}

async function setSyncPoint(p, row, field, time) {
  await selectSub(p, row);
  await p.mouse.click(5, 5);
  await p.keyboard.press("a");
  await p.fill(`[data-tm="${field}"]`, time);
  await p.press(`[data-tm="${field}"]`, "Enter");
}

module.exports = { PAGE, ROOT, silentWav, openPage, download, subs, startOf, ms, subCount, selectSub, setSyncPoint };
