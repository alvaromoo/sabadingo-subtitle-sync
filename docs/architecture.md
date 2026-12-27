# Architecture

The app is one static page, `site/index.html`, with its styles, texts and code inside. There is no server and there are no runtime dependencies. `scripts/build.js` joins that page from `src/`.

| Folder | What it has |
| --- | --- |
| `src/core/` | Modules that never touch the page: times, frame rates, subtitle formats, MP4 and the diagnosis |
| `src/app/` | The state and the interface |
| `src/i18n/` | Every text, one file per language |
| `src/styles/` | The styles, by area |
| `src/index.html` | The markup |
| `site/` | What is published: the built page, the fonts and the icons |
| `tests/` | `unit/` for the core, `e2e/` for the interface by area, `i18n.js` and `diagnosis.js` |

## Core and app

The modules in `src/core/` use `import` and `export`. Node loads them as they are, which is how the unit tests run them. The build wraps each one in a function, so only what it exports is visible to the rest, and fails if a module imports something that doesn't exist.

The files in `src/app/` are not modules yet: they share one scope and run in the order listed in `scripts/build.js`.

## Timing

The times in the file are never changed. The fix is a function applied to them: a scale (frame rate) and an offset, or a line through the sync points, plus the subtitles moved on their own. The download applies it at the end, which is why every step can be undone.

## Audio

The audio of an MP4 or MOV is decoded with WebCodecs in blocks of 5 seconds, and only the ones needed: those on screen and those being measured. Up to four workers do it outside the main thread, and if they fail, the page does it itself. Other formats, and browsers without WebCodecs, decode the whole file at once, up to 600 MB.

Each block gives the waveform and the energy of the voice band every 10 ms, from the center channel and from the mix of all of them.

## Diagnosis

1. It picks sections of the movie where speech and silence alternate the most, and measures in each one the offset at which the subtitles best match the speech, at each likely frame rate.
2. It looks for the simplest explanation that fits the sections: one offset, a frame rate conversion, timing jumps or a drift. It measures more sections while the answer isn't clear.
3. A section that doesn't fit is measured again before saying that it is off.

The diagnosis always says what it found and where, even if it can't fix it:

- If it is sure, it offers the fix.
- If it isn't, but can leave the subtitles better than they were, it offers the fix with a warning. This is the case of subtitles made for a different cut.
- If the subtitles aren't for that movie, it says so and offers nothing.

It never applies anything by itself. `tests/diagnosis.js` checks all this on made-up movies, and `node tests/diagnosis-real.js audio.wav subtitles.srt` runs it on a real one.
