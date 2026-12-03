import { StyleSheet, View } from 'react-native';
import type { LearningItem } from '../../content/curriculumSchema';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { ItemVisual } from '../../ui/components/ItemVisual';
import { AppText } from '../../ui/typography/AppText';
import { colors, space } from '../../ui/theme';

type Props = {
  title: string;
  goalText?: string;
  items: readonly LearningItem[];
  onStart: () => void;
  disabled?: boolean;
};

/** Step 1: what this lesson is about, with a first look at what will be learned. */
export function WelcomeStep({ title, goalText, items, onStart, disabled }: Props) {
  const { t } = useStrings();
  return (
    <View style={styles.box}>
      <AppText variant="display" bold style={styles.centered}>
        {title}
      </AppText>
      <AppText variant="heading" color={colors.muted} style={styles.centered}>
        {goalText ?? t('lessons.welcomeLine')}
      </AppText>
      <View style={styles.row}>
        {items.map((item) => (
          <ItemVisual key={item.id} visual={item.visual} size={64} />
        ))}
      </View>
      <Button label={t('lessons.start')} onPress={onStart} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg, alignItems: 'stretch' },
  centered: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
});
