# Sabadingo Subtitle Sync

[![Checks](https://github.com/alvaromoo/sabadingo-subtitle-sync/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/alvaromoo/sabadingo-subtitle-sync/actions/workflows/checks.yml)
[![Latest release](https://img.shields.io/github/v/release/alvaromoo/sabadingo-subtitle-sync)](https://github.com/alvaromoo/sabadingo-subtitle-sync/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/github/license/alvaromoo/sabadingo-subtitle-sync)](LICENSE)

Find out why subtitles are out of sync with a movie, and fix them, right in your browser. The video and the subtitles never leave your computer.

**[Open the app](https://alvaromoo.github.io/sabadingo-subtitle-sync/)** · [Report a bug](../../issues/new?template=bug.yml) · [Suggest an idea](../../issues/new?template=idea.yml)

![The editor with a movie analyzed: the suggested fix is on the right, and the timeline below shows where each subtitle would go](docs/images/editor.png)

## What it does

- **Finds the problem for you.** Open the video and its subtitles (`.srt` or `.vtt`) and press Analyze. It listens to the speech and tells a constant offset from a wrong frame rate (24 vs. 23.976 fps, for example), a jump in the timing, a section that goes its own way or subtitles made for a different cut.
- **Fixes it when it can, and says so when it can't.** Nothing changes until you accept the suggestion, and everything can be undone.
- **Lets you do it by hand.** Drag subtitles to the audio on the timeline, set sync points, or move everything, from one subtitle on, or just the ones you select.
- **Edits the text too.** Search and replace, split, merge, add and delete, with the video next to the list.
- **Works on a phone**, in English and Spanish.

## Private by design

The app is a single static page with no server, no accounts and no tracking, and it asks nothing of third parties. Your files are read in the browser and stay there.

## Under the hood

- **One HTML file, no runtime dependencies.** A small Node script joins the styles, texts and code in `src/` into the page that is published. Playwright, for the tests, is the only development dependency.
- **Its own MP4/MOV reader.** It reads just the movie header to get the exact frame rate and to find each audio sample in the file, without loading the whole movie.
- **Audio decoded on demand.** For MP4 and MOV, [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) decodes only the 5-second blocks that are needed, in up to four Web Workers, and on the main thread if they fail.
- **A diagnosis that can say no.** It compares the speech with the subtitle times in several sections of the movie, looks for the simplest explanation that fits them (an offset, a frame rate conversion, timing jumps or a drift) and offers no fix if the subtitles are for another movie.
- **Tested from the core to the screen.** Unit tests for the modules that don't touch the page, browser tests for the interface and both languages, and the diagnosis on made-up movies with known errors.

[docs/architecture.md](docs/architecture.md) has the details.

## How this was built

I once had subtitles I couldn't sync: other subtitle files didn't work, and neither did shifting them by a fixed amount. So I built my own tool. What started as a quick fix for myself grew one feature at a time.

**Design.** I decided what it does and how it behaves. I wanted it to work like a video editor, with a waveform, a timeline, editing shortcuts and different modes. Instead of a spinner, I wanted the analysis animation to explain what is happening: it shows each section being measured and what came out of it.

**Code.** AI agents (Claude Code) wrote the code from my requests and suggested improvements. The decision that mattered most was about speed: the first version was slow to analyze a movie, so I asked for options. One was decoding MP4 and MOV audio with WebCodecs. The agents didn't recommend it: it meant more complex code, and the app was then little more than a personal tool. I chose it anyway, to build the app to a professional standard, and analysis times dropped a lot. Later work built on it: spreading the decoding across up to four Web Workers (four [gained 45% on a real movie](src/app/audio.js)).

**Testing.** [Automated tests](tests) run on every pull request, including the [diagnosis on made-up movies](tests/diagnosis.js) with known errors. Made-up movies aren't enough, so the agents also worked with a few real cases kept on my computer, and I tried the app on real movies. Some of what the diagnosis detects came out of that. When one movie kept giving poor results, I synced the failing section by hand, and we used the out-of-sync and hand-synced subtitles as a reference to improve the app. The repository has scripts to run the diagnosis on [real audio](tests/diagnosis-real.js) and [real movies](tests/real-movies.js), but no movie or subtitle files.

**Review.** Changes reach me as pull requests. I read the code and try how it behaves, ask for another round when something was misunderstood or could be better, and I'm the one who merges.

## Run it on your computer

Clone the repository, or [download it as a ZIP](https://github.com/alvaromoo/sabadingo-subtitle-sync/archive/refs/heads/main.zip) and unzip it, then open `site/index.html` in your browser. There is nothing to install.

To change the code you need Node 22.12 or later:

```bash
npm ci
npx playwright install chromium   # the browser the tests run in
npm run build
npm test
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to work on it, and [docs/architecture.md](docs/architecture.md), how it is built. [docs/releasing.md](docs/releasing.md) is about publishing a version.

## Taking part

Bug reports, ideas, questions, translations and code are all welcome: [open an issue](../../issues/new/choose) or send a pull request. The maintainer reviews every change and is the only one who merges.

## Roadmap

- Work offline, once opened.
- More interface languages.
- Split the interface code into modules, as the core already is.

## License

Copyright © 2026 Álvaro Moreno García

This program is free software: you can redistribute it and/or modify it under the terms of the [GNU Affero General Public License](LICENSE) as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It comes with no warranty.

In short: use it, study it, change it and share it. If you share a modified version, or let people use it over a network, you must offer them its source code under the same license.

The fonts in `site/fonts` keep their own license, the SIL Open Font License. The name and the symbol are not covered by the license: please give modified versions a name and a symbol of their own.
