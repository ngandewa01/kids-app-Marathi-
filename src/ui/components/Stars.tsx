import { StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../../i18n';
import { colors } from '../theme';

const TOTAL = 3;

/**
 * Three stars: gold with a dark outline up to the earned number, outline only for the rest, so they can be
 * seen on the cream screen and an empty star is clearly empty. Drawn with plain text glyphs, never an emoji.
 * The stars are graphics of a fixed size: they do not grow with the phone's text-size setting.
 */
export function Stars({ count, size = 18 }: { count: number; size?: number }) {
  const { t } = useStrings();
  const glyph = [styles.star, { fontSize: size, lineHeight: size * 1.3, width: size * 1.2 }];
  return (
    <View style={styles.row} accessible accessibilityLabel={t('a11y.stars', { count })}>
      {Array.from({ length: TOTAL }, (_, index) => (
        <View key={index} style={{ width: size * 1.2, height: size * 1.3 }}>
          {index < count ? (
            <Text allowFontScaling={false} style={[glyph, styles.layer, { color: colors.star }]}>
              ★
            </Text>
          ) : null}
          <Text allowFontScaling={false} style={[glyph, styles.layer, { color: colors.starOutline }]}>
            ☆
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
  star: { textAlign: 'center' },
  layer: { position: 'absolute', left: 0, top: 0 },
});
