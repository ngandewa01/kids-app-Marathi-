import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useContent } from '../../data/content/useContent';
import { useData } from '../../data/store';
import { endTimingAfterPaint } from '../../dev/timing';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Screen } from '../../ui/components/Screen';
import { EmptyState } from '../../ui/states/EmptyState';
import { ErrorState } from '../../ui/states/ErrorState';
import { LoadingState } from '../../ui/states/LoadingState';
import { AppText } from '../../ui/typography/AppText';
import { colors, radius, space } from '../../ui/theme';
import { CompletionStep } from './CompletionStep';
import { ExploreStep } from './ExploreStep';
import { PracticeStep } from './PracticeStep';
import { PresentStep } from './PresentStep';
import { WelcomeStep } from './WelcomeStep';
import { PlayerLayout } from './PlayerLayout';
import { audioViewOf } from './lessonAudioView';
import { speakRequests } from './lessonClips';
import { useLessonAudio } from './useLessonAudio';
import { useLessonPlayer, type PlayerActions } from './useLessonPlayer';

type Props = { lessonId: string; actions?: PlayerActions };

/**
 * One lesson, from welcome to completion. Everything the child sees is chosen by the step's type
 * in the lesson flow (data), not by the lesson. Progress is saved at every step; if a save fails
 * the child stays on the step they finished, with a calm message and a retry.
 */
export function LessonPlayerScreen({ lessonId, actions }: Props) {
  const router = useRouter();
  const { t } = useStrings();
  const { height } = useWindowDimensions();
  const startLesson = useData((s) => s.startLesson);
  const continueLesson = useData((s) => s.continueLesson);
  const contentStatus = useContent((s) => s.status);
  const p = useLessonPlayer(lessonId, actions ?? { startLesson, continueLesson });

  // Sound (A3). One-way: the audio code only OBSERVES what the lesson shows (INV-1). With no approved clip it loads nothing.
  const language = useData((s) => s.language);
  const [startedBy] = useState(() => useData.getState().activeChildId);
  const stepTypes = useMemo(() => new Map((p.engine?.steps ?? []).map((s) => [s.key, s.type])), [p.engine]);
  const audioView = audioViewOf({ phase: p.phase, run: p.run, stepTypes, lessonId, bestStars: p.bestStars });
  const audio = useLessonAudio({ locale: language, childId: startedBy ?? p.activeChildId, view: audioView });
  const speaker = audioView.step ? audio.speaker(speakRequests(language, audioView.step)) : undefined;

  const stepShown = (p.phase === 'playing' && Boolean(p.run)) || p.phase === 'summary';
  useEffect(() => {
    if (stepShown) endTimingAfterPaint('lessonOpen'); // developer timing only
  }, [stepShown]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const backButton = <Button label={t('common.back')} variant="quiet" onPress={back} />;

  if (contentStatus === 'idle' || contentStatus === 'loading')
    return <LoadingState label={t('common.loading')} />;
  if (contentStatus === 'error') {
    return (
      <Screen>
        <ErrorState
          title={t('lessons.errorTitle')}
          message={t('lessons.errorMessage')}
          onAction={() => void useContent.getState().init(useData.getState().language)}
        />
        {backButton}
      </Screen>
    );
  }
  if (!p.lesson || !p.available || !p.engine) {
    // A lesson that does not exist, or whose artwork is not ready, is not shown to a child at all.
    return (
      <Screen>
        <EmptyState title={t('lessons.notFound')} />
        {backButton}
      </Screen>
    );
  }
  if (!p.activeChildId) {
    return (
      <Screen>
        <EmptyState
          title={t('lessons.choosePlayer')}
          actionLabel={t('shell.chooseChild')}
          onAction={() => router.push('/profiles')}
        />
        {backButton}
      </Screen>
    );
  }
  if (p.phase === 'failed') {
    return (
      <Screen>
        <ErrorState
          title={t('lessons.errorTitle')}
          message={t('lessons.errorMessage')}
          onAction={p.retryStart}
        />
        {backButton}
      </Screen>
    );
  }
  const playAgainAndBack = (
    <>
      <Button label={t('lessons.playAgain')} onPress={p.playAgain} disabled={p.saving} />
      <Button label={t('lessons.backToLessons')} variant="quiet" onPress={back} />
    </>
  );

  if (p.phase === 'summary') {
    return (
      <PlayerLayout footer={playAgainAndBack}>
        <CompletionStep stars={p.bestStars} best speaker={speaker} />
      </PlayerLayout>
    );
  }
  if (p.phase !== 'playing' || !p.run) return <LoadingState label={t('common.loading')} />;

  const { run, engine } = p;
  const step = engine.steps.find((s) => s.key === run.stepKey);
  const stepNumber = engine.steps.findIndex((s) => s.key === run.stepKey) + 1;
  const lessonItems = p.lesson.itemIds.map((id) => p.items.get(id)!);
  const activity = run.activity;
  const busy = p.saving;
  // A smaller question tile on a short screen, so the answers fit without scrolling.
  const promptSize = Math.max(120, Math.min(190, Math.round(height * 0.2)));

  // What is shown (body) and the one action that moves on (footer). The footer never scrolls.
  let body = null;
  let action: ReactNode = null;
  if (run.status === 'completed' || step?.type === 'completion') {
    body = <CompletionStep stars={run.stars ?? 0} speaker={speaker} />;
    action = playAgainAndBack;
  } else if (step?.type === 'welcome') {
    body = (
      <WelcomeStep
        title={p.lesson.title}
        goalText={p.lesson.goalText}
        items={lessonItems}
        speaker={speaker}
      />
    );
    action = <Button label={t('lessons.start')} onPress={p.next} disabled={busy} />;
  } else if (step?.type === 'present' && activity?.kind === 'flashcard') {
    const index = Math.min(activity.index, activity.itemIds.length - 1);
    body = (
      <PresentStep
        item={p.items.get(activity.itemIds[index])!}
        show={activity.show}
        position={index + 1}
        total={activity.itemIds.length}
        speaker={speaker}
        onTapCard={speaker?.visible ? () => audio.tapItem(activity.itemIds[index]) : undefined}
      />
    );
    action = <Button label={t('lessons.next')} onPress={p.nextCard} disabled={busy} />;
  } else if (step?.type === 'explore' && activity?.kind === 'explore') {
    body = (
      <ExploreStep
        items={lessonItems}
        tapped={activity.tapped}
        onTap={(itemId) => {
          p.tap(itemId); // the lesson handles the tap first
          audio.tapItem(itemId); // then the word is said (if it can be); never the other way round
        }}
        speaker={speaker}
      />
    );
    action = (
      <Button label={t('lessons.next')} onPress={p.next} disabled={!engine.canContinue(run) || busy} />
    );
  } else if ((step?.type === 'practice' || step?.type === 'review') && activity?.kind === 'multiple_choice') {
    const question = activity.questions[activity.index];
    if (question) {
      body = (
        <PracticeStep
          question={question}
          items={p.items}
          solved={activity.solved}
          eliminated={activity.eliminated}
          position={activity.index + 1}
          total={activity.questions.length}
          onAnswer={p.answer}
          disabled={busy}
          promptSize={promptSize}
          speaker={speaker}
        />
      );
      if (activity.solved) action = <Button label={t('lessons.next')} onPress={p.nextCard} disabled={busy} />;
    }
  }

  const header = (
    <View style={styles.header}>
      <Button label={t('common.back')} variant="quiet" onPress={back} />
      <View
        style={styles.track}
        accessible
        accessibilityLabel={t('lessons.stepOf', { current: stepNumber, total: engine.steps.length })}
      >
        <View style={[styles.fill, { width: `${(stepNumber / engine.steps.length) * 100}%` }]} />
      </View>
    </View>
  );

  return (
    <PlayerLayout
      header={header}
      footer={
        <>
          {busy ? (
            <AppText color={colors.muted} style={styles.centered}>
              {t('lessons.saving')}
            </AppText>
          ) : null}
          {p.saveFailed ? (
            <View style={styles.error} accessibilityRole="alert" testID="save-failed">
              <AppText bold style={styles.centered}>
                {t('lessons.saveFailed')}
              </AppText>
              <Button label={t('common.retry')} onPress={p.retrySave} />
            </View>
          ) : null}
          {action}
        </>
      }
    >
      {body}
    </PlayerLayout>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm },
  track: {
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(62, 39, 35, 0.12)',
    overflow: 'hidden',
  },
  fill: { height: 12, borderRadius: radius.pill, backgroundColor: colors.accent },
  centered: { textAlign: 'center' },
  error: { gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: colors.surface },
});
