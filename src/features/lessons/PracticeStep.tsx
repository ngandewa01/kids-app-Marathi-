import { Pressable, StyleSheet, View } from 'react-native';
import type { LearningItem } from '../../content/curriculumSchema';
import type { Question } from '../../domain/activities/multipleChoice';
import { useStrings } from '../../i18n';
import { ItemVisual } from '../../ui/components/ItemVisual';
import { AppText } from '../../ui/typography/AppText';
import { colors, radius, space, touch } from '../../ui/theme';
import { StepSpeaker } from './StepSpeaker';
import type { SpeakerProps } from './useLessonAudio';

type Props = {
  question: Question;
  items: ReadonlyMap<string, LearningItem>;
  solved: boolean;
  eliminated: readonly string[];
  position: number;
  total: number;
  onAnswer: (optionId: string) => void;
  disabled?: boolean;
  /** Size of the question tile: smaller on a short screen so the answers fit. */
  promptSize?: number;
  speaker?: SpeakerProps;
};

/**
 * Steps 5 to 7: one question. Either a visual is shown and the child picks its name, or a name is
 * shown and the child picks its visual. A wrong tap only fades that answer; the child keeps trying.
 */
export function PracticeStep({
  question,
  items,
  solved,
  eliminated,
  position,
  total,
  onAnswer,
  disabled,
  promptSize = 190,
  speaker,
}: Props) {
  const { t } = useStrings();
  const target = items.get(question.targetId) as LearningItem;
  const askVisual = question.ask === 'visual';
  const promptLabel =
    target.visual.kind === 'symbol'
      ? target.visual.text
      : target.visual.kind === 'swatch'
        ? t('a11y.colour')
        : t('a11y.picture');

  return (
    <View style={styles.box} testID={`question-${question.targetId}`}>
      <AppText color={colors.muted} style={styles.centered}>
        {`${t('lessons.pickAnswer')} · ${position} / ${total}`}
      </AppText>
      <StepSpeaker speaker={speaker} />

      {askVisual ? (
        // What is asked about, without giving the answer away: a letter is read out, a colour or picture is only named as such.
        <View accessible accessibilityRole="image" accessibilityLabel={promptLabel}>
          <ItemVisual visual={target.visual} size={promptSize} testID="prompt-visual" />
        </View>
      ) : (
        <AppText variant="display" bold style={styles.centered}>
          {target.name}
        </AppText>
      )}

      <View style={askVisual ? styles.column : styles.row}>
        {question.optionIds.map((id, index) => {
          const option = items.get(id) as LearningItem;
          const gone = eliminated.includes(id);
          const right = solved && id === question.targetId;
          const label = askVisual
            ? option.name
            : option.visual.kind === 'symbol'
              ? option.visual.text
              : t('lessons.option', { n: index + 1 });
          return (
            <Pressable
              key={id}
              testID={`option-${id}`}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ disabled: gone || solved || disabled, selected: right }}
              disabled={gone || solved || disabled}
              onPress={() => onAnswer(id)}
              style={[styles.option, askVisual && styles.wide, gone && styles.gone, right && styles.right]}
            >
              {askVisual ? (
                <AppText variant="heading" bold style={styles.centered}>
                  {option.name}
                </AppText>
              ) : (
                <ItemVisual visual={option.visual} size={104} />
              )}
            </Pressable>
          );
        })}
      </View>

      {solved ? (
        <AppText
          variant="heading"
          bold
          color={colors.success}
          style={styles.centered}
          accessibilityLiveRegion="polite"
        >
          {t('lessons.correct')}
        </AppText>
      ) : eliminated.length > 0 ? (
        <AppText
          variant="heading"
          color={colors.muted}
          style={styles.centered}
          accessibilityLiveRegion="polite"
        >
          {t('lessons.tryAgain')}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md, alignItems: 'center' },
  centered: { textAlign: 'center' },
  column: { alignSelf: 'stretch', gap: space.md },
  row: { flexDirection: 'row', gap: space.md, justifyContent: 'center', flexWrap: 'wrap' },
  option: {
    minHeight: touch.minTarget,
    minWidth: touch.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.sm,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  wide: { alignSelf: 'stretch', paddingVertical: space.md },
  gone: { opacity: 0.2 },
  right: { borderColor: colors.success },
});
