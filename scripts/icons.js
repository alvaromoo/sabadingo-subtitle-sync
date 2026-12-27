// Builds the icons and the share image of Sabadingo Subtitle Sync from their SVG sources.
// Usage: node scripts/icons.js  (needs the playwright package and Chromium)
// Sources: site/favicon.svg (small drawing, rounded background) and site/icon.svg (large drawing, full bleed).
// Output in site/: favicon.ico (16, 32 and 48 px), apple-touch-icon.png (180 px) and og.png (1200 × 630).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const SITE = path.resolve(__dirname, "..", "site");
const read = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
const wrap = (svg, n) =>
  `<style>html,body{margin:0;background:transparent}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`;

// An .ico with PNGs inside: header, one entry per size, then the PNGs back to back.
function buildIco(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let off = header.length;
  pngs.forEach(([n, d], i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(n, e);
    header.writeUInt8(n, e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(d.length, e + 8);
    header.writeUInt32LE(off, e + 12);
    off += d.length;
  });
  return Buffer.concat([header, ...pngs.map(([, d]) => d)]);
}

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage();
  const shoot = async (html, w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(html, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    return p.screenshot({ omitBackground: true });
  };

  const fav = read("favicon.svg");
  const pngs = [];
  for (const n of [16, 32, 48]) pngs.push([n, await shoot(wrap(fav, n), n, n)]);
  fs.writeFileSync(path.join(SITE, "favicon.ico"), buildIco(pngs));

  const icon = read("icon.svg");
  fs.writeFileSync(path.join(SITE, "apple-touch-icon.png"), await shoot(wrap(icon, 180), 180, 180));

  // The share image: the large drawing (without its background) above the full name, in the app's typefaces.
  const symbol = icon.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/<rect x="-8"[^>]*\/>/, "");
  const f = "file://" + SITE + "/fonts/";
  await p.goto("file://" + path.join(SITE, "index.html")); // same origin as the fonts
  const og = `<style>@font-face{font-family:B;font-weight:700;src:url(${f}barlow-condensed-latin-700-normal.woff2)}@font-face{font-family:I;font-weight:500;src:url(${f}inter-latin-500-normal.woff2)}html,body{margin:0}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#16131a"/><g transform="translate(470 70) scale(4.0625)">${symbol}</g>
<text x="600" y="440" text-anchor="middle" font-family="B" font-weight="700" font-size="104" fill="#f3efe8">Sabadingo</text>
<text x="600" y="508" text-anchor="middle" font-family="I" font-weight="500" font-size="44" fill="#45c4b8">Subtitle Sync</text></svg>`;
  fs.writeFileSync(path.join(SITE, "og.png"), await shoot(og, 1200, 630));

  await browser.close();
  console.log("Icons and share image written to site/");
})();
