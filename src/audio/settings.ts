/**
 * The sound settings of one child: their keys, defaults and what they allow. Pure code: no storage, no React and no
 * audio library, so the rules can be tested alone and the repository that saves them needs to know nothing about audio.
 * Stored per child in `child_settings` as the text "1" or "0" (decision D4; no migration).
 */

/** Which channel a clip belongs to. Narration is the narrator; character voices are Gajju and later characters. */
export type SoundKind = 'narration' | 'character' | 'effect';

/** What caused a request: the child's own tap, or automatic narration when a step opens (a parent must turn it on). */
export type SoundOrigin = 'tap' | 'auto';

export const SOUND_SETTING_KEYS = {
  enabled: 'audio.enabled',
  narration: 'audio.narration',
  characters: 'audio.characters',
  effects: 'audio.effects',
  autoNarrate: 'audio.autoNarrate',
} as const;

export type SoundSettingName = keyof typeof SOUND_SETTING_KEYS;
export type SoundSettings = Record<SoundSettingName, boolean>;

/** Automatic narration is OFF by default (D3). Everything else is on. */
export const DEFAULT_SOUND_SETTINGS: Readonly<SoundSettings> = {
  enabled: true,
  narration: true,
  characters: true,
  effects: true,
  autoNarrate: false,
};

export const SOUND_SETTING_NAMES = Object.keys(SOUND_SETTING_KEYS) as SoundSettingName[];

export const encodeSetting = (value: boolean): '1' | '0' => (value ? '1' : '0');

/**
 * Reads a child's stored rows. A missing row, an unknown key or a value that is not exactly "1" or "0" means the
 * default, so a damaged row can never switch something on that the parent did not choose.
 */
export function parseSoundSettings(rows: readonly { key: string; value: string }[]): SoundSettings {
  const settings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };
  for (const name of SOUND_SETTING_NAMES) {
    const row = rows.find((r) => r.key === SOUND_SETTING_KEYS[name]);
    if (row?.value === '1') settings[name] = true;
    else if (row?.value === '0') settings[name] = false;
  }
  return settings;
}

export type SoundContext = {
  /** True while TalkBack or VoiceOver is on: automatic reading is suppressed (two voices help no one). */
  screenReader: boolean;
};

/** May a clip of this kind and origin play now? The master switch overrides everything. */
export function mayPlay(
  settings: SoundSettings,
  kind: SoundKind,
  origin: SoundOrigin,
  context: SoundContext,
): boolean {
  if (!settings.enabled) return false;
  const kindOn =
    kind === 'narration' ? settings.narration : kind === 'character' ? settings.characters : settings.effects;
  if (!kindOn) return false;
  if (origin === 'auto') {
    // Automatic narration: narrator only, a parent must have turned it on, and never with a screen reader.
    return kind === 'narration' && settings.autoNarrate && !context.screenReader;
  }
  return true;
}
