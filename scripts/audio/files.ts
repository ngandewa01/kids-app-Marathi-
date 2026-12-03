import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const sha256Hex = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export const sha256File = (path: string) => sha256Hex(readFileSync(path));

/** Every file under `dir` (relative, forward slashes), skipping `skip` directory names. Empty when `dir` does not exist. */
export function listFiles(dir: string, skip: readonly string[] = []): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  const walk = (current: string) => {
    for (const name of readdirSync(current)) {
      if (skip.includes(name)) continue;
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(dir, path).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

export const AUDIO_SRC = 'audio-src';
export const REGISTRY_DIR = 'src/audio/generated';
export const registryPathFor = (root: string, locale: string) => join(root, REGISTRY_DIR, `${locale}.ts`);
export const manifestPathFor = (root: string, locale: string) =>
  join(root, AUDIO_SRC, locale, 'manifest.json');
export const voicesPathFor = (root: string) => join(root, AUDIO_SRC, 'voices.json');
