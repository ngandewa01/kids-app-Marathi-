import { findInvalidDevanagari } from '../../src/content/devanagari';
import marathi from '../../src/content/marathi.json';
import { findCategory, loadContent } from '../../src/content/load';

/** Collects every string in a JSON value, so all content is checked, not only chosen fields. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

describe('Devanagari sequence check', () => {
  test.each([
    'अ',
    'ॲ',
    'ऑ',
    'क्ष',
    'ज्ञ',
    'श्र',
    'त्र',
    'ऱ्ह',
    'का',
    'कि',
    'कौ',
    'कं',
    'कः',
    'अं',
    'अः',
    'ब्रह्मा',
    'ज्ञानेश्वर',
  ])('%s is valid', (text) => {
    expect(findInvalidDevanagari(text)).toEqual([]);
  });

  test('a vowel sign after a full vowel letter is invalid', () => {
    expect(findInvalidDevanagari('अॅ')).toHaveLength(1);
  });

  test('a vowel sign at the start of text is invalid', () => {
    expect(findInvalidDevanagari('ा')).toHaveLength(1);
  });

  test('a virama after a vowel letter is invalid', () => {
    expect(findInvalidDevanagari('अ्')).toHaveLength(1);
  });
});

describe('Marathi content', () => {
  test('every string in the content file is written with valid sequences', () => {
    const problems = strings(marathi).flatMap(findInvalidDevanagari);
    expect(problems).toEqual([]);
  });

  test('the candra-A letter is the single character ॲ', () => {
    const swar = findCategory(loadContent('mr-IN'), 'swar');
    expect(swar?.items.find((item) => item.id === 'swar-14')?.symbol).toBe('\u0972');
  });
});
