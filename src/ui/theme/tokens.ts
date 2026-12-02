/**
 * Design values shared by every screen. The colours are working placeholders: the final palette
 * has not been approved. Sizes follow the needs of young children: large text, large touch
 * targets, generous spacing.
 */

export const colors = {
  brand: '#FF7043',
  brandDark: '#E64A19',
  accent: '#26A69A',
  background: '#FFF8E1',
  surface: '#FFFFFF',
  ink: '#3E2723',
  muted: '#6D4C41',
  success: '#2E7D32',
  danger: '#C62828',
  star: '#FFB300',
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

export const motion = { fast: 150, normal: 300, slow: 500 } as const;

/** Smallest comfortable tap area for a child: larger than the 48 dp adults need. */
export const touch = { minTarget: 56 } as const;

export const tokens = { colors, space, radius, typography, motion, touch } as const;
export type TypographyVariant = keyof typeof typography;
