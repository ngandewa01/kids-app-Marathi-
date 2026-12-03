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

/**
 * The manifest as it was at the point this change branched from `ref` (the merge base, so a base branch that moved on is not
 * mistaken for a removal), or null when no ref is given or the ref is all zeros (a new branch has nothing to compare with),
 * or when the manifest did not exist there yet.
 * FAILS CLOSED: a ref that cannot be resolved (for example after a force-push) is an error, never a silent skip of the
 * immutability check.
 */
export function manifestAtRef(ref: string | undefined, locale: string, cwd: string = process.cwd()): unknown {
  if (!ref || /^0+$/.test(ref)) return null;
  const git = (args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    git(['cat-file', '-e', `${ref}^{commit}`]);
  } catch {
    throw new Error(
      `cannot compare with ${ref}: that commit is not in this clone (a shallow clone or a force-push?). Fetch full history (fetch-depth: 0); the immutability check will not be skipped silently`,
    );
  }
  let base = ref;
  try {
    base = git(['merge-base', ref, 'HEAD']).trim() || ref;
  } catch {
    // unrelated histories: compare with the ref itself
  }
  const path = `${AUDIO_SRC}/${locale}/manifest.json`;
  try {
    git(['cat-file', '-e', `${base}:${path}`]);
  } catch {
    return null; // the manifest did not exist at the base: a new file has nothing to compare with
  }
  return JSON.parse(git(['show', `${base}:${path}`]));
}

/**
 * Which audio profile a build must satisfy (a production build is always `release`). Ordinary development, CI and preview builds need none (they must not fail only
 * because no production recording exists). A production build must satisfy `release`.
 * AUDIO_PROFILE (none|pilot|release) overrides; otherwise EAS_BUILD_PROFILE=production means release.
 */
export function profileForBuild(env: Record<string, string | undefined>): 'pilot' | 'release' | null {
  // A production build can never be switched down: no override applies to it.
  if (env.EAS_BUILD_PROFILE === 'production') return 'release';
  const explicit = env.AUDIO_PROFILE?.trim();
  if (!explicit || explicit === 'none') return null;
  if (explicit === 'pilot' || explicit === 'release') return explicit;
  throw new Error(`AUDIO_PROFILE must be none, pilot or release, not "${explicit}"`);
}
