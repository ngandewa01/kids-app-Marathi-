import type { AudioManager } from '../../audio/manager';

/**
 * The one AudioManager the app uses, created on first use. Nothing in this file touches audio when it is imported, and
 * the engine adapter, the sound library and the clip registry are `require`d inside the function, so they are not
 * evaluated when the app starts (requirement R7). Tests and the developer panel can supply their own manager.
 */
let manager: AudioManager | null = null;

export function getAudioManager(locale: string): AudioManager {
  if (!manager) {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { createAudioManager } = require('../../audio/manager') as typeof import('../../audio/manager');
    const { createExpoEngine } = require('../../audio/expoEngine') as typeof import('../../audio/expoEngine');
    const { loadProductionCatalogue } =
      require('../../audio/productionCatalogue') as typeof import('../../audio/productionCatalogue');
    /* eslint-enable @typescript-eslint/no-require-imports */
    manager = createAudioManager({ engine: createExpoEngine(), catalogue: loadProductionCatalogue(locale) });
  }
  return manager;
}

/**
 * The manager for a lesson, or null when there is nothing to play. With no approved clip (today's situation) this loads
 * NOTHING: no sound library, no engine, no player (so a lesson costs no audio code at all). Developer builds and tests
 * may have installed a manager of their own; that one is used.
 */
export function getLessonAudioManager(locale: string): AudioManager | null {
  if (manager) return manager;
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { loadProductionCatalogue } =
    require('../../audio/productionCatalogue') as typeof import('../../audio/productionCatalogue');
  /* eslint-enable @typescript-eslint/no-require-imports */
  if (loadProductionCatalogue(locale).size() === 0) return null;
  return getAudioManager(locale);
}

/** Whether a manager has been created yet (the start-up tests assert it has not). */
export const audioManagerExists = () => manager !== null;

/** Replaces or clears the manager (tests only). */
export function setAudioManagerForTests(next: AudioManager | null) {
  try {
    manager?.dispose();
  } catch {
    // a failing manager must not stop it being replaced
  }
  manager = next;
}
