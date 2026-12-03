import { StyleSheet, View } from 'react-native';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Stars } from '../../ui/components/Stars';
import { AppText } from '../../ui/typography/AppText';
import { space } from '../../ui/theme';

type Props = {
  stars: number;
  /** True when this shows the result of an earlier completion (the child opened a finished lesson). */
  best?: boolean;
  onPlayAgain: () => void;
  onBack: () => void;
  disabled?: boolean;
};

/** The end of a lesson: stars and an encouraging message, nothing else. No scores, no pressure. */
export function CompletionStep({ stars, best = false, onPlayAgain, onBack, disabled }: Props) {
  const { t } = useStrings();
  return (
    <View style={styles.box}>
      <AppText variant="display" bold style={styles.centered}>
        {t('lessons.completeTitle')}
      </AppText>
      <AppText variant="heading" style={styles.centered}>
        {t('lessons.completeMessage')}
      </AppText>
      <AppText style={styles.centered}>{best ? t('lessons.yourBest') : t('lessons.earned')}</AppText>
      <Stars count={stars} size={56} />
      <Button label={t('lessons.playAgain')} onPress={onPlayAgain} disabled={disabled} />
      <Button label={t('lessons.backToLessons')} variant="quiet" onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg, alignItems: 'stretch' },
  centered: { textAlign: 'center' },
});
