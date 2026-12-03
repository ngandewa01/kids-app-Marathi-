import { StyleSheet, View } from 'react-native';
import { useStrings } from '../../i18n';
import { Stars } from '../../ui/components/Stars';
import { AppText } from '../../ui/typography/AppText';
import { space } from '../../ui/theme';

type Props = {
  stars: number;
  /** True when this shows the result of an earlier completion (the child opened a finished lesson). */
  best?: boolean;
};

/** The end of a lesson: stars and an encouraging message, nothing else. No scores, no pressure. */
export function CompletionStep({ stars, best = false }: Props) {
  const { t } = useStrings();
  return (
    <View style={styles.box}>
      <AppText variant="display" bold accessibilityRole="header" style={styles.centered}>
        {t('lessons.completeTitle')}
      </AppText>
      <AppText variant="heading" style={styles.centered}>
        {t('lessons.completeMessage')}
      </AppText>
      <AppText style={styles.centered}>{best ? t('lessons.yourBest') : t('lessons.earned')}</AppText>
      <View style={styles.stars} testID="completion-stars">
        <Stars count={stars} size={56} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg, alignItems: 'stretch' },
  centered: { textAlign: 'center' },
  stars: { alignItems: 'center' },
});
