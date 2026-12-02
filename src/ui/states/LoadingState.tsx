import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from '../typography/AppText';
import { colors, space } from '../theme';

/** Shown while something loads. The label is optional: before fonts load, show no text at all. */
export function LoadingState({ label }: { label?: string }) {
  return (
    <View style={styles.box} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator size="large" color={colors.brand} />
      {label ? <AppText color={colors.muted}>{label}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    backgroundColor: colors.background,
  },
});
