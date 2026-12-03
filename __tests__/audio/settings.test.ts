import { createCatalogue } from '../../src/audio/catalogue';
import { hasApprovedClips, loadProductionCatalogue } from '../../src/audio/productionCatalogue';
import {
  DEFAULT_SOUND_SETTINGS,
  SOUND_SETTING_KEYS,
  encodeSetting,
  mayPlay,
  parseSoundSettings,
} from '../../src/audio/settings';

describe('defaults and parsing', () => {
  it('automatic narration is off by default and everything else is on', () => {
    expect(DEFAULT_SOUND_SETTINGS).toEqual({
      enabled: true,
      narration: true,
      characters: true,
      effects: true,
      autoNarrate: false,
    });
    expect(parseSoundSettings([])).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('keys are the documented audio.* names', () => {
    expect(Object.values(SOUND_SETTING_KEYS)).toEqual([
      'audio.enabled',
      'audio.narration',
      'audio.characters',
      'audio.effects',
      'audio.autoNarrate',
    ]);
  });

  it('round trips every combination of values', () => {
    for (let mask = 0; mask < 32; mask++) {
      const settings = {
        enabled: !!(mask & 1),
        narration: !!(mask & 2),
        characters: !!(mask & 4),
        effects: !!(mask & 8),
        autoNarrate: !!(mask & 16),
      };
      const rows = (Object.keys(SOUND_SETTING_KEYS) as (keyof typeof SOUND_SETTING_KEYS)[]).map((n) => ({
        key: SOUND_SETTING_KEYS[n],
        value: encodeSetting(settings[n]),
      }));
      expect(parseSoundSettings(rows)).toEqual(settings);
    }
  });

  it('a corrupt or unknown value means the default, so damage cannot switch anything on', () => {
    const rows = [
      { key: 'audio.autoNarrate', value: 'true' },
      { key: 'audio.enabled', value: '' },
      { key: 'audio.narration', value: '2' },
      { key: 'audio.characters', value: '0' },
      { key: 'audio.unknown', value: '1' },
    ];
    expect(parseSoundSettings(rows)).toEqual({ ...DEFAULT_SOUND_SETTINGS, characters: false });
  });
});

describe('what the settings allow', () => {
  const ctx = { screenReader: false };
  it('master overrides everything; kinds are independent; auto is narration-only, opt-in and silent with a screen reader', () => {
    const on = { ...DEFAULT_SOUND_SETTINGS };
    expect(mayPlay(on, 'narration', 'tap', ctx)).toBe(true);
    expect(mayPlay({ ...on, enabled: false }, 'character', 'tap', ctx)).toBe(false);
    expect(mayPlay({ ...on, characters: false }, 'character', 'tap', ctx)).toBe(false);
    expect(mayPlay({ ...on, characters: false }, 'narration', 'tap', ctx)).toBe(true);
    expect(mayPlay(on, 'narration', 'auto', ctx)).toBe(false);
    expect(mayPlay({ ...on, autoNarrate: true }, 'narration', 'auto', ctx)).toBe(true);
    expect(mayPlay({ ...on, autoNarrate: true }, 'narration', 'auto', { screenReader: true })).toBe(false);
    expect(mayPlay({ ...on, autoNarrate: true }, 'effect', 'auto', ctx)).toBe(false);
  });
});

describe('the catalogue', () => {
  it('knows only usable sources', () => {
    const c = createCatalogue({
      a: { source: 5 },
      b: { source: { uri: 'file:///x.m4a' } },
      c: { source: 'nope' },
      d: { source: Number.NaN },
      e: { source: { uri: '' } },
      f: null as never,
    });
    expect([c.has('a'), c.has('b'), c.has('c'), c.has('d'), c.has('e'), c.has('f')]).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(c.get('a')).toBe(5);
    expect(c.get('zzz')).toBeNull();
    expect(c.size()).toBe(2);
  });

  it('copes with a missing registry', () => {
    expect(createCatalogue(null).size()).toBe(0);
    expect(createCatalogue(undefined).size()).toBe(0);
  });

  it('the production registry is empty today, so no approved clip exists and the Sound entry stays hidden (Q2)', () => {
    expect(loadProductionCatalogue('mr-IN').size()).toBe(0);
    expect(loadProductionCatalogue('en-IN').size()).toBe(0);
    expect(hasApprovedClips()).toBe(false);
  });
});
