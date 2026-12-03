import type { FlowTemplate } from '../../src/content/curriculumSchema';
import type { ResumePoint } from '../../src/domain/lessonRun';
import {
  advanceTo,
  engineFor,
  finishStep,
  marathi,
  noMistakes,
  playLesson,
} from '../../test-support/lessons';

const ALL = [
  'welcome',
  'introduction',
  'look_listen',
  'explore',
  'guided_practice',
  'independent_practice',
  'completion',
];

describe('a lesson played without mistakes', () => {
  it('runs the eight-step flow in order, skipping review, for a 5-item lesson', () => {
    const { run, keys } = playLesson(engineFor('numbers-01'));
    expect(keys).toEqual(ALL);
    expect(run.status).toBe('completed');
    expect(run.stars).toBe(3);
    expect(run.scored).toEqual({ correctFirstTry: 10, total: 10 });
    expect(run.missedItemIds).toEqual([]);
  });

  it('skips mixed practice in a 4-item lesson and the explore grid as well in a 3-item lesson', () => {
    expect(playLesson(engineFor('vyanjan-01')).keys).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'explore',
      'guided_practice',
      'completion',
    ]);
    expect(playLesson(engineFor('fruits-02')).keys).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'guided_practice',
      'completion',
    ]);
  });
});

describe('a lesson played with mistakes', () => {
  it('adds a review step that asks only the items that were missed', () => {
    const engine = engineFor('swar-01');
    const missed = marathi()
      .lessons.find((l) => l.id === 'swar-01')!
      .itemIds.slice(0, 2);
    const mistakes = (id: string) => (missed.includes(id) ? 1 : 0);

    let run = engine.start();
    // up to and including guided practice (the first practice step)
    run = advanceTo(engine, run, 'independent_practice', mistakes);
    // finish the independent practice without mistakes: the guided mistakes are still remembered
    run = finishStep(engine, run, noMistakes);
    expect(run.stepKey).toBe('review');
    if (run.activity?.kind !== 'multiple_choice') throw new Error('review is multiple choice');
    expect(new Set(run.activity.questions.map((q) => q.targetId))).toEqual(new Set(missed));

    run = finishStep(engine, run, noMistakes);
    expect(run.stepKey).toBe('completion');
    expect(run.status).toBe('completed');
  });

  it('gives stars from first-try answers in the practice steps only (the review is not scored)', () => {
    const engine = engineFor('numbers-01');
    const ids = marathi().lessons.find((l) => l.id === 'numbers-01')!.itemIds;
    // a mistake on one item in each practice step: 8 of 10 first try is 80%, so two stars
    const twice = playLesson(engine, (id) => (id === ids[0] ? 1 : 0));
    expect(twice.run.scored).toEqual({ correctFirstTry: 8, total: 10 });
    expect(twice.run.stars).toBe(2);
    expect(twice.keys).toContain('review');
    // a mistake on every question still finishes the lesson, with one star
    const allWrong = playLesson(engine, () => 1);
    expect(allWrong.run.scored.correctFirstTry).toBe(0);
    expect(allWrong.run.stars).toBe(1);
    expect(allWrong.run.status).toBe('completed');
  });
});

describe('moving on', () => {
  it('lets the child continue from welcome, but not before a step is finished', () => {
    const engine = engineFor('swar-01');
    let run = engine.start();
    expect(run.stepKey).toBe('welcome');
    expect(engine.canContinue(run)).toBe(true);
    run = engine.dispatch(run, { type: 'continue' });
    expect(run.stepKey).toBe('introduction');
    expect(engine.canContinue(run)).toBe(false);
    expect(engine.dispatch(run, { type: 'continue' })).toBe(run);
  });

  it('does not continue from a question that has not been answered', () => {
    const engine = engineFor('swar-01');
    let run = engine.start();
    run = advanceTo(engine, run, 'guided_practice');
    expect(engine.canContinue(run)).toBe(false);
    expect(engine.dispatch(run, { type: 'continue' })).toBe(run);
  });

  it('ignores everything once the lesson is complete', () => {
    const engine = engineFor('swar-01');
    const { run } = playLesson(engine);
    expect(engine.dispatch(run, { type: 'continue' })).toBe(run);
    expect(engine.dispatch(run, { type: 'next' })).toBe(run);
    expect(engine.canContinue(run)).toBe(false);
  });

  it('ignores activity events on steps that have no activity', () => {
    const engine = engineFor('swar-01');
    const run = engine.start();
    expect(engine.dispatch(run, { type: 'next' })).toBe(run);
  });
});

describe('resuming by step key', () => {
  const ids = marathi().lessons.find((l) => l.id === 'numbers-01')!.itemIds;

  it('starts at the saved step with what had been learned before it', () => {
    const engine = engineFor('numbers-01');
    const point: ResumePoint = {
      stepKey: 'independent_practice',
      missedItemIds: [ids[0]],
      scored: { correctFirstTry: 4, total: 5 },
    };
    let run = engine.resume(point);
    expect(run.stepKey).toBe('independent_practice');
    expect(run.scored).toEqual(point.scored);
    run = finishStep(engine, run);
    expect(run.stepKey).toBe('review'); // the remembered mistake brings the review back
    run = finishStep(engine, run);
    expect(run.status).toBe('completed');
    expect(run.scored).toEqual({ correctFirstTry: 9, total: 10 });
  });

  it('starts from the beginning when the saved step no longer exists', () => {
    const run = engineFor('numbers-01').resume({
      stepKey: 'a_step_that_was_removed',
      missedItemIds: [],
      scored: { correctFirstTry: 0, total: 0 },
    });
    expect(run.stepKey).toBe('welcome');
  });

  it('moves past a saved step that is skipped for this lesson (review with no mistakes)', () => {
    const run = engineFor('numbers-01').resume({
      stepKey: 'review',
      missedItemIds: [],
      scored: { correctFirstTry: 10, total: 10 },
    });
    expect(run.stepKey).toBe('completion');
    expect(run.status).toBe('completed');
  });

  it('drops missed items that are not in the lesson', () => {
    const run = engineFor('numbers-01').resume({
      stepKey: 'guided_practice',
      missedItemIds: [ids[0], 'item.that.was.removed'],
      scored: { correctFirstTry: 0, total: 0 },
    });
    expect(run.missedItemIds).toEqual([ids[0]]);
  });

  it('describes where to resume as the start of the current step, and does not change within it', () => {
    const engine = engineFor('numbers-01');
    let run = engine.start();
    run = advanceTo(engine, run, 'guided_practice');
    const before = engine.resumePoint(run);
    expect(before).toEqual({
      stepKey: 'guided_practice',
      missedItemIds: [],
      scored: { correctFirstTry: 0, total: 0 },
    });
    if (run.activity?.kind !== 'multiple_choice') throw new Error('expected multiple choice');
    const question = run.activity.questions[0];
    const wrong = question.optionIds.find((id) => id !== question.targetId)!;
    run = engine.dispatch(run, { type: 'answer', optionId: wrong });
    expect(engine.resumePoint(run)).toEqual(before);
  });

  it('keeps a run and a resume point plain data that survives being saved as text', () => {
    const engine = engineFor('numbers-01');
    const run = finishStep(engine, engine.start());
    expect(JSON.parse(JSON.stringify(run))).toEqual(run);
    const point = engine.resumePoint(run);
    expect(JSON.parse(JSON.stringify(point))).toEqual(point);
  });
});

describe('the flow is configuration, not code', () => {
  it('follows a different template without any change to the engine', () => {
    const base = marathi().flows[0];
    const short: FlowTemplate = {
      ...base,
      id: 'short',
      steps: base.steps.filter((s) => ['welcome', 'guided_practice', 'completion'].includes(s.key)),
    };
    expect(playLesson(engineFor('swar-01', 1, short)).keys).toEqual([
      'welcome',
      'guided_practice',
      'completion',
    ]);
  });

  it('follows a reordered template', () => {
    const base = marathi().flows[0];
    const byKey = (k: string) => base.steps.find((s) => s.key === k)!;
    const reordered: FlowTemplate = {
      ...base,
      id: 'reordered',
      steps: [byKey('welcome'), byKey('guided_practice'), byKey('introduction'), byKey('completion')],
    };
    expect(playLesson(engineFor('swar-01', 1, reordered)).keys).toEqual([
      'welcome',
      'guided_practice',
      'introduction',
      'completion',
    ]);
  });
});
