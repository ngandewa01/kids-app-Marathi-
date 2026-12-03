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
    'content.spike.db',
    'LESSON_TIMING_PANEL',
    'AUDIO_A0_PANEL',
    'spike-a0-tone',
    'AUDIO_A2_PANEL',
    'dev.narrator.word.tone',
    'AUDIO_A3_PANEL',
    'dev.pilot-tone',
  ]) {
    if (text.includes(marker)) problems.push(`${file} contains developer-only text "${marker}"`);
  }
}
for (const file of files.filter((f) => f.includes('/assets/'))) {
  const size = statSync(file).size;
  if (size > 1_000_000) problems.push(`${file} is a ${(size / 1e6).toFixed(1)} MB asset in a normal build`);
}

// Since Milestone 3 C3 the learning content is part of the app: a normal build MUST contain the
// production content database. It is bundled as a hashed asset, so it is recognised by its content:
// a SQLite file with the production tables. (The small developer test databases do not have them.)
const hasContentDatabase = files
  .filter((f) => f.includes('/assets/'))
  .some((file) => {
    const bytes = readFileSync(file);
    return (
      bytes.subarray(0, 15).toString('latin1') === 'SQLite format 3' &&
      bytes.includes('lesson_items') &&
      bytes.includes('flow_template_steps')
    );
  });
if (!hasContentDatabase) {
  problems.push('the bundle does not contain the content database: it is not wired into the app');
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Normal bundle contains no developer tools, no large test assets, and the content database.');
