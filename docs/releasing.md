# Releasing

For the maintainer. Merging a pull request doesn't publish anything: these two steps do.

1. **Release.** In a pull request, move what is under "Unreleased" in the [changelog](../CHANGELOG.md) to a new version, with its date (`## 1.1.0 — 2027-01-15`), and set the same number with `npm version 1.1.0 --no-git-tag-version`. When it is merged, the `Release` workflow creates the tag and the GitHub release.
2. **Deploy.** Run the `Deploy` workflow with that tag. It publishes the site and checks that it serves that version. To go back to an earlier version, run it with its tag.

The site is hosted on GitHub Pages and needs no secrets. In a fork, choose "GitHub Actions" as the source in Settings > Pages and run `Deploy` to publish your own copy. If you publish a modified version, point the links in the help to your code: the [license](../LICENSE) asks for it.
