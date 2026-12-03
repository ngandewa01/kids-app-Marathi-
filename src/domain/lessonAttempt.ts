import type { ResumePoint, StepResult } from './lessonRun';

/**
 * The rules for attempts, resuming and content drift, as pure functions. The database code applies
 * the decision; these functions are where the rules are written down and tested.
 *
 *  - First time a child opens a lesson                       -> new     (attempt 1)
 *  - Lesson was left half way, content unchanged             -> resume  (attempt count unchanged)
 *  - Lesson was completed and is opened again                -> replay  (a new attempt: count + 1)
 *  - Lesson was left half way, but the lesson's saved
 *    content hash no longer matches, or the saved step
 *    no longer exists                                        -> restart (from step 1; count unchanged)
 *
 * A restart is the same attempt starting over because the content moved under it, not a new
 * attempt the child chose to begin, so it does not count as one. Best stars and the completion
 * date are never changed by any of these.
 */
export type SavedLesson = {
  status: 'in_progress' | 'completed';
  currentStepKey: string;
  contentHash: string;
};

/** What the lesson is now: its current content hash and the step keys of its flow. */
export type CurrentLesson = { contentHash: string; stepKeys: readonly string[] };

export type RestartReason = 'content-changed' | 'step-removed';

export type StartDecision =
  { kind: 'new' } | { kind: 'resume' } | { kind: 'replay' } | { kind: 'restart'; reason: RestartReason };

export function decideStart(saved: SavedLesson | undefined, current: CurrentLesson): StartDecision {
  if (!saved) return { kind: 'new' };
  if (saved.status === 'completed') return { kind: 'replay' };
  if (saved.contentHash !== current.contentHash) return { kind: 'restart', reason: 'content-changed' };
  if (!current.stepKeys.includes(saved.currentStepKey)) return { kind: 'restart', reason: 'step-removed' };
  return { kind: 'resume' };
}

/** The attempt count after starting. Only a first start and a replay add one. */
export function attemptsAfter(decision: StartDecision, attempts: number): number {
  switch (decision.kind) {
    case 'new':
      return 1;
    case 'replay':
      return attempts + 1;
    case 'resume':
    case 'restart':
      return attempts;
  }
}

/** Best stars only ever go up. Anything outside 0 to 3 is not a result. */
export function bestOf(previous: number, earned: number): number {
  return Math.max(previous, earned);
}

export const isStarCount = (value: number) => Number.isInteger(value) && value >= 0 && value <= 3;

/** Rebuilds where to resume from the scored steps finished so far in this attempt. */
export function resumePointFrom(stepKey: string, results: readonly StepResult[]): ResumePoint {
  const missedItemIds: string[] = [];
  for (const result of results) {
    for (const id of result.missedItemIds) if (!missedItemIds.includes(id)) missedItemIds.push(id);
  }
  return {
    stepKey,
    missedItemIds,
    scored: {
      correctFirstTry: results.reduce((sum, r) => sum + r.correctFirstTry, 0),
      total: results.reduce((sum, r) => sum + r.total, 0),
    },
  };
}
