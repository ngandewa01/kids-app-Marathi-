/**
 * Design values shared by every screen. The colours are working placeholders: the final palette
 * has not been approved. Sizes follow the needs of young children: large text, large touch
 * targets, generous spacing.
 */

export const colors = {
  // Buttons carry white text, so brand and accent are dark enough for 4.5:1 (checked in __tests__/ui/contrast.test.ts).
  brand: '#D23F10',
  // Historic name: used for large display letters, where 3:1 is enough. No longer darker than `brand`.
  brandDark: '#E64A19',
  accent: '#007F72',
  background: '#FFF8E1',
  surface: '#FFFFFF',
  ink: '#3E2723',
  muted: '#6D4C41',
  success: '#2E7D32',
  danger: '#C62828',
  star: '#FFB300',
  /** The outline drawn around a star, so it can be seen on the cream screen (3:1 against it and against the gold). */
  starOutline: '#8A5A00',
  onBrand: '#FFFFFF',
} as const;

export const space = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 } as const;

export const radius = { card: 24, button: 22, pill: 999 } as const;

/** Sizes in density-independent pixels. Line heights leave room for Devanagari marks above and below. */
export const typography = {
  display: { fontSize: 32, lineHeight: 44 },
  title: { fontSize: 26, lineHeight: 36 },
  heading: { fontSize: 22, lineHeight: 32 },
  body: { fontSize: 18, lineHeight: 28 },
  caption: { fontSize: 14, lineHeight: 22 },
} as const;

/**
 * The largest the phone's text-size setting may make our text (200% is the largest Android allows).
 * Containers must be able to grow with it; only fixed-size graphics (letter tiles, stars, avatars)
 * opt out with allowFontScaling={false}.
 */
export const MAX_FONT_SCALE = 2;

export const motion = { fast: 150, normal: 300, slow: 500 } as const;

/** Smallest comfortable tap area for a child: larger than the 48 dp adults need. */
export const touch = { minTarget: 56 } as const;

export const tokens = { colors, space, radius, typography, motion, touch, MAX_FONT_SCALE } as const;
export type TypographyVariant = keyof typeof typography;
