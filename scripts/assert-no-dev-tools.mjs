// Fails if a normal (developer tools off) bundle still contains Milestone 0 developer code or
// large test assets. Run after `npm run export:android` or `npm run export:ios`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'dist';
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

const files = walk(root);
const problems = [];

for (const file of files.filter((f) => /\.(hbc|js)$/.test(f))) {
  const text = readFileSync(file).toString('latin1');
  for (const marker of [
    'spike_missing_file',
    'Package: rive-react-native',
    'SOBO-Idle',
    'spike-narrator',
    'CONTENT_DB_SPIKE',
    'CONTENT_C1_DEVICE_CHECK',
    'PROGRESS_C2_DEVICE_CHECK',
    'c2-check.db',
    // Milestone 3 C1 only: nothing in a normal build opens the content database yet. Remove this
    // marker when start-up wiring lands (C3), because a normal build will then contain it.
    'content.mr-IN.db',
    'content.spike.db',
  ]) {
    if (text.includes(marker)) problems.push(`${file} contains developer-only text "${marker}"`);
  }
}
for (const file of files.filter((f) => f.includes('/assets/'))) {
  const size = statSync(file).size;
  if (size > 1_000_000) problems.push(`${file} is a ${(size / 1e6).toFixed(1)} MB asset in a normal build`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Normal bundle contains no developer tools and no large test assets.');
