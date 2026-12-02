import { StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../../i18n';

const TOTAL = 3;

/** Three stars, filled up to the earned number. */
export function Stars({ count, size = 18 }: { count: number; size?: number }) {
  const { t } = useStrings();
  return (
    <View style={styles.row} accessible accessibilityLabel={t('a11y.stars', { count })}>
      {Array.from({ length: TOTAL }, (_, index) => (
        <Text key={index} style={[styles.star, { fontSize: size, opacity: index < count ? 1 : 0.25 }]}>
          ⭐
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
  star: { textAlign: 'center' },
});
