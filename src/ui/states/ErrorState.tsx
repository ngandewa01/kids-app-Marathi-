import { StyleSheet, View } from 'react-native';
import { useStrings } from '../../i18n';
import { AppText } from '../typography/AppText';
import { Button } from '../components/Button';
import { colors, space } from '../theme';

type Props = { title?: string; message?: string; actionLabel?: string; onAction?: () => void };

/** Shown when something failed. Defaults to a calm, child-friendly message and a retry button. */
export function ErrorState({ title, message, actionLabel, onAction }: Props) {
  const { t } = useStrings();
  return (
    <View style={styles.box} accessibilityRole="alert">
      <AppText variant="heading" bold style={styles.centered}>
        {title ?? t('states.errorTitle')}
      </AppText>
      <AppText color={colors.muted} style={styles.centered}>
        {message ?? t('states.errorMessage')}
      </AppText>
      {onAction ? <Button label={actionLabel ?? t('common.retry')} onPress={onAction} /> : null}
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
