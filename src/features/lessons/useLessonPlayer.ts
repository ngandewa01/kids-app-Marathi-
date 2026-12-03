import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LearningItem, Lesson } from '../../content/curriculumSchema';
import { useContent } from '../../data/content/useContent';
import { useData, type DataState } from '../../data/store';
import { createLessonEngine, type LessonEngine, type LessonRun } from '../../domain/lessonRun';

export type PlayerActions = Pick<DataState, 'startLesson' | 'continueLesson'>;

/**
 * What the player is doing:
 *  idle     waiting for the content, the lesson or the child
 *  summary  the child has completed this lesson before: show the result, and start a replay only
 *           when they ask (a replay counts as a new attempt, so it must be a choice)
 *  starting beginning or resuming
 *  playing  a lesson run is on screen
 *  failed   the lesson could not be started
 */
export type PlayerPhase = 'idle' | 'summary' | 'starting' | 'playing' | 'failed';

/**
 * Runs one lesson on screen. It joins the content, the child and the lesson engine to the saving
 * code from C2: progress is saved at every step boundary, and the screen NEVER moves to the next
 * step unless that save succeeded (a failed save keeps the finished step on screen with a retry).
 */
export function useLessonPlayer(lessonId: string, actions: PlayerActions) {
  const curriculum = useContent((s) => s.curriculum);
  const availability = useContent((s) => s.availability);
  const lessonHashes = useContent((s) => s.lessonHashes);
  const activeChildId = useData((s) => s.activeChildId);
  const saved = useData((s) => s.progress[lessonId]);

  const lesson: Lesson | undefined = curriculum?.lessons.find((l) => l.id === lessonId);
  const available = Boolean(lesson && availability.get(lessonId)?.available);
  const contentHash = lessonHashes.get(lessonId);

  const items = useMemo(
    () => new Map<string, LearningItem>(curriculum?.items.map((i) => [i.id, i]) ?? []),
    [curriculum],
  );

  const engine: LessonEngine | undefined = useMemo(() => {
    if (!curriculum || !lesson || !available) return undefined;
    const flow = curriculum.flows.find((f) => f.id === lesson.flowId);
    if (!flow) return undefined;
    return createLessonEngine({
      lessonId,
      items: lesson.itemIds.map((id) => items.get(id) as LearningItem),
      pool: curriculum.items.filter((i) => i.categoryId === lesson.categoryId),
      flow,
    });
  }, [curriculum, lesson, available, lessonId, items]);

  const [phase, setPhase] = useState<Exclude<PlayerPhase, 'summary'>>('idle');
  const [run, setRun] = useState<LessonRun | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // The child who starts the lesson owns it, even if the active child is changed meanwhile.
  const childRef = useRef<string | null>(null);
  const savingRef = useRef(false);
  const decidedRef = useRef(false);

  const session = useCallback(
    () => ({ childId: childRef.current as string, lessonId, contentHash: contentHash as string }),
    [lessonId, contentHash],
  );

  /** Starts or resumes the lesson for the active child. Sets no state, so an effect may call it. */
  const startRun = useCallback(async () => {
    if (!engine || !activeChildId || !contentHash) throw new Error('the lesson is not ready');
    childRef.current = activeChildId;
    return actions.startLesson({ childId: activeChildId, lessonId, contentHash }, engine);
  }, [engine, activeChildId, contentHash, lessonId, actions]);

  const onStarted = useCallback((started: { run: LessonRun }) => {
    setSaveFailed(false);
    setRun(started.run);
    setPhase('playing');
  }, []);
  const onStartFailed = useCallback(() => setPhase('failed'), []);

  // When the lesson screen opens, a lesson that is not completed starts or resumes at once. A
  // completed lesson stays idle, and the screen shows its result (derived below): a replay starts
  // only when the child asks for it, because a replay counts as a new attempt.
  useEffect(() => {
    if (decidedRef.current || !engine || !activeChildId || !contentHash) return;
    decidedRef.current = true;
    if (saved?.status !== 'completed') startRun().then(onStarted, onStartFailed);
  }, [engine, activeChildId, contentHash, saved, startRun, onStarted, onStartFailed]);

  const showSummary = phase === 'idle' && saved?.status === 'completed';

  /** Saves and moves to the next step. If saving fails the run stays where it is. */
  const advance = useCallback(
    async (from: LessonRun) => {
      if (!engine || savingRef.current) return;
      savingRef.current = true;
      setSaving(true);
      setSaveFailed(false);
      setRun(from);
      try {
        setRun(await actions.continueLesson(session(), engine, from));
      } catch {
        setRun(from);
        setSaveFailed(true);
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [engine, actions, session],
  );

  /** Sends a tap to the current activity. Moves on, with saving, if that finished the step. */
  const send = useCallback(
    (event: Parameters<LessonEngine['dispatch']>[1], thenAdvanceIfDone = false) => {
      if (!engine || !run || savingRef.current) return;
      const next = engine.dispatch(run, event);
      setRun(next);
      if (thenAdvanceIfDone && engine.canContinue(next)) void advance(next);
    },
    [engine, run, advance],
  );

  return {
    lesson,
    available,
    engine,
    items,
    phase: (showSummary ? 'summary' : phase) as PlayerPhase,
    run,
    saving,
    saveFailed,
    activeChildId,
    bestStars: saved?.bestStars ?? 0,
    /** welcome and the end of explore: save and go on. */
    next: () => run && engine?.canContinue(run) && void advance(run),
    /** flashcard and question "next": the last one also saves and goes on. */
    nextCard: () => send({ type: 'next' }, true),
    tap: (itemId: string) => send({ type: 'tap', itemId }),
    answer: (optionId: string) => send({ type: 'answer', optionId }),
    retrySave: () => run && void advance(run),
    retryStart: () => {
      setPhase('starting');
      startRun().then(onStarted, onStartFailed);
    },
    playAgain: () => {
      setRun(null);
      setPhase('starting');
      startRun().then(onStarted, onStartFailed);
    },
  };
}
