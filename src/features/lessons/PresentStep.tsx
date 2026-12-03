import { StyleSheet, View } from 'react-native';
import type { LearningItem } from '../../content/curriculumSchema';
import { ItemVisual } from '../../ui/components/ItemVisual';
import { AppText } from '../../ui/typography/AppText';
import { colors, space } from '../../ui/theme';

type Props = {
  item: LearningItem;
  /** What the card shows: just the visual, or the visual with its name. */
  show: 'visual' | 'visual_name';
  position: number;
  total: number;
};

/** Steps 2 and 3: one flashcard at a time. Silent: the child looks, then moves on. */
export function PresentStep({ item, show, position, total }: Props) {
  // One spoken description for the whole card: the picture on its own says nothing to a screen reader.
  const symbol = item.visual.kind === 'symbol' ? item.visual.text : null;
  const what = show === 'visual_name' && symbol ? `${symbol}, ${item.name}` : (symbol ?? item.name);
  return (
    <View
      style={styles.box}
      testID={`card-${item.id}`}
      accessible
      accessibilityLabel={`${what}, ${position} / ${total}`}
    >
      <ItemVisual visual={item.visual} size={220} />
      {show === 'visual_name' ? (
        <AppText variant="display" bold style={styles.centered}>
          {item.name}
        </AppText>
      ) : null}
      <AppText color={colors.muted}>{`${position} / ${total}`}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg, alignItems: 'center' },
  centered: { textAlign: 'center' },
});
