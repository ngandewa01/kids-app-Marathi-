import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Every piece of text must honour the 200% text-size cap, so it is drawn with AppText (which sets it).
 * The two exceptions are fixed-size graphics that opt out of scaling on purpose.
 */
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (path.startsWith(join('src', 'dev'))) return []; // developer tools are not for children
    return statSync(path).isDirectory() ? files(path) : [path];
  });

describe('text in the app', () => {
  it('is drawn with AppText, except for the stars and AppText itself', () => {
    const offenders = files('src')
      .filter((f) => f.endsWith('.tsx'))
      .filter((f) => !f.endsWith('AppText.tsx') && !f.endsWith('Stars.tsx'))
      .filter((f) => /<Text[\s>]/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('gives every text input the same cap', () => {
    const inputs = files('src')
      .filter((f) => f.endsWith('.tsx'))
      .filter((f) => /<TextInput[\s>]/.test(readFileSync(f, 'utf8')));
    expect(inputs.length).toBeGreaterThan(0);
    for (const f of inputs)
      expect(readFileSync(f, 'utf8')).toMatch(/maxFontSizeMultiplier=\{MAX_FONT_SCALE\}/);
  });
});
