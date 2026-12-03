import { luminance } from '../../src/ui/components/ItemVisual';
import { colors, touch } from '../../src/ui/theme';

/** WCAG contrast ratio between two #RRGGBB colours. */
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** A colour with some opacity laid over another (as a faint border is drawn over the screen). */
const over = (top: [number, number, number], alpha: number, bottom: string) =>
  '#' +
  top
    .map((c, i) => Math.round(c * alpha + parseInt(bottom.slice(1 + i * 2, 3 + i * 2), 16) * (1 - alpha)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');

const SYMBOL_TILE = '#FFE0B2'; // ItemVisual's tile
const INK: [number, number, number] = [62, 39, 35];

describe('contrast of the colours the lesson screens use', () => {
  // text 4.5:1; large or bold-and-large text, and graphics, 3:1 (WCAG 2.1 AA)
  it.each([
    ['text on the screen', colors.ink, colors.background, 4.5],
    ['secondary text on the screen', colors.muted, colors.background, 4.5],
    ['secondary text on a white card', colors.muted, colors.surface, 4.5],
    ['the "correct" message on the screen', colors.success, colors.background, 4.5],
    ['text on a quiet button', colors.ink, colors.surface, 4.5],
    ['the big letter on its tile (large text)', colors.brandDark, SYMBOL_TILE, 3],
  ])('%s is readable', (_name, foreground, background, needed) => {
    expect(ratio(foreground, background)).toBeGreaterThanOrEqual(needed);
  });

  it('gives a white or pale colour swatch an outline that can be seen on the screen', () => {
    const outline = over(INK, 0.6, colors.background);
    expect(ratio(outline, '#FFFFFF')).toBeGreaterThanOrEqual(3);
    expect(ratio(outline, colors.background)).toBeGreaterThanOrEqual(3);
  });

  /**
   * KNOWN SHORTFALLS in the placeholder palette. Fixing them changes how the app looks, so they are
   * recorded for the visual-design milestone (M5), not changed in C4. If a colour changes, this test
   * says so: re-measure and update or remove the entry.
   */
  it.each([
    ['white label on a primary (orange) button', colors.onBrand, colors.brand, 2.74, 3],
    ['white label on a secondary (teal) button', colors.onBrand, colors.accent, 3.0, 3],
    ['gold stars on the screen (graphic)', colors.star, colors.background, 1.69, 3],
    ['the "seen" outline on an explored item (graphic)', colors.accent, colors.background, 2.82, 3],
  ])('known shortfall: %s', (_name, foreground, background, measured, needed) => {
    const actual = ratio(foreground, background);
    expect(actual).toBeCloseTo(measured, 1);
    expect(actual).toBeLessThan(needed);
  });
});

describe('touch targets', () => {
  it('are at least 48 dp, and larger for children', () => {
    expect(touch.minTarget).toBeGreaterThanOrEqual(48);
  });
});
