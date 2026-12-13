// Fails when the search logic loses test coverage. Heft only prints Jest's
// coverageThreshold warnings, so the check is done here, from the
// json-summary report written by `heft test` (jest-output/coverage).
//
// Usage: node scripts/check-coverage.mjs   (run by `npm test`)
import { readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = 'src/copilotComponents/modernSearch/';

// Folder or file (relative to the component) -> minimum % per metric.
const THRESHOLDS = {
  'services/': { lines: 90, functions: 85, branches: 70 },
  'settings/': { lines: 90, functions: 85, branches: 70 },
  'components/filterLabels.ts': { lines: 90, functions: 85, branches: 60 }
};

let summary;
try {
  summary = JSON.parse(readFileSync(join(root, 'jest-output/coverage/coverage-summary.json'), 'utf8'));
} catch {
  console.error('check-coverage: jest-output/coverage/coverage-summary.json not found. Run `heft test` first.');
  process.exit(1);
}

const files = Object.entries(summary)
  .filter(([file]) => file !== 'total')
  .map(([file, data]) => [relative(root, file).split(sep).join('/'), data]);

let failed = false;
for (const [target, min] of Object.entries(THRESHOLDS)) {
  const matches = files.filter(([file]) => file.startsWith(base + target) && !file.endsWith('.test.ts'));
  if (matches.length === 0) {
    console.error(`check-coverage: no coverage data for ${target}`);
    failed = true;
    continue;
  }
  for (const metric of Object.keys(min)) {
    const covered = matches.reduce((n, [, d]) => n + d[metric].covered, 0);
    const total = matches.reduce((n, [, d]) => n + d[metric].total, 0);
    const pct = total === 0 ? 100 : (covered / total) * 100;
    const ok = pct >= min[metric];
    failed ||= !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${target.padEnd(28)} ${metric.padEnd(9)} ${pct.toFixed(1).padStart(5)}% (min ${min[metric]}%)`);
  }
}
if (failed) {
  console.error('check-coverage: coverage below the minimum. Add tests for the new logic.');
  process.exit(1);
}
