import { Pressable, StyleSheet, View } from 'react-native';
import type { LearningItem } from '../../content/curriculumSchema';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { ItemVisual } from '../../ui/components/ItemVisual';
import { AppText } from '../../ui/typography/AppText';
import { colors, radius, space } from '../../ui/theme';

type Props = {
  items: readonly LearningItem[];
  tapped: readonly string[];
  onTap: (itemId: string) => void;
  canContinue: boolean;
  onNext: () => void;
  disabled?: boolean;
};

/** Step 4: the child touches each item to look at it again. Done when every one has been touched. */
export function ExploreStep({ items, tapped, onTap, canContinue, onNext, disabled }: Props) {
  const { t } = useStrings();
  return (
    <View style={styles.box}>
      <AppText variant="heading" color={colors.muted} style={styles.centered}>
        {t('lessons.exploreHint')}
      </AppText>
      <View style={styles.grid}>
        {items.map((item, index) => {
          const seen = tapped.includes(item.id);
          return (
            <Pressable
              key={item.id}
              testID={`explore-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={
                item.visual.kind === 'symbol' ? item.visual.text : t('lessons.option', { n: index + 1 })
              }
              accessibilityState={{ selected: seen }}
              onPress={() => onTap(item.id)}
              style={[styles.cell, seen && styles.seen]}
            >
              <ItemVisual visual={item.visual} size={96} />
              <AppText bold style={styles.centered}>
                {seen ? item.name : ' '}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <Button label={t('lessons.next')} onPress={onNext} disabled={!canContinue || disabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg },
  centered: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'center' },
  cell: {
    alignItems: 'center',
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.card,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  seen: { borderColor: colors.accent },
});
