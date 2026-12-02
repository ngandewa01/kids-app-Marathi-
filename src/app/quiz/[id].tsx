import { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KidButton } from '../../components/KidButton';
import { Stars } from '../../components/Stars';
import { findCategory, loadContent } from '../../content/load';
import type { Item } from '../../content/schema';
import { speechParts } from '../../engine/speech';
import { answer, currentQuestion, isFinished, nextQuestion, starsFor, startRound, type RoundState } from '../../engine/quiz';
import { speakParts } from '../../audio/speak';
import { useApp } from '../../state/store';
import { colors, radius, space } from '../../theme';

const NEXT_DELAY_MS = 1100;

/** A quiz on one topic: pick the right word for each picture. */
export default function Quiz() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const content = loadContent('mr-IN');
  const category = findCategory(content, id);
  const voiceOn = useApp((state) => state.voiceOn);
  const recordStars = useApp((state) => state.recordStars);

  const [round, setRound] = useState<RoundState | null>(() => (category ? startRound(category) : null));
  const [feedback, setFeedback] = useState<'none' | 'correct' | 'wrong'>('none');

  // After a right answer, show the celebration briefly, then move on by itself.
  useEffect(() => {
    if (feedback !== 'correct' || !round || !category) return;
    const timer = setTimeout(() => {
      const next = nextQuestion(round);
      setRound(next);
      setFeedback('none');
      if (isFinished(next)) {
        void recordStars(category.id, starsFor(next.correctFirstTry, next.questions.length));
      }
    }, NEXT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [feedback, round, category, recordStars]);

  if (!category || !round) {
    return (
      <SafeAreaView style={styles.screen}>
        <Pressable onPress={() => router.replace('/home')}>
          <Text style={styles.back}>← {content.ui.home}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const question = currentQuestion(round);
  const total = round.questions.length;

  if (isFinished(round)) {
    const stars = starsFor(round.correctFirstTry, total);
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.done}>
          <Text style={styles.trophy}>🏆</Text>
          <Text style={styles.heading}>{content.ui.finished}</Text>
          <Stars count={stars} size={52} />
          <Text style={styles.score}>
            {content.ui.score}: {round.correctFirstTry} / {total}
          </Text>
        </View>
        <KidButton
          label={`🔁 ${content.ui.playAgain}`}
          onPress={() => {
            setRound(startRound(category));
            setFeedback('none');
          }}
        />
        <KidButton label={`🏠 ${content.ui.home}`} color={colors.accent} onPress={() => router.replace('/home')} />
      </SafeAreaView>
    );
  }

  if (!question) return null;

  const choose = (option: Item) => {
    const result = answer(round, option.id);
    setRound(result.state);
    if (result.result === 'correct') {
      setFeedback('correct');
      void speakParts(speechParts(question.target), content.language, voiceOn);
    } else if (result.result === 'wrong') {
      setFeedback('wrong');
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text style={styles.back}>← {content.ui.back}</Text>
        </Pressable>
        <Text style={styles.progress}>
          {round.index + 1} / {total}
        </Text>
      </View>
      <Text style={styles.heading}>{content.ui.whichIsIt}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={content.ui.listen}
        onPress={() => void speakParts(speechParts(question.target), content.language, voiceOn)}
        style={styles.prompt}
      >
        {question.target.emoji ? (
          <Text style={styles.promptEmoji}>{question.target.emoji}</Text>
        ) : (
          <Text style={styles.promptSymbol}>{question.target.symbol ?? '?'}</Text>
        )}
        <Text style={styles.listen}>🔊 {content.ui.listen}</Text>
      </Pressable>

      <View style={styles.options}>
        {question.options.map((option) => {
          const gone = round.eliminated.includes(option.id);
          const right = round.solved && option.id === question.target.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={option.name}
              disabled={gone || round.solved}
              onPress={() => choose(option)}
              style={[styles.option, gone && styles.optionGone, right && styles.optionRight]}
            >
              <Text style={[styles.optionText, gone && styles.optionTextGone]}>{option.name}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.feedback, feedback === 'correct' ? styles.good : styles.hint]}>
        {feedback === 'correct' ? content.ui.correct : feedback === 'wrong' ? content.ui.tryAgain : ''}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: space.md, gap: space.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { fontSize: 18, color: colors.muted, fontWeight: '700', paddingVertical: space.sm },
  progress: { fontSize: 18, fontWeight: '800', color: colors.muted },
  heading: { fontSize: 24, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  prompt: {
    alignItems: 'center',
    gap: space.xs,
    padding: space.lg,
    backgroundColor: colors.card,
    borderRadius: radius.card,
  },
  promptEmoji: { fontSize: 96 },
  promptSymbol: { fontSize: 96, fontWeight: '900', color: colors.brand },
  listen: { fontSize: 16, color: colors.muted },
  options: { gap: space.sm },
  option: {
    minHeight: 68,
    borderRadius: radius.button,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  optionGone: { opacity: 0.35 },
  optionRight: { borderColor: colors.good, backgroundColor: '#E8F5E9' },
  optionText: { fontSize: 24, fontWeight: '800', color: colors.ink },
  optionTextGone: { textDecorationLine: 'line-through' },
  feedback: { minHeight: 28, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  good: { color: colors.good },
  hint: { color: colors.muted },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  trophy: { fontSize: 96 },
  score: { fontSize: 22, fontWeight: '800', color: colors.ink },
});
