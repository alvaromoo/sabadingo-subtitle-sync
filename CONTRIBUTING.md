# Contributing

Thanks for your interest. This is a small project with one maintainer, who reviews every proposal and is the only one who merges into `main`. Replies may take a few days.

## Issues

[Open an issue](../../issues/new/choose) for a bug, an idea, a question or anything else about the app. Before that, take a quick look to see whether someone has already raised it.

For a sync problem, the most useful thing is what the app said and what was actually wrong. Please don't attach movies or subtitles that you have no right to share: a few lines with their times are usually enough.

Security problems go [somewhere else](SECURITY.md).

## Pull requests

1. For anything beyond a small fix, open an issue first, so you don't put work into something that may not fit.
2. Fork the repository and create a branch from `main`.
3. Make one change per pull request, with its tests.
4. Run the checks and open the pull request. It says what changes for the person using the app, and why.

The maintainer may ask for changes, adjust the proposal or turn it down, and will say why. Pull requests are squashed into a single commit.

By sending a change you agree to publish it under the [license of the project](LICENSE), AGPL-3.0 or later. You keep the copyright of what you write.

## AI-assisted development

Most of the code is written by AI agents (Claude Code) from the maintainer's requests. The maintainer decides what the app does, reviews every change and is the only one who merges.

You're welcome to use AI tools too. The same rules apply, and you answer for what you send: read it and try it before opening a pull request.

## Working on the code

You need Node 22.12 or later.

```bash
npm ci
npx playwright install chromium
```

The source is in `src/`. `npm run build` joins it into `site/index.html`, the page that is published. Don't edit that file by hand, but do include it in your commit: the checks fail if it is out of date. To see your changes, open `site/index.html` in a browser.

| Check | Command | Takes |
| --- | --- | --- |
| Core modules, without a browser | `npm run test:unit` | seconds |
| Both languages and layout | `npm run test:i18n` | about a minute |
| The interface | `npm run test:e2e` | a few minutes |
| The diagnosis, on made-up movies | `npm run test:diagnosis` | several minutes |
| All of them | `npm test` | |

While you work, run only what you need: `node tests/e2e.js timeline touch` runs two areas of `tests/e2e/`, and `CASE="needs review" node tests/diagnosis.js`, the diagnosis cases with that name. The checks don't test other browsers, so say which ones you tried if your change could behave differently.

### Conventions

- Code, comments, tests and commit messages are in English.
- No runtime dependencies and no requests to third parties: the page has to work on its own.
- Comments explain why, not what.
- Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org): `fix(timeline): keep the selection after zooming`.
- A change that people will notice adds a line under "Unreleased" in the [changelog](CHANGELOG.md).

### Texts and translations

Every text is in `src/i18n/`, one file per language, and the same keys must be in all of them. Write what sounds natural in each language instead of translating word by word.

To add a language, copy `src/i18n/en.js`, translate it, and add it to `LANGS` in `scripts/build.js` and in `src/app/i18n.js`. `npm run test:i18n` tells you if anything is missing. If you speak a language but don't write code, open an issue and we'll work it out.
