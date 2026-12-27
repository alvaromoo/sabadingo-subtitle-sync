# Sabadingo Subtitle Sync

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

## Run it on your computer

Download [`site/`](site) and open `site/index.html`. There is nothing to install.

To change the code you need Node 22.12 or later:

```bash
npm ci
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
