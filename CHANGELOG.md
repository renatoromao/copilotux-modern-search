# Changelog

Notable changes per release. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/):

- **Patch** (`2.0.1`): bug fixes only. Safe to install over the previous version.
- **Minor** (`2.1.0`): new features that keep existing settings and behavior working.
- **Major** (`3.0.0`): something you rely on changes (a setting, a tool prop, a permission). The section says what to do when upgrading.

Download the `.sppkg` from [Releases](https://github.com/renatoromao/copilotux-modern-search/releases). How releases are made: [docs/releasing.md](docs/releasing.md).

## [Unreleased]

## [2.1.0] - 2026-12-13

A visual refresh. Settings, tool props and permissions are unchanged; upload it over `2.0.1` in the App Catalog.

### Changed

- Quieter, more consistent look: results on one surface with hairline dividers instead of stacked cards, a frameless refiner panel, the query as a larger title without the search badge, and counts as plain numbers.
- Selected filters, list options, layout and page number use tinted or neutral highlights, so solid blue is left for the main action.
- File icons are outlined tiles with a coloured glyph.
- The full-screen layout adapts to the width of the Copilot frame (container queries) instead of the browser window.
- The message shown when Microsoft Graph throttles searches now says what happened: "Too many searches at once. Try again in a moment."

## [2.0.1] - 2026-12-13

Documentation only; the package works the same as `2.0.0`.

### Added

- [MIT License](https://github.com/renatoromao/copilotux-modern-search/blob/main/LICENSE) and a [contributing guide](https://github.com/renatoromao/copilotux-modern-search/blob/main/CONTRIBUTING.md).

### Changed

- The [release guide](https://github.com/renatoromao/copilotux-modern-search/blob/main/docs/releasing.md) explains the day-to-day branch workflow.

## [2.0.0] - 2026-12-13

The first release published on GitHub. It has every feature of the `1.26.12.3` build listed in the [changelog](https://github.com/renatoromao/copilotux-modern-search/blob/main/CHANGELOG.md); upload it over that build in the App Catalog.

### Changed

- Versions follow semantic versioning (`2.0.0`) and are set once per release with `npm run version:set`, instead of changing on every `npm run build`. The SharePoint package gets `2.0.0.0`, which is higher than the `1.26.12.x` builds, so tenants still see it as an update.
- Releases are published on GitHub with the `.sppkg` attached, from a tag on `main` (see [docs/releasing.md](https://github.com/renatoromao/copilotux-modern-search/blob/main/docs/releasing.md)).

## [1.26.12.3] - 2026-12-13

The last build before releases were published on GitHub. Builds `1.26.12.1` to `1.26.12.3` were built locally.

### Added

- SPFx 1.24 Copilot UX component and declarative agent with documents, people and sites search, refiners, list, cards and table layouts, thumbnails and a preview panel.
- Verticals for news, pages, emails, Teams messages and Graph connectors, configured per tenant in `settings/searchSettings.ts`.
- File size and custom refiners, "Did you mean" and Recommended (bookmarks and acronyms).
- **Show query**, which shows the KQL, entity type and sort sent to Graph.
- A picker for ambiguous author names, filtering on the chosen person's email.
- CI on every pull request, a coverage gate and a pre-push hook.

### Fixed

- The inline frame no longer keeps its loading height, so results and "See all" are no longer cut off.
- The full screen background fills the whole frame.

[Unreleased]: https://github.com/renatoromao/copilotux-modern-search/compare/v2.1.0...develop
[2.1.0]: https://github.com/renatoromao/copilotux-modern-search/compare/v2.0.1...v2.1.0
[2.0.1]: https://github.com/renatoromao/copilotux-modern-search/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/renatoromao/copilotux-modern-search/releases/tag/v2.0.0
