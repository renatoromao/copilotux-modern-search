// Prints the CHANGELOG.md section for a version, used as the GitHub release notes.
// Prints nothing when the changelog has no section for it (usual for pre-releases).
//
// Usage: node scripts/release-notes.mjs v2.1.0
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = String(process.argv[2] ?? '').replace(/^v/, '');
const lines = readFileSync(join(root, 'CHANGELOG.md'), 'utf8').split('\n');

const start = lines.findIndex((line) => line.startsWith(`## [${version}]`));
if (start !== -1) {
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## ') || /^\[[^\]]+\]:/.test(line));
  console.log(rest.slice(0, end === -1 ? undefined : end).join('\n').trim());
}
