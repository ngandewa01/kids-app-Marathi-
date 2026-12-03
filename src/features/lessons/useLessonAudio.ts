import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { AudioManager } from '../../audio/manager';
import { useData } from '../../data/store';
import { getLessonAudioManager } from '../sound/audioRuntime';
import { loadSoundSettings } from '../sound/soundSettings';
import { useAudioLifecycle } from '../sound/useAudioLifecycle';
import {
  CORRECT_VARIANTS,
  RETRY_VARIANTS,
  answerRequests,
  speakRequests,
  tapRequest,
  type ClipRequest,
  type StepView,
} from './lessonClips';
import { createReactionRotator } from './lessonReactions';

/**
 * What a question looks like to the audio code. It is read from the lesson's own state; the audio code never writes it.
 */
export type AnswerObservation = {
  /** Changes when the question changes. */
  questionKey: string;
  targetId: string;
  /** The wrong options tapped so far, in order. */
  eliminated: readonly string[];
  solved: boolean;
};

export type LessonAudioView = {
  /** Changes when the step, card or question changes (what "opening" means for automatic narration). */
  key: string;
  step: StepView | null;
  answers: AnswerObservation | null;
};

export type SpeakerProps = { visible: boolean; playing: boolean; onPress: () => void };

const NOTHING = (): void => undefined;

/** Runs `work`; anything it throws is discarded. Audio must never be able to break a lesson (INV-1). */
function safely<T>(work: () => T, otherwise: T): T {
  try {
    return work();
  } catch {
    return otherwise;
  }
}

/**
 * The ONLY place where lesson steps and audio meet (docs/MILESTONE_4_A3_PLAN.md section 2).
 *
 * INV-1: it is a ONE-WAY OBSERVER. It reads the view it is given (derived from the lesson's state) and plays sound; it
 * returns only speaker-button props, and nothing it does can reach the lesson engine, the saving code or any control.
 * Every call into the audio code is wrapped so that a throw, a hang or a missing clip changes nothing a child can see.
 *  - nothing plays when a screen opens, unless the parent turned automatic narration on for this child;
 *  - a speaker button is offered only for clips that can play now;
 *  - an answer is answered AFTER the lesson has handled it (the observation of the changed state), never from a handler;
 *  - it stops on a step change, on leaving, on the app going to the background and on a child change.
 */
export function useLessonAudio(input: { locale: string; childId: string | null; view: LessonAudioView }) {
  const { locale, childId, view } = input;
  const read = useData((s) => s.readChildSettings);

  // No approved clip means no manager, and so no audio code is loaded for the lesson.
  const manager: AudioManager | null = useMemo(
    () => safely(() => getLessonAudioManager(locale), null),
    [locale],
  );
  useAudioLifecycle(manager);
  const rotator = useMemo(
    () => createReactionRotator({ correct: CORRECT_VARIANTS, retry: RETRY_VARIANTS }),
    [],
  );

  // The child's own settings, read when the lesson opens. Until they are known nothing is offered and nothing plays.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [screenReaderKnown, setScreenReaderKnown] = useState(false);
  const loadKey = `${childId ?? ''}`;

  useEffect(() => {
    if (!manager) return;
    let cancelled = false;
    void loadSoundSettings(read, childId).then(({ settings }) => {
      if (cancelled) return;
      safely(() => manager.setSettings(settings), undefined);
      setLoadedFor(loadKey);
    });
    return () => {
      cancelled = true;
    };
  }, [manager, read, childId, loadKey]);

  // Automatic reading is suppressed while a screen reader is on.
  useEffect(() => {
    if (!manager) return;
    let cancelled = false;
    const apply = (on: boolean) => safely(() => manager.setContext({ screenReader: on }), undefined);
    AccessibilityInfo.isScreenReaderEnabled().then(
      (on) => {
        if (cancelled) return;
        apply(on);
        setScreenReaderKnown(true);
      },
      () => {
        if (cancelled) return;
        apply(true); // unknown: be quiet
        setScreenReaderKnown(true);
      },
    );
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', apply);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [manager]);

  const ready = Boolean(manager) && loadedFor === loadKey && screenReaderKnown;

  const subscribe = useCallback(
    (listener: () => void) => (manager ? safely(() => manager.subscribe(listener), NOTHING) : NOTHING),
    [manager],
  );
  const playingNow = useSyncExternalStore(
    subscribe,
    () => (manager ? safely(() => manager.getSnapshot().playing, null) : null),
    () => null,
  );

  const playable = useCallback(
    (request: ClipRequest) =>
      manager ? safely(() => manager.isPlayable(request.assetId, request.kind), false) : false,
    [manager],
  );

  const play = useCallback(
    (requests: readonly ClipRequest[], origin: 'tap' | 'auto' = 'tap') => {
      if (!manager || requests.length === 0) return;
      safely(() => {
        if (requests.length === 1) manager.play(requests[0].assetId, { kind: requests[0].kind, origin });
        else manager.playSequence(requests, { origin });
      }, undefined);
    },
    [manager],
  );

  // Automatic narration: once when a step or question opens, narrator only, only if the parent turned it on.
  const stepKey = view.key;
  const step = view.step;
  useEffect(() => {
    if (!manager || !ready || !step) return;
    const wants = safely(() => manager.getSettings().autoNarrate, false);
    if (wants) play(speakRequests(locale, step), 'auto');
    return () => {
      // Leaving the step (or the lesson) stops what it started. Nothing resumes.
      safely(() => manager.stop('the step changed'), undefined);
    };
    // `step` is derived from `stepKey`; the key is what "opening" means.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager, ready, stepKey, locale, play]);

  // The child's answers, observed from the lesson's own state AFTER it has changed (INV-1: a one-way observer).
  const answers = view.answers;
  const seenRef = useRef({ key: '', eliminated: 0, solved: false });
  const questionKey = answers?.questionKey ?? null;
  const eliminatedCount = answers?.eliminated.length ?? 0;
  const solved = answers?.solved ?? false;
  useEffect(() => {
    if (!manager || !ready || !answers) {
      seenRef.current.key = '';
      return;
    }
    if (seenRef.current.key !== answers.questionKey) {
      // A question was just shown (or resumed with taps already made): remember it, react to nothing.
      seenRef.current.key = answers.questionKey;
      seenRef.current.eliminated = answers.eliminated.length;
      seenRef.current.solved = answers.solved;
      return;
    }
    const wrongNow = answers.eliminated.length > seenRef.current.eliminated;
    const rightNow = answers.solved && !seenRef.current.solved;
    const tapped = rightNow
      ? answers.targetId
      : wrongNow
        ? answers.eliminated[answers.eliminated.length - 1]
        : null;
    const firstTry = answers.eliminated.length === 0;
    seenRef.current.eliminated = answers.eliminated.length;
    seenRef.current.solved = answers.solved;
    if (tapped === null) return;
    const requests = safely(
      () =>
        answerRequests({
          locale,
          optionId: tapped,
          correct: rightNow,
          firstTry,
          isPlayable: playable,
          pick: rotator.pick,
        }),
      [] as ClipRequest[],
    );
    play(requests);
    // The question's own state is what changes; `answers` itself is rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager, ready, questionKey, eliminatedCount, solved, locale, playable, play, rotator]);

  /** The speaker button's props for a list of clips: shown only when every clip can play now. */
  const speaker = useCallback(
    (requests: readonly ClipRequest[]): SpeakerProps => ({
      visible: ready && requests.length > 0 && requests.every(playable),
      playing: playingNow !== null && requests.some((r) => r.assetId === playingNow),
      onPress: () => play(requests),
    }),
    [ready, playable, playingNow, play],
  );

  /** A tap on a card or an explore cell says that item's word. Called after the lesson has handled the tap. */
  const tapItem = useCallback(
    (itemId: string) => {
      if (!ready) return;
      const request = tapRequest(locale, itemId);
      if (playable(request)) play([request]);
    },
    [ready, locale, playable, play],
  );

  return { speaker, tapItem, locale };
}
