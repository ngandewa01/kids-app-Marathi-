import type { LessonEngine, LessonRun } from '../domain/lessonRun';
import type { Database } from './db';
import { beginLesson, completeLesson, saveCheckpoint, type BeginResult } from './repositories/lessonProgress';

/**
 * Joins the pure lesson engine to saved progress. This is the one place that says WHEN progress is
 * saved, so every screen gets the same, tested behaviour:
 *
 *   startLesson     before the first step: begins a new attempt, resumes an interrupted one, or
 *                   starts a replay, as the attempt rules decide.
 *   continueLesson  when the child moves on: saves the step result and the next step together, or
 *                   records the completion. If saving fails it throws and returns nothing, so the
 *                   screen keeps showing the step that is actually saved.
 *
 * A session names the child who STARTED the lesson. Everything is saved for that child even if
 * the active child is switched meanwhile.
 */
export type LessonSession = {
  childId: string;
  lessonId: string;
  /** The lesson's current content hash, from the content database. */
  contentHash: string;
};

export type StartedLesson = {
  run: LessonRun;
  started: BeginResult['started'];
  reason?: BeginResult['reason'];
  attempts: number;
};

export async function startLesson(
  db: Database,
  session: LessonSession,
  engine: LessonEngine,
  options: { now?: Date } = {},
): Promise<StartedLesson> {
  const begin = await beginLesson(db, session.childId, session.lessonId, {
    contentHash: session.contentHash,
    stepKeys: engine.steps.map((step) => step.key),
    now: options.now,
  });
  const run = begin.resume ? engine.resume(begin.resume) : engine.start();

  // Resuming skips steps that no longer apply (a review with nothing to review). If that moved the
  // child, or even finished the lesson, save it now so what is saved matches what is shown.
  if (begin.resume) {
    if (run.status === 'completed') {
      await completeLesson(db, session.childId, session.lessonId, {
        contentHash: session.contentHash,
        stars: run.stars ?? 0,
        finalStepKey: run.stepKey,
        now: options.now,
      });
    } else if (run.stepKey !== begin.resume.stepKey) {
      await saveCheckpoint(db, session.childId, session.lessonId, {
        contentHash: session.contentHash,
        stepKey: run.stepKey,
        now: options.now,
      });
    }
  }
  return { run, started: begin.started, reason: begin.reason, attempts: begin.attempts };
}

export async function continueLesson(
  db: Database,
  session: LessonSession,
  engine: LessonEngine,
  run: LessonRun,
  options: { now?: Date } = {},
): Promise<LessonRun> {
  if (run.lessonId !== session.lessonId) throw new Error('this run belongs to a different lesson');
  if (!engine.canContinue(run)) return run;

  const stepResult = engine.stepResult(run) ?? undefined;
  const next = engine.dispatch(run, { type: 'continue' });
  if (next.status === 'completed') {
    await completeLesson(db, session.childId, session.lessonId, {
      contentHash: session.contentHash,
      stars: next.stars ?? 0,
      finalStepKey: next.stepKey,
      stepResult,
      now: options.now,
    });
  } else {
    await saveCheckpoint(db, session.childId, session.lessonId, {
      contentHash: session.contentHash,
      stepKey: next.stepKey,
      stepResult,
      now: options.now,
    });
  }
  return next;
}
