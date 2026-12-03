import {
  attemptsAfter,
  bestOf,
  decideStart,
  isStarCount,
  resumePointFrom,
  type RestartReason,
} from '../../domain/lessonAttempt';
import type { ResumePoint, StepResult } from '../../domain/lessonRun';
import type { Database } from '../db';
import { getProfile } from './profiles';

/**
 * Lesson progress, saved per child in user.db (see migrations/002_lesson_progress.ts for the meaning
 * of each column). Everything here takes a childId and only ever touches that child's rows.
 * Lessons, steps and items are plain text ids: this file knows nothing about the content database.
 *
 * Every function that writes does so in one transaction, so a failure leaves nothing half done:
 * in particular the attempt count can never change without the rest of "starting an attempt".
 */

export type LessonStatus = 'in_progress' | 'completed';

export type LessonProgress = {
  lessonId: string;
  /** The status of the current attempt. A replay of a completed lesson is 'in_progress' again. */
  status: LessonStatus;
  currentStepKey: string;
  /** The best result over all attempts. Never decreases. */
  bestStars: number;
  attempts: number;
  contentHash: string;
  /** The latest successful completion. Kept when a replay starts. */
  completedAt: string | null;
  updatedAt: string;
};

export type ProgressErrorCode =
  'child-not-found' | 'invalid-input' | 'not-started' | 'not-in-progress' | 'stale-content';

export class ProgressError extends Error {
  constructor(readonly code: ProgressErrorCode) {
    super(code);
    this.name = 'ProgressError';
  }
}

type Row = {
  lesson_id: string;
  status: LessonStatus;
  current_step_key: string;
  best_stars: number;
  attempts: number;
  content_hash: string;
  completed_at: string | null;
  updated_at: string;
};

const COLUMNS =
  'lesson_id, status, current_step_key, best_stars, attempts, content_hash, completed_at, updated_at';

const fromRow = (row: Row): LessonProgress => ({
  lessonId: row.lesson_id,
  status: row.status,
  currentStepKey: row.current_step_key,
  bestStars: row.best_stars,
  attempts: row.attempts,
  contentHash: row.content_hash,
  completedAt: row.completed_at,
  updatedAt: row.updated_at,
});

const text = (value: unknown): string => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200)
    throw new ProgressError('invalid-input');
  return value;
};

function checkedStepResult(result: StepResult): StepResult {
  const ok =
    Number.isInteger(result.correctFirstTry) &&
    Number.isInteger(result.total) &&
    result.correctFirstTry >= 0 &&
    result.correctFirstTry <= result.total &&
    Array.isArray(result.missedItemIds) &&
    result.missedItemIds.every((id) => typeof id === 'string' && id.length > 0);
  if (!ok) throw new ProgressError('invalid-input');
  text(result.stepKey);
  return result;
}

async function requireChild(db: Database, childId: string) {
  if (!(await getProfile(db, childId))) throw new ProgressError('child-not-found');
}

async function readRow(db: Database, childId: string, lessonId: string): Promise<Row | undefined> {
  return db.first<Row>(`SELECT ${COLUMNS} FROM lesson_progress WHERE child_id = ? AND lesson_id = ?`, [
    childId,
    lessonId,
  ]);
}

async function saveStepResult(
  db: Database,
  childId: string,
  lessonId: string,
  result: StepResult,
  now: string,
) {
  await db.run(
    `INSERT INTO lesson_step_results
       (child_id, lesson_id, step_key, correct_first_try, total, missed_item_ids, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (child_id, lesson_id, step_key) DO UPDATE SET
       correct_first_try = excluded.correct_first_try,
       total = excluded.total,
       missed_item_ids = excluded.missed_item_ids,
       updated_at = excluded.updated_at`,
    [
      childId,
      lessonId,
      result.stepKey,
      result.correctFirstTry,
      result.total,
      JSON.stringify(result.missedItemIds),
      now,
    ],
  );
}

type ResultRow = { step_key: string; correct_first_try: number; total: number; missed_item_ids: string };

async function readStepResults(db: Database, childId: string, lessonId: string): Promise<StepResult[]> {
  const rows = await db.all<ResultRow>(
    `SELECT step_key, correct_first_try, total, missed_item_ids
       FROM lesson_step_results WHERE child_id = ? AND lesson_id = ? ORDER BY rowid`,
    [childId, lessonId],
  );
  return rows.map((row) => ({
    stepKey: row.step_key,
    correctFirstTry: row.correct_first_try,
    total: row.total,
    missedItemIds: JSON.parse(row.missed_item_ids) as string[],
  }));
}

/** All of one child's lesson progress, in lesson-id order. Includes lessons that no longer exist in the content. */
export async function listLessonProgress(db: Database, childId: string): Promise<LessonProgress[]> {
  const rows = await db.all<Row>(
    `SELECT ${COLUMNS} FROM lesson_progress WHERE child_id = ? ORDER BY lesson_id`,
    [childId],
  );
  return rows.map(fromRow);
}

export async function getLessonProgress(
  db: Database,
  childId: string,
  lessonId: string,
): Promise<LessonProgress | undefined> {
  const row = await readRow(db, childId, lessonId);
  return row ? fromRow(row) : undefined;
}

/** The scored steps finished so far in this child's latest attempt of the lesson. */
export function listStepResults(db: Database, childId: string, lessonId: string): Promise<StepResult[]> {
  return readStepResults(db, childId, lessonId);
}

export type BeginInput = {
  /** The lesson's current content hash (from the content database). */
  contentHash: string;
  /** The step keys of the lesson's flow, in order. The first is where a new attempt starts. */
  stepKeys: readonly string[];
  now?: Date;
};

export type BeginResult = {
  /**
   * new:       first time this child opens the lesson (attempt 1)
   * resumed:   an interrupted attempt continues; the attempt count is unchanged
   * replay:    a completed lesson was opened again; a new attempt (count + 1)
   * restarted: an interrupted attempt could not continue because the content changed or the saved
   *            step is gone; it starts again from step 1 and the count is unchanged
   */
  started: 'new' | 'resumed' | 'replay' | 'restarted';
  reason?: RestartReason;
  attempts: number;
  /** Where to resume, or null to start from the first step. */
  resume: ResumePoint | null;
};

/**
 * Starts or continues a lesson for a child, and applies the attempt rules (see lessonAttempt.ts).
 * A replay or a restart clears the previous attempt's step results, because there is one set of
 * them per lesson; best_stars and completed_at are not touched. All of it is one transaction.
 */
export async function beginLesson(
  db: Database,
  childId: string,
  lessonId: string,
  input: BeginInput,
): Promise<BeginResult> {
  text(childId);
  text(lessonId);
  text(input.contentHash);
  if (input.stepKeys.length === 0) throw new ProgressError('invalid-input');
  const first = text(input.stepKeys[0]);
  const now = (input.now ?? new Date()).toISOString();

  return db.transaction(async (tx) => {
    await requireChild(tx, childId);
    const row = await readRow(tx, childId, lessonId);
    const decision = decideStart(
      row && { status: row.status, currentStepKey: row.current_step_key, contentHash: row.content_hash },
      { contentHash: input.contentHash, stepKeys: input.stepKeys },
    );

    if (decision.kind === 'new') {
      await tx.run(
        `INSERT INTO lesson_progress
           (child_id, lesson_id, status, current_step_key, best_stars, attempts, content_hash, completed_at, updated_at)
         VALUES (?, ?, 'in_progress', ?, 0, ?, ?, NULL, ?)`,
        [childId, lessonId, first, attemptsAfter(decision, 0), input.contentHash, now],
      );
      return { started: 'new', attempts: 1, resume: null };
    }

    // decision is not 'new', so a row exists
    const existing = row as Row;

    if (decision.kind === 'resume') {
      const results = await readStepResults(tx, childId, lessonId);
      return {
        started: 'resumed',
        attempts: existing.attempts,
        resume: resumePointFrom(existing.current_step_key, results),
      };
    }

    // replay and restart both begin again from the first step, with no results from the old attempt
    const attempts = attemptsAfter(decision, existing.attempts);
    await tx.run('DELETE FROM lesson_step_results WHERE child_id = ? AND lesson_id = ?', [childId, lessonId]);
    await tx.run(
      `UPDATE lesson_progress
          SET status = 'in_progress', current_step_key = ?, attempts = ?, content_hash = ?, updated_at = ?
        WHERE child_id = ? AND lesson_id = ?`,
      [first, attempts, input.contentHash, now, childId, lessonId],
    );
    return decision.kind === 'replay'
      ? { started: 'replay', attempts, resume: null }
      : { started: 'restarted', reason: decision.reason, attempts, resume: null };
  });
}

export type CheckpointInput = {
  contentHash: string;
  /** The step the child has moved on to: where to resume. */
  stepKey: string;
  /** The result of the practice step just finished, if it was one. */
  stepResult?: StepResult;
  now?: Date;
};

/**
 * Saves a step boundary: the step to resume at, and the result of the step just finished.
 * One transaction: the position and the result are saved together or not at all.
 */
export async function saveCheckpoint(
  db: Database,
  childId: string,
  lessonId: string,
  input: CheckpointInput,
): Promise<LessonProgress> {
  text(childId);
  text(lessonId);
  text(input.stepKey);
  const result = input.stepResult && checkedStepResult(input.stepResult);
  const now = (input.now ?? new Date()).toISOString();

  return db.transaction(async (tx) => {
    await requireChild(tx, childId);
    const row = await readRow(tx, childId, lessonId);
    if (!row) throw new ProgressError('not-started');
    if (row.status !== 'in_progress') throw new ProgressError('not-in-progress');
    if (row.content_hash !== input.contentHash) throw new ProgressError('stale-content');

    if (result) await saveStepResult(tx, childId, lessonId, result, now);
    await tx.run(
      'UPDATE lesson_progress SET current_step_key = ?, updated_at = ? WHERE child_id = ? AND lesson_id = ?',
      [input.stepKey, now, childId, lessonId],
    );
    return fromRow((await readRow(tx, childId, lessonId)) as Row);
  });
}

export type CompleteInput = {
  contentHash: string;
  /** 0 to 3. */
  stars: number;
  finalStepKey: string;
  /** The result of the last practice step, if the lesson ended right after one. */
  stepResult?: StepResult;
  now?: Date;
};

/**
 * Records that the current attempt was finished. best_stars goes up or stays; completed_at becomes
 * the time of this completion. Completing a lesson that is already completed changes nothing, so a
 * double tap cannot move the date or double anything.
 */
export async function completeLesson(
  db: Database,
  childId: string,
  lessonId: string,
  input: CompleteInput,
): Promise<LessonProgress> {
  text(childId);
  text(lessonId);
  text(input.finalStepKey);
  if (!isStarCount(input.stars)) throw new ProgressError('invalid-input');
  const result = input.stepResult && checkedStepResult(input.stepResult);
  const now = (input.now ?? new Date()).toISOString();

  return db.transaction(async (tx) => {
    await requireChild(tx, childId);
    const row = await readRow(tx, childId, lessonId);
    if (!row) throw new ProgressError('not-started');
    if (row.status === 'completed') return fromRow(row);
    if (row.content_hash !== input.contentHash) throw new ProgressError('stale-content');

    if (result) await saveStepResult(tx, childId, lessonId, result, now);
    await tx.run(
      `UPDATE lesson_progress
          SET status = 'completed', current_step_key = ?, best_stars = ?, completed_at = ?, updated_at = ?
        WHERE child_id = ? AND lesson_id = ?`,
      [input.finalStepKey, bestOf(row.best_stars, input.stars), now, now, childId, lessonId],
    );
    return fromRow((await readRow(tx, childId, lessonId)) as Row);
  });
}
