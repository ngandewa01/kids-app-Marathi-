import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import type { Visual } from '../../content/curriculumSchema';
import { artworkFor } from '../artwork';
import { AppText } from '../typography/AppText';
import { colors, radius } from '../theme';

type Props = {
  visual: Visual;
  size?: number;
  /**
   * Artwork to draw for an `illustration` visual, overriding the registry (tests and previews).
   * Normally omitted: the approved artwork is found in the registry (`src/ui/artwork`) by asset id.
   * Until the asset is approved and registered a designed placeholder tile is drawn.
   */
  illustration?: ImageSourcePropType;
  testID?: string;
};

/** Marks that join the letter before them (vowel signs, anusvara, visarga, virama, nukta). They add no width of their own. */
const isCombining = (c: number) =>
  (c >= 0x0900 && c <= 0x0903) ||
  c === 0x093c ||
  (c >= 0x093e && c <= 0x094f) ||
  (c >= 0x0951 && c <= 0x0957) ||
  c === 0x0962 ||
  c === 0x0963;
const VIRAMA = 0x094d;

/**
 * How many letters a symbol shows, as a reader sees them: क्ष (three code points) and अं are ONE letter,
 * १० is two. Used to size the text so every letter looks the same size on its tile.
 */
export function letterCount(text: string): number {
  let count = 0;
  let afterVirama = false;
  for (const ch of text) {
    const c = ch.codePointAt(0) as number;
    if (isCombining(c)) {
      afterVirama = c === VIRAMA;
      continue;
    }
    if (!afterVirama) count += 1; // a letter right after a virama joins the one before it (a conjunct)
    afterVirama = false;
  }
  return Math.max(count, 1);
}

/** Relative luminance (0 black to 1 white) of a #RRGGBB colour, as WCAG defines it. */
export function luminance(hex: string): number {
  const channel = (start: number) => {
    const v = parseInt(hex.slice(start, start + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** A light swatch (white, pale yellow) nearly disappears on the cream screen, so it gets a firm outline. */
export const isLightSwatch = (hex: string) => luminance(hex) >= 0.5;

/** Tile colours: a placeholder palette, like the rest of the design values. */
const tile = { symbolBackground: '#FFE0B2', placeholderBackground: '#E0F2F1', placeholderLine: '#80CBC4' };

/**
 * What a child looks at for an item, drawn on a consistent rounded tile:
 *  - a symbol (letter or numeral) in large type,
 *  - a swatch (a solid colour),
 *  - an illustration, or the designed placeholder tile while the artwork is not approved.
 * No emoji. The tile is not announced by screen readers: whoever shows it labels it, because the
 * right label depends on whether the tile is a question or an answer.
 */
export function ItemVisual({ visual, size = 120, illustration: override, testID }: Props) {
  const box = { width: size, height: size, borderRadius: Math.min(radius.card, size / 4) };

  if (visual.kind === 'symbol') {
    const letters = letterCount(visual.text);
    // The tile is a fixed size, so its letter must not grow with the phone's text-size setting.
    const fontSize = size * (letters <= 1 ? 0.55 : letters === 2 ? 0.42 : 0.32);
    return (
      <View
        testID={testID}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.tile, box, { backgroundColor: tile.symbolBackground }]}
      >
        <AppText
          bold
          allowFontScaling={false}
          color={colors.brandDark}
          style={{ fontSize, lineHeight: fontSize * 1.4 }}
        >
          {visual.text}
        </AppText>
      </View>
    );
  }

  if (visual.kind === 'swatch') {
    return (
      <View
        testID={testID}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.tile,
          styles.swatchBorder,
          isLightSwatch(visual.hex) && styles.lightSwatchBorder,
          box,
          { backgroundColor: visual.hex },
        ]}
      />
    );
  }

  const illustration = override ?? artworkFor(visual.assetId);
  if (illustration) {
    return (
      <View
        testID={testID}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.tile, box, { backgroundColor: colors.surface, overflow: 'hidden' }]}
      >
        <Image
          testID="item-visual-image"
          source={illustration}
          resizeMode="contain"
          style={{ width: size * 0.9, height: size * 0.9 }}
        />
      </View>
    );
  }

  // The designed placeholder: a soft tile with a plain "picture" motif and no text, so it never
  // gives an answer away and never looks like a mistake.
  return (
    <View
      testID={testID ?? 'item-visual-placeholder'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, styles.placeholder, box, { backgroundColor: tile.placeholderBackground }]}
    >
      <View style={[styles.sun, { width: size * 0.2, height: size * 0.2, borderRadius: size * 0.1 }]} />
      <View style={[styles.hill, { width: size * 0.5, height: size * 0.16, borderRadius: size * 0.08 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  swatchBorder: { borderWidth: 3, borderColor: 'rgba(62, 39, 35, 0.2)' },
  lightSwatchBorder: { borderColor: 'rgba(62, 39, 35, 0.6)' },
  placeholder: { borderWidth: 3, borderStyle: 'dashed', borderColor: tile.placeholderLine, gap: 6 },
  sun: { backgroundColor: tile.placeholderLine },
  hill: { backgroundColor: tile.placeholderLine },
});
