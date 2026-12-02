import { act, renderHook } from '@testing-library/react-native';
import { findPack } from '../../src/content/packs';
import { PACK_STRINGS, useLanguage, useStrings } from '../../src/i18n';
import { enIN } from '../../src/i18n/packs/en-IN';
import { mrIN } from '../../src/i18n/packs/mr-IN';
import { translate, type StringKey } from '../../src/i18n/translate';

/** All dotted keys of a strings object, such as "common.back". */
function keysOf(node: unknown, prefix = ''): string[] {
  if (typeof node === 'string') return [prefix];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    keysOf(value, prefix ? `${prefix}.${key}` : key),
  );
}

beforeEach(() => {
  useLanguage.setState({ language: 'mr-IN' });
});

describe('language packs', () => {
  test('every language has exactly the same keys as the Marathi base', () => {
    expect(keysOf(enIN).sort()).toEqual(keysOf(mrIN).sort());
  });

  test('no text is empty', () => {
    for (const strings of Object.values(PACK_STRINGS)) {
      for (const key of keysOf(strings)) {
        const text = translate(strings, mrIN, key as StringKey);
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).not.toBe(key);
      }
    }
  });

  test('every registered language has interface text', () => {
    for (const tag of Object.keys(PACK_STRINGS)) expect(findPack(tag)).toBeDefined();
  });
});

describe('translate', () => {
  test('fills in placeholders', () => {
    expect(translate(enIN, mrIN, 'language.current', { name: 'English' })).toBe('Current language: English');
  });

  test('leaves an unknown placeholder visible rather than dropping it', () => {
    expect(translate(enIN, mrIN, 'language.current', { other: 'x' })).toBe('Current language: {name}');
  });

  test('falls back to the base language when the active language lacks a key', () => {
    const missing = { ...enIN, common: { ...enIN.common, back: undefined as unknown as string } };
    expect(translate(missing, mrIN, 'common.back')).toBe(mrIN.common.back);
  });

  test('returns the key itself when no language has it', () => {
    expect(translate(enIN, mrIN, 'no.such.key' as StringKey)).toBe('no.such.key');
  });
});

describe('active language', () => {
  test('starts in Marathi', async () => {
    const { result } = await renderHook(() => useStrings());
    expect(result.current.language).toBe('mr-IN');
    expect(result.current.t('common.back')).toBe(mrIN.common.back);
  });

  test('switching language changes the text', async () => {
    const { result } = await renderHook(() => useStrings());
    await act(async () => result.current.setLanguage('en-IN'));
    expect(result.current.language).toBe('en-IN');
    expect(result.current.t('common.back')).toBe('Back');
  });

  test('an unknown language tag is ignored', async () => {
    const { result } = await renderHook(() => useStrings());
    await act(async () => result.current.setLanguage('xx-XX'));
    expect(result.current.language).toBe('mr-IN');
  });
});
