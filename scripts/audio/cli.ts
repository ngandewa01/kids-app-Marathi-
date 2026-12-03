import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { readCurriculum } from '../content-db/source';
import { AUDIO_SRC } from './files';

/** Small helpers shared by the audio command-line wrappers. */

export const ROOT = process.cwd();

/** Locales that have an audio-src folder with a manifest. */
export function audioLocales(root = ROOT): string[] {
  const dir = join(root, AUDIO_SRC);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => statSync(join(dir, name)).isDirectory() && existsSync(join(dir, name, 'manifest.json')))
    .sort();
}

/** The content for a locale, or null for a locale that has none (for example the language-neutral `zxx`). */
export function curriculumFor(locale: string, root = ROOT): Curriculum | null {
  return existsSync(join(root, 'content-src', locale, 'pack.json')) ? readCurriculum(locale) : null;
}

export function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}
export const hasFlag = (args: string[], name: string) => args.includes(`--${name}`);

/** The manifest as it was at a git ref, or null when the ref or the file does not exist (a new file has nothing to compare with). */
export function manifestAtRef(ref: string | undefined, locale: string): unknown {
  if (!ref || /^0+$/.test(ref)) return null;
  try {
    return JSON.parse(
      execFileSync('git', ['show', `${ref}:${AUDIO_SRC}/${locale}/manifest.json`], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    );
  } catch {
    return null;
  }
}
