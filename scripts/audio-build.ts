// Generates the deterministic registry of APPROVED current revisions: src/audio/generated/<locale>.ts
//   npm run audio:build
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { registryPathFor } from './audio/files';
import { loadManifestFile, parseManifest } from './audio/manifest';
import { registryClips, renderRegistry } from './audio/registry';
import { audioLocales, ROOT } from './audio/cli';

async function main() {
  let failed = false;
  for (const locale of audioLocales()) {
    const { manifest, problems } = parseManifest(loadManifestFile(ROOT, locale));
    if (!manifest) {
      failed = true;
      console.error(problems.join('\n'));
      continue;
    }
    const path = registryPathFor(ROOT, locale);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, await renderRegistry(manifest, path));
    console.log(
      `${locale}: registry written with ${registryClips(manifest).length} approved clip(s): ${path}`,
    );
  }
  process.exit(failed ? 1 : 0);
}
void main();
