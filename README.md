<p align="center"><img src="assets/logo-banner.png" alt="Copilot Modern Search" width="480"></p>

# Copilot Modern Search

SharePoint search in the style of **PnP Modern Search**, right inside Microsoft 365 Copilot, built as a **Copilot UX component (SPFx 1.24)**.

Created by **[Renato Romão](https://www.linkedin.com/in/renatoromao/)** · [GitHub](https://github.com/renatoromao) · [renato.romao@hotmail.com](mailto:renato.romao@hotmail.com)

- The **agent** understands the request and turns it into structured props (terms, file types, site, date, sort).
- The **component** builds the KQL, calls Microsoft Graph Search with the signed-in user's identity and shows the results as cards: top 5 inline, or full screen with refiners, sorting and paging.
- The **user** refines with clicks instead of rewriting the prompt, and only sees what they already have access to.

<p align="center"><img src="assets/architecture-linkedin.png" alt="Copilot Modern Search architecture" width="560"></p>

Design document, test status and changes from the initial plan: [docs/design.md](docs/design.md).

## Features

- **Verticals**, in the style of PnP Modern Search, as tabs with result counts: **Documents**, **News**, **Pages**, **People** and **Sites** by default, plus **Emails**, **Teams messages** and **Graph connectors** when turned on (see [Configuration](#configuration-per-tenant)).
- **Inline:** result count, active filter chips, top 5 results, and **See all and filter** to go full screen.
- **Full screen:**
  - **Refiners** for file type, site and author (with counts from Graph aggregations), modified date (presets or a **custom range**), **file size**, and **custom refiners** on any refinable managed property (e.g. `RefinableString00` as "Department"). Order and choice come from the settings.
  - **List, cards or table layout** for documents; the table sorts by modified date from its header.
  - Sort by relevance or most recent; paging with page numbers; hit highlighting.
- **Thumbnails** of documents (Graph `thumbnails`, loaded in one `$batch` call) and a **preview panel** with the embedded Office/PDF viewer (Graph `driveItem/preview`).
- **People cards** with job title, department and office, plus **Send email**, **Chat in Teams** and **Copy email**.
- Document actions: **Preview**, **Open** (through the Copilot host), **Copy link**, **Summarize** (sends a follow-up message to Copilot).
- **Show query:** inline and in full screen, a toggle shows exactly what was sent to Graph (entity type, KQL, sort), with a copy button, so you can check the agent's interpretation or compare it with PnP Modern Search.
- **Ambiguous authors:** when the author name matches several people (e.g. three "John Doe"), the card says so, lists them with job title, department and office, and lets you pick one. The filter then matches that person's email (`AuthorOWSUSER`) instead of the display name (`DisplayAuthor`).
- Tells Copilot what is on screen (`updateModelContextAsync`), including the KQL and any ambiguous author, so "summarize the second one" works and the agent can ask "which John Doe?".
- **Did you mean:** spelling suggestions from the Graph speller, one click to search again.
- **Recommended:** bookmarks and acronyms (Microsoft Search answers) above the documents, when turned on.
- **Documents only:** folders and libraries are left out (`IsDocument:true`), as in PnP's default query.
- Loading, empty and error states; retry with backoff on 429/503/504.
- Light and dark themes (Fluent UI v9), keyboard and screen reader support, strings in en-US and pt-BR.

## Screenshots

Taken from the local preview with fictional sample data.

**Inline, in the Copilot chat:** top 5 results, filter pills and the action toolbar on hover.

<p align="center"><img src="docs/screenshots/inline-documents.png" alt="Inline results" width="640"></p>

**Full screen:** Documents, People and Sites tabs, refiners with counts, thumbnails and highlighted text.

<img src="docs/screenshots/fullscreen-documents.png" alt="Full screen documents with refiners">

| Table layout | Preview panel |
|---|---|
| <img src="docs/screenshots/fullscreen-table.png" alt="Table layout"> | <img src="docs/screenshots/preview-panel.png" alt="Preview panel"> |

| People | Dark theme |
|---|---|
| <img src="docs/screenshots/fullscreen-people.png" alt="People vertical"> | <img src="docs/screenshots/fullscreen-dark.png" alt="Dark theme"> |

<p align="center"><img src="docs/screenshots/inline-people.png" alt="Inline people results" width="560"><br><em>Inline people results: "Who knows about Power BI?"</em></p>

## Requirements

- Node.js 22.14+ or 24 (see `engines` in `package.json`).
- A Microsoft 365 tenant with a **Microsoft 365 Copilot** license (also needed for the Workbench) and a tenant App Catalog.

## Getting started

```bash
npm install
npm start
```

Then open `https://<tenant>.sharepoint.com/_layouts/15/copilotworkbench.aspx`, accept the debug manifests and use **Fire turn** with props such as:

```json
{ "query": "annual report", "fileTypes": ["pdf"], "dateRange": "month" }
```

## Local UI preview

To see and tweak the UI without a tenant, run the preview. It uses mock Graph data and lets you switch the prompt, inline or full screen, light or dark theme, language, and simulated Graph errors:

```bash
npm run preview
```

Then open http://localhost:4400 (or `PORT=4401 npm run preview` for another port). The preview turns every feature on (all verticals, a sample connector, Recommended, a custom "Department" refiner) with fictional data. Try the prompts "budgt spreadsheets" (Did you mean), "VPN documents" (Recommended) and "Budget documents from John Doe" (ambiguous author). The preview lives in `preview/` and is not part of the SPFx package.

## Configuration (per tenant)

Copilot components have no property pane, so the settings that PnP Modern Search keeps in web part properties live in [`settings/searchSettings.ts`](src/copilotComponents/modernSearch/settings/searchSettings.ts). Set `TENANT_SETTINGS` and build. Every value is validated, and anything invalid falls back to the default.

| Setting | Default | What it does |
|---|---|---|
| `queryTemplate` | `{searchTerms}` | KQL template applied by Graph (`query.queryTemplate`), e.g. `{searchTerms} Path:"https://contoso.sharepoint.com/sites/hr"` |
| `documentsOnly` | `true` | Leaves folders out of Documents (`IsDocument:true`) |
| `spellingSuggestions` | `true` | "Did you mean" from the Graph speller |
| `promotedResults` | `false` | Bookmarks and acronyms above the documents |
| `verticals` | documents, news, pages, people, sites | Tabs and their order. Also `messages`, `chat`, `external:<key>` |
| `externalSources` | none | Graph connectors: `key`, `label`, `connectionId` and the schema `fields` to show |
| `refiners` | file type, site, author, date, size | Panel sections and their order; `{ kind: 'text', field: 'RefinableString00', label: 'Department' }` for a custom one |

Some features need extra delegated Graph permissions. Add them to `webApiPermissionRequests` in `config/package-solution.json` and approve them in **API access** before turning the feature on:

| Feature | Permission |
|---|---|
| Emails (`messages`) | `Mail.Read` |
| Teams messages (`chat`) | `Chat.Read`, `ChannelMessage.Read.All` |
| Graph connectors (`external:<key>`) | `ExternalItem.Read.All` |
| Recommended (`promotedResults`) | `Bookmark.Read.All`, `Acronym.Read.All` |

News and pages use the SharePoint managed properties `PromotedState` and `FileType:aspx`; check them in your tenant (see [Things to check](#things-to-check-in-a-real-tenant)).

## Tests and CI

```bash
npm test        # build, lint, unit tests, and the coverage gate
npm run verify  # npm test + packaging, the same as CI
```

- **Unit tests** (Jest) cover the KQL builder, settings validation, verticals, Graph request building and response mapping, speller, promoted results, filters and dates.
- **Coverage gate:** [`scripts/check-coverage.mjs`](scripts/check-coverage.mjs) fails the run when the search logic (`services/`, `settings/`, `filterLabels.ts`) drops below its minimum coverage.
- **CI:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `npm run verify` on every pull request and on pushes to `main` and `develop`. To block merging a failing PR, make the **Build, lint, test and package** check required in the branch protection rules for `main` and `develop`.
- **Releases:** [`.github/workflows/release.yml`](.github/workflows/release.yml) publishes a GitHub release with the `.sppkg` when a version tag (`v2.1.0`) is pushed.
- **Pre-push hook:** `npm install` points git at [`.githooks/`](.githooks/pre-push), which runs `npm test` before each push (`git push --no-verify` skips it once).

## Build, test and deploy

```bash
npm run build
```

This runs the unit tests (`heft test --production`) and packages `sharepoint/solution/copilot-modern-search.sppkg`.

To install a released version, download the `.sppkg` from [Releases](https://github.com/renatoromao/copilotux-modern-search/releases) instead of building it. Versions follow semantic versioning (`2.1.0`); what changed in each is in the [changelog](CHANGELOG.md). Branches, versions and how to publish a release: [docs/releasing.md](docs/releasing.md).

1. Upload the `.sppkg` to the tenant App Catalog with **Enable this app and add it to all sites** checked, then **Enable app**.
2. In the SharePoint admin center, **API access**: approve the Microsoft Graph permissions `Files.Read.All`, `Sites.Read.All` and `People.Read` (delegated), plus any you added for the optional features.
3. Select **Add to Teams** to sync the agent, then open **Copilot Modern Search** in Copilot.

## Component contract

The agent calls the `SearchDocuments` tool with:

| Prop | Type | Example |
|---|---|---|
| `query` | string (required) | `"annual report"` |
| `vertical` | `documents` · `people` · `sites` | `"people"` |
| `fileTypes` | string[] | `["pdf", "docx"]` |
| `site` | string, site title or URL | `"Finance"` |
| `author` | string | `"Ana Silva"` |
| `dateRange` | `today` · `week` · `month` · `quarter` · `year` · `any` | `"month"` |
| `modifiedFrom` / `modifiedTo` | yyyy-mm-dd (explicit range, wins over `dateRange`) | `"2026-03-01"` |
| `sortBy` | `relevance` · `modified` | `"modified"` |
| `layout` | `list` · `table` | `"table"` |

The schema is defined with Zod in `ModernSearchCopilotComponentProperties.ts`. The component validates the props again (`normalizeProps`), because the model can still send bad values, and builds the KQL itself:

| Prop | KQL |
|---|---|
| `query: "annual report"` | `"annual report"` |
| `fileTypes: ["pdf","docx"]` | `(FileType:pdf OR FileType:docx)` |
| `site: "Projects"` | `SiteTitle:"Projects"` (a URL becomes `Path:"…"`) |
| `author: "Ana Silva"` | `DisplayAuthor:"Ana Silva"` |
| `dateRange: "month"` | `LastModifiedTime>=<today − 30 days>` |
| `modifiedFrom` / `modifiedTo` | `LastModifiedTime>=2026-03-01 AND LastModifiedTime<=2026-05-31` |

People and sites searches use only the query text; file, author and date filters apply to documents.

Agent test prompts with expected props and KQL: [tests/prompts.md](tests/prompts.md).

## Project structure

```
copilot/                         Agent: declarativeAgent.json, instruction.txt, ai-plugin.json, Teams manifest
config/                          SPFx config (package-solution.json holds the Graph permissions)
src/copilotComponents/modernSearch/
├─ ModernSearchCopilotComponent.tsx          Entry point: Graph client, Copilot bridge, display mode
├─ ModernSearchCopilotComponent.manifest.json
├─ ModernSearchCopilotComponentProperties.ts Zod schema for the tool props
├─ components/                   React UI: inline, full screen, vertical tabs, document/person/site cards,
│                                 table, refiners, preview panel, pager, states
├─ services/                     kqlBuilder, SearchService (Graph call, mapping, retry), text helpers
├─ models/                       Props and result types
└─ loc/                          en-us.js, pt-br.js
tests/prompts.md                 10 agent test prompts
docs/design.md                   Design document
```

## Things to check in a real tenant

These could not be verified without a tenant and are the first things to look at in the Workbench:

- **SiteTitle** must be refinable and retrievable for the site refiner and site names. If it is not, site names fall back to the URL and the site refiner stays empty.
- Graph accepts `SiteTitle` in `fields`; if a tenant rejects it, remove it from `SEARCH_FIELDS` in `SearchService.ts`.
- **DisplayAuthor** must be refinable for the author refiner (it is in SharePoint Online by default). The property name is `AUTHOR_PROPERTY` in `kqlBuilder.ts`.
- **News and pages:** news is `FileType:aspx AND PromotedState:2`, pages are the other `.aspx` files. These are common SharePoint managed properties, not documented by Graph itself.
- **Bookmarks and acronyms:** Graph does not document the search hit shape for these, so the mapping is defensive; check the Recommended box with a real bookmark.
- **Size refiner** uses the `Size` managed property with fixed ranges in the KQL (no aggregation), and custom refiners need a **refinable** managed property.
- **AuthorOWSUSER** must be queryable for picking one of several people with the same name (it holds "email | display name | claim"). If picking a person returns nothing, change `AUTHOR_ID_PROPERTY` in `kqlBuilder.ts` (e.g. to `EditorOWSUSER` to match who last changed the file).
- The **preview panel** embeds the URL from `driveItem/preview` in an iframe inside the Copilot iframe. If the host's content security policy blocks it, the panel shows the thumbnail and a message instead, and **Open** still works.
- **People** search needs the `People.Read` permission approved.
- Clipboard access inside the Copilot iframe (there is a fallback, and the card shows "Couldn't copy" if both fail).

## Contributing

Contributions are welcome: bug reports, ideas and pull requests. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. In short:

1. Open an [issue](https://github.com/renatoromao/copilotux-modern-search/issues) for bugs, or to discuss a larger change before starting it.
2. Fork the repository and branch from `develop` (`feature/<short-name>`).
3. Run `npm test` and `npm run preview` to check your change; no tenant is needed for UI work.
4. Open the pull request to `develop`, not `main`, with a line under `[Unreleased]` in the [changelog](CHANGELOG.md).

`main` holds only released versions. How releases are made: [docs/releasing.md](docs/releasing.md).

## Privacy

The component runs inside your Microsoft 365 tenant. It calls only Microsoft Graph, with the signed-in user's delegated permissions, so people see only the documents they already have access to. It has no back end and sends no data outside the tenant.

## License

[MIT](LICENSE). You can use, change and redistribute it, including commercially, as long as the copyright notice stays with the code.

## Author

**Renato Romão** designed and developed this project.

- LinkedIn: [linkedin.com/in/renatoromao](https://www.linkedin.com/in/renatoromao/)
- GitHub: [github.com/renatoromao](https://github.com/renatoromao)
- Email: [renato.romao@hotmail.com](mailto:renato.romao@hotmail.com)

Feedback, issues and ideas are welcome in [GitHub Issues](https://github.com/renatoromao/copilotux-modern-search/issues).
