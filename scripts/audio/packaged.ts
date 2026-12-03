import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listFiles, sha256Hex } from './files';
import { parseRegistry } from './registry';

/**
 * Rule 18: the audio files inside an exported app bundle must be exactly what the registry lists, and never a developer
 * tone or a test fixture. Audio is recognised by its content (the bundler renames assets), not by a file name.
 */
export function looksLikeAudio(bytes: Uint8Array): boolean {
  const ascii = (o: number, n: number) => String.fromCharCode(...bytes.slice(o, o + n));
  return (
    (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') ||
    ascii(4, 4) === 'ftyp' ||
    ascii(0, 3) === 'ID3' ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) ||
    ascii(0, 4) === 'OggS' ||
    ascii(0, 4) === 'fLaC' ||
    (ascii(0, 4) === 'FORM' && ascii(8, 4) === 'AIFF') ||
    ascii(0, 4) === 'caff'
  );
}

export type PackagedInput = {
  distDir: string;
  /** The text of every locale's generated registry. */
  registryTexts: string[];
  /** Hashes of developer tones and test fixtures. */
  referenceHashes: Set<string>;
  /** True once application code imports the registry (A2 onward). Before that, no registered clip is bundled. */
  registryImportedByApp: boolean;
};

export function packagedAudioProblems(input: PackagedInput): string[] {
  const problems: string[] = [];
  const registered = new Set<string>();
  for (const text of input.registryTexts)
    for (const clip of parseRegistry(text).clips) registered.add(clip.sha256);

  const found = new Set<string>();
  for (const file of listFiles(join(input.distDir, 'assets'))) {
    const bytes = readFileSync(join(input.distDir, 'assets', file));
    if (!looksLikeAudio(bytes)) continue;
    const hash = sha256Hex(bytes);
    found.add(hash);
    if (input.referenceHashes.has(hash))
      problems.push(`assets/${file}: [rule 18 bundle] a developer tone or test fixture is in the bundle`);
    else if (!registered.has(hash))
      problems.push(
        `assets/${file}: [rule 18 bundle] an audio file is in the bundle that the registry does not list`,
      );
  }
  if (input.registryImportedByApp) {
    for (const hash of registered) {
      if (!found.has(hash))
        problems.push(
          `registry: [rule 18 bundle] a registered clip (${hash.slice(0, 12)}...) is missing from the bundle`,
        );
    }
  }
  return problems;
}
