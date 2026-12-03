import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { AudioManager } from '../../audio/manager';
import { useData } from '../../data/store';

/**
 * Keeps playback from outliving what the child is looking at (requirements R2 and R3). While a screen that can play
 * sound is mounted:
 *  - leaving the app (background, lock) is an interruption: the clip stops and never resumes;
 *  - leaving the screen stops the clip;
 *  - switching the child stops the clip and plays nothing.
 * It never starts a sound.
 */
/** Audio must never be able to break a screen (INV-1): anything the manager throws is discarded. */
function safely(work: () => void) {
  try {
    work();
  } catch {
    // ignored on purpose
  }
}

export function useAudioLifecycle(manager: AudioManager | null) {
  const activeChildId = useData((s) => s.activeChildId);

  useEffect(() => {
    if (!manager) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') safely(() => manager.interrupt(`the app went to ${state}`));
    });
    return () => {
      subscription.remove();
      safely(() => manager.stop('the screen was left'));
    };
  }, [manager]);

  useEffect(() => {
    // Runs on every change of the active child (and once at mount, when nothing plays and the stop is a no-op).
    if (manager) safely(() => manager.stop('the active child changed'));
  }, [manager, activeChildId]);
}
