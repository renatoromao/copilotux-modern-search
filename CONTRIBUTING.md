# Contributing

Bug reports, ideas and pull requests are welcome.

## Issues

- **Bugs:** open an [issue](https://github.com/renatoromao/copilotux-modern-search/issues) with the version (from the release or `config/package-solution.json`), the prompt you used, what you expected and what happened. A screenshot and the query from **Show query** help a lot. Leave out tenant names, people and document titles.
- **Ideas:** open an issue before starting anything large, so we can agree on the approach before you spend time on it.

## Setting up

1. Fork the repository and clone your fork.
2. Install and check that everything passes:
   ```bash
   npm install
   npm test
   ```
   `npm install` also turns on the pre-push hook, which runs `npm test` before every push.
3. Work on the UI without a tenant with the local preview (mock Graph data):
   ```bash
   npm run preview
   ```
   To test against a real tenant you need a Microsoft 365 Copilot license; see [Getting started](README.md#getting-started).

## Making a change

Branch from `develop`, not `main`. `main` only holds released versions.

```bash
git checkout develop
git pull
git checkout -b feature/<short-name>
```

When it is done, push to your fork and open a pull request **to `develop`**. GitHub picks `main` by default, so change the base branch when you open it.

Before opening the pull request:

- [ ] `npm test` passes (build, lint, unit tests and the coverage gate). CI runs the same checks on the pull request.
- [ ] Changes to the search logic (`services/`, `settings/`, `filterLabels.ts`) come with unit tests next to the file (`*.test.ts`).
- [ ] New UI text is in both `loc/en-us.js` and `loc/pt-br.js`.
- [ ] UI changes include a before and after screenshot, from `npm run preview` if you have no tenant.
- [ ] A line under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md) says what changed, for people installing the next release.
- [ ] No tenant URLs, real names or customer data in code, tests, examples or screenshots.

## Keep existing installs working

People install this in their tenants, so a pull request must not:

- change `solution.id` in `config/package-solution.json`, the component ID in its manifest, or the Teams app `id`;
- rename or remove a tool prop, a setting in `settings/searchSettings.ts` or a Graph permission without keeping the old one working. If that can't be avoided, say so in the pull request; it needs a major version;
- change versions. The maintainer sets them when releasing.

## License

By opening a pull request, you agree that your contribution is licensed under the project's [MIT License](LICENSE).

## Releases

The maintainer merges `develop` into `main` and publishes releases; see [docs/releasing.md](docs/releasing.md). Your change ships in the next release after it is merged, and the release notes list your pull request.
