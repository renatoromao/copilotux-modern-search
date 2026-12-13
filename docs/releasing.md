# Branches, versions and releases

People install Copilot Modern Search from the `.sppkg` attached to a [GitHub release](https://github.com/renatoromao/copilotux-modern-search/releases), never from a branch. Work can go into `develop` at any time without affecting anyone; only a release reaches tenants.

## Branches

| Branch | Holds | Changes through |
|---|---|---|
| `main` | The latest final release | Pull requests from `develop` or `hotfix/*` |
| `develop` | The next version | Pull requests from `feature/*` |
| `feature/<name>` | One feature or fix, branched from `develop` | Direct commits |
| `hotfix/<name>` | An urgent fix to the latest release, branched from `main` | Direct commits; merged into `main`, then `main` into `develop` |

CI ([`ci.yml`](../.github/workflows/ci.yml)) runs on every pull request and on pushes to `main` and `develop`.

## Day-to-day work

Every change starts from `develop`, on a branch of its own. Outside contributors do the same on a fork; see [CONTRIBUTING.md](../CONTRIBUTING.md).

```bash
git checkout develop
git pull
git checkout -b feature/<short-name>
```

Commit as you go. When it is done, add a line under `[Unreleased]` in the [changelog](../CHANGELOG.md), push and open a pull request to `develop`:

```bash
git push -u origin feature/<short-name>
gh pr create --base develop
```

Merge it when CI passes. The change then waits in `develop` until the next release, so nobody who installed the `.sppkg` is affected.

- Small changes (wording, docs) can go straight to `develop`, but a pull request runs CI first and shows up in the release notes.
- Never commit to `main`. It only takes pull requests from `develop` at release time, and from `hotfix/*`.
- An urgent fix to a released version starts from `main` instead: see [Hotfixes](#hotfixes).

## Versions

Versions follow [semantic versioning](https://semver.org/): `2.1.0`, `2.1.1`, `3.0.0`, and `2.1.0-beta.1` for pre-releases. See the [changelog](../CHANGELOG.md) for what each part means.

`npm run version:set -- <version>` writes it to every file that carries one:

| File | Final release | Pre-release |
|---|---|---|
| `package.json` | `2.1.0` | `2.1.0-beta.1` |
| `config/package-solution.json` (solution and features) | `2.1.0.0` | `2.1.0.1` (the last number is the beta number) |
| `copilot/manifest.json` (Teams) | `2.1.0` | `2.1.0` (Teams accepts no suffix) |

The script refuses a version whose SharePoint number is not higher than the current one, because the App Catalog and Teams would not offer it as an update. The one exception is the final release after its own pre-releases (`2.1.0-beta.2` → `2.1.0`). `--force` skips the check.

Because a pre-release and its final release share the Teams version, install pre-releases in a test tenant, not in the tenant that runs the final releases.

## Making a release

1. On `develop`, set the version and move the `[Unreleased]` changelog entries under a heading for it:
   ```bash
   npm run version:set -- 2.1.0
   ```
   ```markdown
   ## [2.1.0] - 2027-01-15
   ```
   Commit both: `Release 2.1.0`.
2. Open a pull request from `develop` to `main` and merge it when CI passes.
3. Tag the merge on `main` and push the tag:
   ```bash
   git checkout main && git pull
   git tag v2.1.0
   git push origin v2.1.0
   ```
4. The [release workflow](../.github/workflows/release.yml) checks that the files carry the tag's version and that the commit is on `main`, runs `npm run verify`, and publishes the release with `copilot-modern-search.sppkg` attached. Its notes are the changelog section followed by the list of merged pull requests. Use full GitHub URLs for links in the changelog, because relative links do not work on the release page.

The `.sppkg` keeps the same file name in every release. Uploading it to the App Catalog then replaces the installed version instead of adding a second app.

### Pre-releases

Tag `develop` directly; no merge into `main` is needed:

```bash
npm run version:set -- 2.1.0-beta.1
git commit -am "Release 2.1.0-beta.1"
git tag v2.1.0-beta.1
git push origin develop v2.1.0-beta.1
```

The release is marked **Pre-release** on GitHub, so it is not shown as the latest version.

### Hotfixes

Branch `hotfix/<name>` from `main`, fix it, set a patch version (`2.1.1`) and add a changelog section, merge into `main` by pull request, and tag as above. Then merge `main` into `develop` so the fix is not lost.

## Not breaking existing installs

- Never change `solution.id` in `config/package-solution.json`, the component ID in its manifest, or the Teams app `id`. A new ID makes SharePoint and Teams install a second app instead of upgrading.
- Renaming or removing a setting, a tool prop or a Graph permission needs a major version and an upgrade note in the changelog. Prefer keeping the old name working with a default.
- A new Graph permission needs approval in **API access** after the upgrade; list it in the changelog.
