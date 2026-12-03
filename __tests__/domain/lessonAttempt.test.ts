import {
  attemptsAfter,
  bestOf,
  decideStart,
  isStarCount,
  resumePointFrom,
  type CurrentLesson,
  type SavedLesson,
} from '../../src/domain/lessonAttempt';
import { advanceTo, engineFor, finishStep, playActivity } from '../../test-support/lessons';

const KEYS = ['welcome', 'introduction', 'guided_practice', 'completion'];
const current: CurrentLesson = { contentHash: 'h1', stepKeys: KEYS };
const saved = (patch: Partial<SavedLesson> = {}): SavedLesson => ({
  status: 'in_progress',
  currentStepKey: 'guided_practice',
  contentHash: 'h1',
  ...patch,
});

describe('deciding how a lesson starts', () => {
  it('starts a new attempt the first time', () => {
    expect(decideStart(undefined, current)).toEqual({ kind: 'new' });
  });

  it('resumes an interrupted attempt when the content hash and the step are still valid', () => {
    expect(decideStart(saved(), current)).toEqual({ kind: 'resume' });
  });

  it('replays a completed lesson as a new attempt, whatever the hash', () => {
    expect(decideStart(saved({ status: 'completed' }), current)).toEqual({ kind: 'replay' });
    expect(decideStart(saved({ status: 'completed', contentHash: 'old' }), current)).toEqual({
      kind: 'replay',
    });
  });

  it('restarts when the lesson changed since the attempt began', () => {
    expect(decideStart(saved({ contentHash: 'old' }), current)).toEqual({
      kind: 'restart',
      reason: 'content-changed',
    });
  });

  it('restarts when the saved step no longer exists in the flow', () => {
    expect(decideStart(saved({ currentStepKey: 'a_step_that_was_removed' }), current)).toEqual({
      kind: 'restart',
      reason: 'step-removed',
    });
  });

  it('needs BOTH to be valid to resume: a changed hash wins over a valid step', () => {
    expect(decideStart(saved({ contentHash: 'old', currentStepKey: 'welcome' }), current).kind).toBe(
      'restart',
    );
  });
});

describe('the attempt count', () => {
  it('goes up only for a first start and for a replay', () => {
    expect(attemptsAfter({ kind: 'new' }, 0)).toBe(1);
    expect(attemptsAfter({ kind: 'replay' }, 1)).toBe(2);
    expect(attemptsAfter({ kind: 'replay' }, 7)).toBe(8);
  });

  it('does not change when an interrupted attempt resumes or restarts', () => {
    expect(attemptsAfter({ kind: 'resume' }, 3)).toBe(3);
    expect(attemptsAfter({ kind: 'restart', reason: 'content-changed' }, 3)).toBe(3);
    expect(attemptsAfter({ kind: 'restart', reason: 'step-removed' }, 3)).toBe(3);
  });
});

describe('stars', () => {
  it('best stars only ever go up or stay the same', () => {
    expect(bestOf(1, 3)).toBe(3);
    expect(bestOf(3, 1)).toBe(3);
    expect(bestOf(2, 2)).toBe(2);
    expect(bestOf(0, 0)).toBe(0);
  });

  it('accepts only whole numbers from 0 to 3', () => {
    for (const ok of [0, 1, 2, 3]) expect(isStarCount(ok)).toBe(true);
    for (const bad of [-1, 4, 1.5, NaN]) expect(isStarCount(bad)).toBe(false);
  });
});

describe('rebuilding where to resume from saved step results', () => {
  it('adds up the scored steps and collects each missed item once, in order', () => {
    const point = resumePointFrom('review', [
      { stepKey: 'guided_practice', correctFirstTry: 4, total: 5, missedItemIds: ['a', 'b'] },
      { stepKey: 'independent_practice', correctFirstTry: 3, total: 5, missedItemIds: ['b', 'c'] },
    ]);
    expect(point).toEqual({
      stepKey: 'review',
      missedItemIds: ['a', 'b', 'c'],
      scored: { correctFirstTry: 7, total: 10 },
    });
  });

  it('is an empty start with no results', () => {
    expect(resumePointFrom('welcome', [])).toEqual({
      stepKey: 'welcome',
      missedItemIds: [],
      scored: { correctFirstTry: 0, total: 0 },
    });
  });
});

describe('the engine reports the result of a finished practice step', () => {
  it('is null for steps that are not scored, and for a practice step that is not finished', () => {
    const engine = engineFor('swar-01');
    let run = engine.start();
    expect(engine.stepResult(run)).toBeNull(); // welcome
    run = advanceTo(engine, run, 'guided_practice');
    expect(engine.stepResult(run)).toBeNull(); // not finished
  });

  it('gives first-try correct answers, the total and the missed items once the step is finished', () => {
    const engine = engineFor('numbers-01');
    let run = advanceTo(engine, engine.start(), 'guided_practice');
    const first = run.activity?.kind === 'multiple_choice' ? run.activity.questions[0].targetId : '';
    run = playActivity(engine, run, (id) => (id === first ? 1 : 0));
    expect(engine.stepResult(run)).toEqual({
      stepKey: 'guided_practice',
      correctFirstTry: 4,
      total: 5,
      missedItemIds: [first],
    });
  });

  it('is null for the review step, which is not scored', () => {
    const engine = engineFor('swar-01');
    let run = engine.start();
    run = advanceTo(engine, run, 'guided_practice', (id) => (id === 'swar.a' ? 1 : 0));
    run = finishStep(engine, run, (id) => (id === 'swar.a' ? 1 : 0));
    run = finishStep(engine, run);
    expect(run.stepKey).toBe('review');
    run = playActivity(engine, run);
    expect(engine.stepResult(run)).toBeNull();
  });
});
