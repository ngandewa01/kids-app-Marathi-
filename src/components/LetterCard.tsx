import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import type { Item } from '../content/schema';
import { colors, radius, space } from '../theme';

/**
 * One card for a letter or word: the letter (if any), its picture, the name, and a listen hint.
 * A picture that is not yet drawn shows the letter itself, so no card is ever empty.
 */
export function LetterCard({ item, listenLabel, onPress }: { item: Item; listenLabel: string; onPress: () => void }) {
  const hasPicture = Boolean(item.emoji);
  return (
    <Animated.View entering={ZoomIn.duration(380)} style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.symbol ? `${item.symbol} ${item.name}` : item.name}
        onPress={onPress}
        style={styles.card}
      >
        {item.symbol && hasPicture ? <Text style={styles.symbol}>{item.symbol}</Text> : null}
        {hasPicture ? <Text style={styles.picture}>{item.emoji}</Text> : <Text style={styles.bigSymbol}>{item.symbol ?? '🖼️'}</Text>}
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.listen}>🔊 {listenLabel}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: space.xs },
  card: {
    minHeight: 190,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.md,
    gap: space.xs,
  },
  symbol: { fontSize: 46, fontWeight: '900', color: colors.brand },
  picture: { fontSize: 58 },
  bigSymbol: { fontSize: 96, fontWeight: '900', color: colors.brand },
  name: { fontSize: 20, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  listen: { fontSize: 14, color: colors.muted },
});
