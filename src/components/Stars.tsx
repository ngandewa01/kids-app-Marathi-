import { StyleSheet, Text, View } from 'react-native';

/** Three stars, filled up to the earned number. */
export function Stars({ count, size = 18 }: { count: number; size?: number }) {
  return (
    <View style={styles.row} accessibilityLabel={`${count} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Text key={i} style={[styles.star, { fontSize: size, opacity: i < count ? 1 : 0.25 }]}>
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
