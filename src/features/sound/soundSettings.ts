import {
  DEFAULT_SOUND_SETTINGS,
  SOUND_SETTING_KEYS,
  encodeSetting,
  parseSoundSettings,
  type SoundSettingName,
  type SoundSettings,
} from '../../audio/settings';

/**
 * Joins the generic per-child store (data) to the sound rules (audio). The functions take the store's `read` and `write`
 * as arguments, so they run without a screen and are tested without one (requirement R8: ready for A3 while the Sound
 * screen is hidden).
 */
export type ReadChildSettings = (childId: string) => Promise<{ key: string; value: string }[]>;
export type WriteChildSetting = (childId: string, key: string, value: string) => Promise<void>;

/**
 * One child's sound settings. A child with no stored rows gets the defaults. If the read FAILS the defaults are used
 * (automatic narration stays off: the safe side) and `ok` is false so the failure can be logged for developers.
 */
export async function loadSoundSettings(
  read: ReadChildSettings,
  childId: string | null,
): Promise<{ settings: SoundSettings; ok: boolean }> {
  if (!childId) return { settings: { ...DEFAULT_SOUND_SETTINGS }, ok: true };
  try {
    return { settings: parseSoundSettings(await read(childId)), ok: true };
  } catch {
    return { settings: { ...DEFAULT_SOUND_SETTINGS }, ok: false };
  }
}

/** Saves one switch for one child. Throws if it could not be saved, so the caller can put the switch back. */
export async function saveSoundSetting(
  write: WriteChildSetting,
  childId: string,
  name: SoundSettingName,
  value: boolean,
): Promise<void> {
  await write(childId, SOUND_SETTING_KEYS[name], encodeSetting(value));
}
