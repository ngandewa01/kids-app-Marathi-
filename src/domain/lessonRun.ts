import type { FlowTemplate, FlowStep, LearningItem } from '../content/curriculumSchema';
import {
  createActivity,
  isActivityDone,
  reduceActivity,
  type ActivityEvent,
  type ActivityState,
} from './activities';
import { multipleChoiceResult } from './activities/multipleChoice';
import { nextRunnableIndex, resolveFlow } from './lessonFlow';
import { starsFor } from './quiz';

/**
 * The lesson engine: a pure state machine that walks a child through the steps of one lesson.
 * No React, no database, no audio. Steps are identified by their key (`guided_practice`), never by
 * a position, so a saved place survives changes to the flow.
 *
 * What the screens do: show `run.activity` (or the welcome / completion screen), send the child's
 * taps as events, and send `{ type: 'continue' }` when `canContinue(run)` and the child moves on.
 */

/** First-try correct answers across the scored (practice) steps. Stars come from these. */
export type Scored = { correctFirstTry: number; total: number };

export type LessonRun = {
  lessonId: string;
  /** The step the child is on. */
  stepKey: string;
  /** `completed` as soon as the completion step is reached. */
  status: 'running' | 'completed';
  /** The current step's activity, or null for welcome and completion. */
  activity: ActivityState | null;
  /** Items the child has got wrong in finished practice steps; the review step revisits these. */
  missedItemIds: string[];
  scored: Scored;
  /** 0 to 3, set when the lesson completes. */
  stars: number | null;
};

/**
 * Where to pick a lesson up again: the start of a step, with what had been learned before it.
 * Saving and loading this is the next checkpoint's job; the engine only defines its shape.
 */
export type ResumePoint = { stepKey: string; missedItemIds: string[]; scored: Scored };

/** What a finished scored (practice) step achieved. Saved so an interrupted lesson can be resumed. */
export type StepResult = {
  stepKey: string;
  correctFirstTry: number;
  total: number;
  missedItemIds: string[];
};

export type LessonEvent = { type: 'continue' } | ActivityEvent;

export type LessonEngineInput = {
  lessonId: string;
  /** The lesson's items, in lesson order. */
  items: readonly LearningItem[];
  /** Every item of the lesson's category (wrong answers come from here). */
  pool: readonly LearningItem[];
  flow: FlowTemplate;
  random?: () => number;
};

export type LessonEngine = {
  /** The steps this lesson runs (short lessons skip some). Review may still be skipped while running. */
  steps: readonly FlowStep[];
  start(): LessonRun;
  /** Starts at the saved step. An unknown or removed step starts the lesson from the beginning. */
  resume(point: ResumePoint): LessonRun;
  dispatch(run: LessonRun, event: LessonEvent): LessonRun;
  canContinue(run: LessonRun): boolean;
  resumePoint(run: LessonRun): ResumePoint;
  /**
   * The result of the current step if it is a finished practice step, otherwise null. Take it just
   * before sending `continue`, so it can be saved together with the move to the next step.
   */
  stepResult(run: LessonRun): StepResult | null;
};

const NOTHING_SCORED: Scored = { correctFirstTry: 0, total: 0 };

export function createLessonEngine(input: LessonEngineInput): LessonEngine {
  const { lessonId, items, pool, flow } = input;
  const random = input.random ?? Math.random;
  const steps = resolveFlow(flow, items.length);
  if (steps.length === 0) throw new Error(`lesson ${lessonId} has no steps to run`);
  const lessonItemIds = new Set(items.map((item) => item.id));

  const enter = (index: number, missedItemIds: string[], scored: Scored): LessonRun => {
    const step = steps[index];
    const completed = step.type === 'completion';
    return {
      lessonId,
      stepKey: step.key,
      status: completed ? 'completed' : 'running',
      activity: createActivity(step, { items, pool, missedItemIds, random }),
      missedItemIds,
      scored,
      stars: completed ? starsFor(scored.correctFirstTry, scored.total) : null,
    };
  };

  const start = (): LessonRun => enter(nextRunnableIndex(steps, 0, { mistakes: 0 }), [], NOTHING_SCORED);

  const canContinue = (run: LessonRun): boolean =>
    run.status === 'running' && (run.activity === null || isActivityDone(run.activity));

  return {
    steps,
    start,

    resume(point) {
      const index = steps.findIndex((step) => step.key === point.stepKey);
      if (index === -1) return start();
      const missed = point.missedItemIds.filter((id) => lessonItemIds.has(id));
      const next = nextRunnableIndex(steps, index, { mistakes: missed.length });
      return next === -1 ? start() : enter(next, missed, point.scored);
    },

    canContinue,

    dispatch(run, event) {
      if (run.status === 'completed') return run;

      if (event.type !== 'continue') {
        return run.activity ? { ...run, activity: reduceActivity(run.activity, event) } : run;
      }
      if (!canContinue(run)) return run;

      const index = steps.findIndex((step) => step.key === run.stepKey);
      let { missedItemIds, scored } = run;
      // Only practice steps are scored. Their mistakes are what the review step revisits.
      if (steps[index].type === 'practice' && run.activity?.kind === 'multiple_choice') {
        const result = multipleChoiceResult(run.activity);
        scored = {
          correctFirstTry: scored.correctFirstTry + result.firstTryCorrect,
          total: scored.total + result.total,
        };
        missedItemIds = [
          ...missedItemIds,
          ...result.missedItemIds.filter((id) => !missedItemIds.includes(id)),
        ];
      }
      const next = nextRunnableIndex(steps, index + 1, { mistakes: missedItemIds.length });
      return next === -1 ? run : enter(next, missedItemIds, scored);
    },

    resumePoint: (run) => ({ stepKey: run.stepKey, missedItemIds: run.missedItemIds, scored: run.scored }),

    stepResult(run) {
      const step = steps.find((candidate) => candidate.key === run.stepKey);
      if (
        step?.type !== 'practice' ||
        run.activity?.kind !== 'multiple_choice' ||
        !isActivityDone(run.activity)
      ) {
        return null;
      }
      const result = multipleChoiceResult(run.activity);
      return {
        stepKey: run.stepKey,
        correctFirstTry: result.firstTryCorrect,
        total: result.total,
        missedItemIds: result.missedItemIds,
      };
    },
  };
}
