// Sets the release version in every file that carries one.
//
// Usage: npm run version:set -- 2.1.0          final release
//        npm run version:set -- 2.1.0-beta.1   pre-release (beta, rc...)
//        node scripts/set-version.mjs --check v2.1.0   fail if the files don't match the tag (used by the release workflow)
//        add --force to allow a version that is not higher than the current one
//
// Files:
//   package.json                   full version, e.g. 2.1.0-beta.1
//   config/package-solution.json   4 numbers (SharePoint): 2.1.0.0 for a final release, 2.1.0.<n> for pre-release <n>
//   copilot/manifest.json          x.y.z (Teams accepts no pre-release suffix)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const write = (file, json) => writeFileSync(join(root, file), JSON.stringify(json, null, 2) + '\n');

const SOLUTION = 'config/package-solution.json';
const PACKAGE = 'package.json';
const TEAMS = 'copilot/manifest.json';

function fail(message) {
  console.error(`set-version: ${message}`);
  process.exit(1);
}

// "v2.1.0-beta.1" -> { semver: '2.1.0-beta.1', base: '2.1.0', sharepoint: '2.1.0.1', prerelease: true }
export function parseVersion(input) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+)\.(\d+))?$/.exec(String(input ?? '').trim());
  if (!match) {
    return undefined;
  }
  const [, major, minor, patch, label, number] = match;
  const base = `${Number(major)}.${Number(minor)}.${Number(patch)}`;
  const prerelease = label !== undefined;
  return {
    semver: prerelease ? `${base}-${label}.${Number(number)}` : base,
    base,
    sharepoint: `${base}.${prerelease ? Number(number) : 0}`,
    prerelease
  };
}

const compareNumbers = (a, b) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
};

function current() {
  return {
    package: read(PACKAGE).version,
    sharepoint: read(SOLUTION).solution.version,
    teams: read(TEAMS).version
  };
}

function check(tag) {
  const wanted = parseVersion(tag);
  if (!wanted) {
    fail(`"${tag}" is not a version tag like v2.1.0 or v2.1.0-beta.1`);
  }
  const files = current();
  const mismatches = [
    [PACKAGE, files.package, wanted.semver],
    [SOLUTION, files.sharepoint, wanted.sharepoint],
    [TEAMS, files.teams, wanted.base]
  ].filter(([, actual, expected]) => actual !== expected);
  if (mismatches.length) {
    for (const [file, actual, expected] of mismatches) {
      console.error(`  ${file}: ${actual}, expected ${expected}`);
    }
    fail(`the files don't match ${tag}. Run "npm run version:set -- ${wanted.semver}", commit, and tag again.`);
  }
  console.log(`Files match ${tag}`);
}

function set(input, force) {
  const next = parseVersion(input);
  if (!next) {
    fail(`"${input}" is not a version like 2.1.0 or 2.1.0-beta.1`);
  }
  const files = current();
  const previous = parseVersion(files.package);

  // SharePoint and Teams only offer an update when the number goes up. The one exception:
  // the final release after its own pre-releases (2.1.0-beta.3 -> 2.1.0) has a lower SharePoint number.
  const higher = compareNumbers(next.sharepoint, files.sharepoint) > 0;
  const finishesPrerelease = previous?.prerelease && previous.base === next.base;
  const same = files.package === next.semver;
  const backToPrerelease = previous && !previous.prerelease && next.prerelease && previous.base === next.base;
  if (backToPrerelease && !force) {
    fail(`${next.semver} is a pre-release of ${previous.base}, which is already released. Use a higher version, e.g. ${next.base.replace(/\d+$/, (n) => Number(n) + 1)}-beta.1.`);
  }
  if (!higher && !finishesPrerelease && !same && !force) {
    fail(`${next.semver} (SharePoint ${next.sharepoint}) is not higher than the current ${files.package} (SharePoint ${files.sharepoint}). Tenants would not see it as an update. Use --force to set it anyway.`);
  }

  const solution = read(SOLUTION);
  solution.solution.version = next.sharepoint;
  for (const feature of solution.solution.features ?? []) {
    feature.version = next.sharepoint;
  }
  write(SOLUTION, solution);

  const pkg = read(PACKAGE);
  pkg.version = next.semver;
  write(PACKAGE, pkg);

  const teams = read(TEAMS);
  teams.version = next.base;
  write(TEAMS, teams);

  console.log(`Version ${next.semver} (SharePoint ${next.sharepoint}, Teams ${next.base})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const checkIndex = args.indexOf('--check');
  if (checkIndex !== -1) {
    check(args[checkIndex + 1]);
  } else {
    const version = args.find((arg) => !arg.startsWith('--'));
    if (!version) {
      fail('give a version, e.g. npm run version:set -- 2.1.0');
    }
    set(version, args.includes('--force'));
  }
}
