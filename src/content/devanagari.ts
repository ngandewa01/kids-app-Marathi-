/**
 * Checks Devanagari text for letter sequences that cannot be written, such as a vowel sign placed
 * after a full vowel letter. Phones show these as a dotted circle, so they are caught in tests.
 */

const isConsonant = (c: number) =>
  (c >= 0x0915 && c <= 0x0939) || (c >= 0x0958 && c <= 0x095f) || (c >= 0x0978 && c <= 0x097f);
const isVowelSign = (c: number) =>
  (c >= 0x093e && c <= 0x094c) ||
  c === 0x094e ||
  c === 0x094f ||
  (c >= 0x0955 && c <= 0x0957) ||
  c === 0x0962 ||
  c === 0x0963 ||
  c === 0x093a ||
  c === 0x093b;
const NUKTA = 0x093c;
const VIRAMA = 0x094d;
const ZERO_WIDTH = (c: number) => c === 0x200c || c === 0x200d;

const hex = (c: number) => `U+${c.toString(16).toUpperCase().padStart(4, '0')}`;

/** Returns a description of each invalid sequence found. An empty list means the text is fine. */
export function findInvalidDevanagari(text: string): string[] {
  const problems: string[] = [];
  const chars = Array.from(text).map((ch) => ch.codePointAt(0) as number);
  chars.forEach((current, index) => {
    const previous = index > 0 ? chars[index - 1] : undefined;
    const afterConsonant = previous !== undefined && (isConsonant(previous) || previous === NUKTA);
    if (isVowelSign(current) && !afterConsonant) {
      problems.push(
        `vowel sign ${hex(current)} at position ${index} does not follow a consonant in "${text}"`,
      );
    } else if (current === VIRAMA && !afterConsonant) {
      problems.push(`virama at position ${index} does not follow a consonant in "${text}"`);
    } else if (current === NUKTA && !(previous !== undefined && isConsonant(previous))) {
      problems.push(`nukta at position ${index} does not follow a consonant in "${text}"`);
    }
  });
  return problems.filter(() => !chars.every(ZERO_WIDTH));
}
