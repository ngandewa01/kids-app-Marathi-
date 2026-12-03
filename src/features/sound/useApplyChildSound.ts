import { useEffect, useRef } from 'react';
import type { AudioManager } from '../../audio/manager';
import { useData } from '../../data/store';
import { loadSoundSettings } from './soundSettings';

/**
 * Applies the active child's own sound settings to the manager, silently: switching profile plays NOTHING (R2). Ready for
 * A3's lesson screens; in A2 it is used only by the developer panel. Settings are read when the screen that uses this
 * opens, never at app start.
 */
export function useApplyChildSound(manager: AudioManager | null, onLoaded?: (ok: boolean) => void) {
  const activeChildId = useData((s) => s.activeChildId);
  const read = useData((s) => s.readChildSettings);
  const notify = useRef(onLoaded);
  useEffect(() => {
    notify.current = onLoaded;
  });
  useEffect(() => {
    if (!manager) return;
    let cancelled = false;
    manager.stop("applying another child's settings");
    void loadSoundSettings(read, activeChildId).then(({ settings, ok }) => {
      if (cancelled) return;
      manager.setSettings(settings);
      notify.current?.(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [manager, activeChildId, read]);
}
