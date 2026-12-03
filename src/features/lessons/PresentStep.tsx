import { Pressable, StyleSheet, View } from 'react-native';
import type { LearningItem } from '../../content/curriculumSchema';
import { ItemVisual } from '../../ui/components/ItemVisual';
import { AppText } from '../../ui/typography/AppText';
import { colors, space } from '../../ui/theme';
import { StepSpeaker } from './StepSpeaker';
import type { SpeakerProps } from './useLessonAudio';

type Props = {
  item: LearningItem;
  /** What the card shows: just the visual, or the visual with its name. */
  show: 'visual' | 'visual_name';
  position: number;
  total: number;
  speaker?: SpeakerProps;
  /** A tap on the card says its word. Absent when nothing can be said. */
  onTapCard?: () => void;
};

/** Steps 2 and 3: one flashcard at a time. Silent: the child looks, then moves on. */
export function PresentStep({ item, show, position, total, speaker, onTapCard }: Props) {
  // One spoken description for the whole card: the picture on its own says nothing to a screen reader.
  const symbol = item.visual.kind === 'symbol' ? item.visual.text : null;
  const what = show === 'visual_name' && symbol ? `${symbol}, ${item.name}` : (symbol ?? item.name);
  const card = (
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
  return (
    <View style={styles.outer}>
      {onTapCard ? (
        // Not a separate accessible element: a screen reader still meets the card exactly as before, and the speaker button is its route.
        <Pressable accessible={false} onPress={onTapCard}>
          {card}
        </Pressable>
      ) : (
        card
      )}
      <StepSpeaker speaker={speaker} />
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { gap: space.md, alignItems: 'center' },
  box: { gap: space.lg, alignItems: 'center' },
  centered: { textAlign: 'center' },
});
