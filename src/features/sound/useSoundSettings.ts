import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SOUND_SETTINGS, type SoundSettingName, type SoundSettings } from '../../audio/settings';
import { useData } from '../../data/store';
import { loadSoundSettings, saveSoundSetting } from './soundSettings';

export type SoundSettingsState = {
  settings: SoundSettings;
  status: 'loading' | 'ready';
  /** True after a switch could not be saved (it has been put back). Cleared by the next change. */
  saveFailed: boolean;
  /** Changes one switch for this child: optimistic, put back if saving fails. */
  change: (name: SoundSettingName, value: boolean) => Promise<void>;
};

type Loaded = { childId: string | null; settings: SoundSettings };

/**
 * One child's sound settings for a screen. Read when the screen opens (never at app start), saved per child, and a
 * child switch loads that child's own values (the previous child's values are never shown for another child).
 * Nothing here plays a sound.
 */
export function useSoundSettings(childId: string | null): SoundSettingsState {
  const read = useData((s) => s.readChildSettings);
  const write = useData((s) => s.writeChildSetting);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failure, setFailure] = useState<{ childId: string | null; failed: boolean }>({
    childId: null,
    failed: false,
  });

  useEffect(() => {
    let cancelled = false;
    void loadSoundSettings(read, childId).then(({ settings }) => {
      if (!cancelled) setLoaded({ childId, settings });
    });
    return () => {
      cancelled = true;
    };
  }, [childId, read]);

  // Values belong to the child they were loaded for; for any other child the screen is "loading" with the defaults.
  const ready = loaded !== null && loaded.childId === childId;
  const settings = ready ? loaded.settings : DEFAULT_SOUND_SETTINGS;

  const change = useCallback(
    async (name: SoundSettingName, value: boolean) => {
      if (!childId) return;
      const previous = settings[name];
      const apply = (v: boolean) =>
        setLoaded((l) => (l && l.childId === childId ? { ...l, settings: { ...l.settings, [name]: v } } : l));
      apply(value);
      setFailure({ childId, failed: false });
      try {
        await saveSoundSetting(write, childId, name, value);
      } catch {
        apply(previous); // put the switch back (only for that child's values)
        setFailure({ childId, failed: true });
      }
    },
    [childId, settings, write],
  );

  return {
    settings: { ...settings },
    status: ready ? 'ready' : 'loading',
    saveFailed: failure.failed && failure.childId === childId,
    change,
  };
}
