import { createCatalogue, type Catalogue } from './catalogue';

/**
 * The generated registries, loaded on demand. The `require` is inside the function on purpose: nothing here is evaluated
 * when the app starts (requirement R7). A language with no registry has no clips.
 */
const REGISTRIES: Record<string, () => { AUDIO_CLIPS: Record<string, never> }> = {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  'mr-IN': () => require('./generated/mr-IN'),
};

export function loadProductionCatalogue(locale: string): Catalogue {
  try {
    return createCatalogue(REGISTRIES[locale]?.().AUDIO_CLIPS);
  } catch {
    return createCatalogue(null); // an unreadable registry means no clips, never a crash
  }
}

/**
 * True when at least one approved production clip exists in any registry. Developer tones and test fixtures are never in
 * a registry, so they never count. The Sound screen entry in the parent area is shown only when this is true (decision Q2).
 */
export function hasApprovedClips(): boolean {
  return Object.keys(REGISTRIES).some((locale) => loadProductionCatalogue(locale).size() > 0);
}

/**
 * True when at least one production sound effect exists. None does in M4 (decision D6), so the "Sound effects" row of the
 * parent screen stays hidden; the setting itself is stored from the start so nothing needs migrating later.
 */
export function hasProductionEffects(): boolean {
  return Object.keys(REGISTRIES).some((locale) => {
    try {
      const clips = REGISTRIES[locale]?.().AUDIO_CLIPS ?? {};
      return Object.values(clips).some((clip) => (clip as { category?: string }).category === 'effect');
    } catch {
      return false;
    }
  });
}
