import { findInvalidDevanagari } from '../../src/content/devanagari';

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
