// Metadata-only seeding: adds a `planned` asset for each item word and lesson title in the content.
//   npm run audio:seed              all locales that have content   |   npm run audio:seed -- mr-IN
// It creates no recording, no file, no approval; it only adds missing entries and never changes an existing one.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readCurriculum } from './content-db/source';
import { AUDIO_SRC, manifestPathFor, voicesPathFor } from './audio/files';
import {
  loadManifestFile,
  parseManifest,
  parseVoices,
  readJson,
  writeManifest,
  writeVoices,
} from './audio/manifest';
import { emptyManifest, emptyVoices, seedManifest } from './audio/seed';
import { ROOT } from './audio/cli';

async function main() {
  const locales = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const targets = locales.length > 0 ? locales : ['mr-IN'];
  for (const locale of targets) {
    const curriculum = readCurriculum(locale);
    const existing = existsSync(manifestPathFor(ROOT, locale));
    const current = existing
      ? parseManifest(loadManifestFile(ROOT, locale))
      : { manifest: emptyManifest(locale), problems: [] as string[] };
    if (!current.manifest)
      throw new Error(`the existing manifest is invalid, fix it first:\n${current.problems.join('\n')}`);
    const { manifest, added } = seedManifest(current.manifest, curriculum);
    await writeManifest(ROOT, manifest);
    if (!existsSync(voicesPath())) await writeVoices(ROOT, emptyVoices(locale));
    else if (!parseVoices(readJson(voicesPath())).voices) throw new Error('voices.json is invalid');
    for (const speaker of ['narrator', 'gajju']) {
      const dir = join(ROOT, AUDIO_SRC, locale, speaker);
      mkdirSync(dir, { recursive: true });
      if (!existsSync(join(dir, '.gitkeep'))) writeFileSync(join(dir, '.gitkeep'), '');
    }
    console.log(
      `${locale}: ${added} planned asset(s) added, ${manifest.assets.length} in total. No recordings, files or approvals were created.`,
    );
  }
}
const voicesPath = () => voicesPathFor(ROOT);
void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
