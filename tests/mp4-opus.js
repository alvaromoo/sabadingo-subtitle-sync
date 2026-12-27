// Turns a WAV into an MP4 with Opus audio, to test MP4 reading and the audio workers without ffmpeg: the page
// resamples to 48 kHz and encodes with WebCodecs (AudioEncoder), and a minimal MP4 is written here with those packets.
// Usage: await require("./mp4-opus.js")(browser, pageUrl, wav, mp4)   (pageUrl: a file:// address, which gives a secure context)
const fs = require("fs");
const box = (t, ...p) => {
  const b = Buffer.concat(p),
    h = Buffer.alloc(8);
  h.writeUInt32BE(8 + b.length);
  h.write(t, 4, "ascii");
  return Buffer.concat([h, b]);
};
const full = (t, f, ...p) => box(t, u32(f), ...p);
const u32 = (...v) => {
  const b = Buffer.alloc(4 * v.length);
  v.forEach((x, i) => b.writeUInt32BE(x >>> 0, 4 * i));
  return b;
};
const u16 = (...v) => {
  const b = Buffer.alloc(2 * v.length);
  v.forEach((x, i) => b.writeUInt16BE(x, 2 * i));
  return b;
};
const z = (n) => Buffer.alloc(n);
const txt = (s) => Buffer.from(s, "latin1");

// One mono Opus audio track at 48 kHz, 20 ms packets in a single chunk.
function mp4(sizes, data, preskip) {
  const N = sizes.length,
    TS = 48000,
    dur = N * 960;
  const dops = z(11);
  dops[1] = 1;
  dops.writeUInt16BE(preskip, 2);
  dops.writeUInt32BE(48000, 4);
  const entry = box("Opus", z(6), u16(1), z(8), u16(1, 16, 0, 0), u32(48000 * 65536), box("dOps", dops));
  const mat = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
  const moov = (off) =>
    box(
      "moov",
      full("mvhd", 0, u32(0, 0, TS, dur, 0x10000), u16(0x100, 0), z(8), mat, z(24), u32(2)),
      box(
        "trak",
        full("tkhd", 3, u32(0, 0, 1, 0, dur), z(8), u16(0, 0, 0x100, 0), mat, u32(0, 0)),
        box(
          "mdia",
          full("mdhd", 0, u32(0, 0, TS, dur), u16(0x55c4, 0)),
          full("hdlr", 0, u32(0), txt("soun"), z(12), txt("Sound\0")),
          box(
            "minf",
            full("smhd", 0, u32(0)),
            box("dinf", full("dref", 0, u32(1), full("url ", 1))),
            box(
              "stbl",
              full("stsd", 0, u32(1), entry),
              full("stts", 0, u32(1, N, 960)),
              full("stsc", 0, u32(1, 1, N, 1)),
              full("stsz", 0, u32(0, N), u32(...sizes)),
              full("stco", 0, u32(1, off)),
            ),
          ),
        ),
      ),
    );
  const ftyp = box("ftyp", txt("isom"), u32(0x200), txt("isomiso2mp41"));
  return Buffer.concat([ftyp, moov(ftyp.length + moov(0).length + 8), box("mdat", data)]);
}

module.exports = async function (browser, pageUrl, wav, out) {
  const p = await browser.newPage({ locale: "en-US" });
  await p.goto(pageUrl);
  await p.route("http://test.local/audio.wav", (r) =>
    r.fulfill({ path: wav, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "audio/wav" } }),
  );
  const r = await p.evaluate(async () => {
    const buf = await (await fetch("http://test.local/audio.wav")).arrayBuffer(),
      dv = new DataView(buf),
      nc = dv.getUint16(22, true),
      sr = dv.getUint32(24, true),
      pcm = new Int16Array(buf, 44),
      n = pcm.length / nc;
    const ab = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }),
      ch = ab.getChannelData(0);
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let c = 0; c < nc; c++) v += pcm[i * nc + c];
      ch[i] = v / nc / 32768;
    }
    const ctx = new OfflineAudioContext(1, Math.round((n * 48000) / sr), 48000),
      src = ctx.createBufferSource();
    src.buffer = ab;
    src.connect(ctx.destination);
    src.start();
    const x = (await ctx.startRendering()).getChannelData(0);
    const out = [];
    let preskip = 312;
    const enc = new AudioEncoder({
      output: (c, m) => {
        const d = new Uint8Array(c.byteLength);
        c.copyTo(d);
        out.push(d);
        const h = m && m.decoderConfig && m.decoderConfig.description;
        if (h) preskip = new DataView(h.buffer || h, h.byteOffset || 0).getUint16(10, true);
      },
      error: (e) => {
        throw e;
      },
    });
    enc.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 32000 });
    for (let i = 0; i < x.length; i += 48000) {
      const e = Math.min(x.length, i + 48000);
      enc.encode(new AudioData({ format: "f32", sampleRate: 48000, numberOfChannels: 1, numberOfFrames: e - i, timestamp: Math.round((i / 48000) * 1e6), data: x.subarray(i, e) }));
    }
    await enc.flush();
    const all = new Uint8Array(out.reduce((a, d) => a + d.length, 0));
    let o = 0,
      s = "";
    for (const d of out) {
      all.set(d, o);
      o += d.length;
    }
    for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode(...all.subarray(i, i + 32768));
    return { sizes: out.map((d) => d.length), data: btoa(s), preskip };
  });
  await p.close();
  fs.writeFileSync(out, mp4(r.sizes, Buffer.from(r.data, "base64"), r.preskip));
  return out;
};
