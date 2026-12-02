import { StyleSheet, View } from 'react-native';
import { AppText } from '../typography/AppText';
import { Button } from '../components/Button';
import { colors, space } from '../theme';

type Props = { title: string; message?: string; actionLabel?: string; onAction?: () => void };

/** Shown when there is nothing to display yet. */
export function EmptyState({ title, message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.box}>
      <AppText variant="heading" bold style={styles.centered}>
        {title}
      </AppText>
      {message ? (
        <AppText color={colors.muted} style={styles.centered}>
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: space.lg,
    backgroundColor: colors.background,
  },
  centered: { textAlign: 'center' },
});
