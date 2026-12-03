// After `npm run export:android`/`export:ios`: the exported bundle's audio files must be exactly what the registry lists,
// and never a developer tone or a test fixture (rule 18). Recognises audio by content, because the bundler renames assets.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { referenceAudioHashes } from './audio/check';
import { audioLocales, ROOT } from './audio/cli';
import { listFiles, registryPathFor } from './audio/files';
import { packagedAudioProblems } from './audio/packaged';

const registryTexts = audioLocales().map((locale) => readFileSync(registryPathFor(ROOT, locale), 'utf8'));
// Once any application file imports the generated registry (A2 onward), the registered clips must be bundled too.
const registryImportedByApp = listFiles(join(ROOT, 'src'))
  .filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith('audio/generated/'))
  .some((f) => /audio\/generated\//.test(readFileSync(join(ROOT, 'src', f), 'utf8')));

const problems = packagedAudioProblems({
  distDir: join(ROOT, 'dist'),
  registryTexts,
  referenceHashes: referenceAudioHashes(ROOT),
  registryImportedByApp,
});
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(
  'The exported bundle contains no audio except what the registry lists, and no developer tone or test fixture.',
);
