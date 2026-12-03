import { readCurriculum } from '../scripts/content-db/source';
import type { Curriculum, FlowTemplate } from '../src/content/curriculumSchema';
import { createLessonEngine, type LessonEngine, type LessonRun } from '../src/domain/lessonRun';
import { seeded } from './random';

let cached: Curriculum | undefined;
/** The real Marathi content, read once. */
export const marathi = (): Curriculum => (cached ??= readCurriculum('mr-IN'));

export function engineFor(lessonId: string, seed = 1, flow?: FlowTemplate): LessonEngine {
  const curriculum = marathi();
  const lesson = curriculum.lessons.find((l) => l.id === lessonId)!;
  const byId = new Map(curriculum.items.map((i) => [i.id, i]));
  return createLessonEngine({
    lessonId,
    items: lesson.itemIds.map((id) => byId.get(id)!),
    pool: curriculum.items.filter((i) => i.categoryId === lesson.categoryId),
    flow: flow ?? curriculum.flows.find((f) => f.id === lesson.flowId)!,
    random: seeded(seed),
  });
}

/** How many wrong taps to make before the right one, per target item id. */
export type Mistakes = (targetId: string) => number;
export const noMistakes: Mistakes = () => 0;

/** Plays the taps of the current step the way a child would, without moving on to the next step. */
export function playActivity(
  engine: LessonEngine,
  start: LessonRun,
  mistakes: Mistakes = noMistakes,
): LessonRun {
  let run = start;
  const { activity } = run;
  if (activity?.kind === 'flashcard') {
    for (let i = 0; i < activity.itemIds.length; i += 1) run = engine.dispatch(run, { type: 'next' });
  } else if (activity?.kind === 'explore') {
    for (const itemId of activity.itemIds) run = engine.dispatch(run, { type: 'tap', itemId });
  } else if (activity?.kind === 'multiple_choice') {
    for (let q = 0; q < activity.questions.length; q += 1) {
      const state = run.activity;
      if (state?.kind !== 'multiple_choice') throw new Error('activity changed unexpectedly');
      const question = state.questions[state.index];
      const wrong = question.optionIds
        .filter((id) => id !== question.targetId)
        .slice(0, mistakes(question.targetId));
      for (const optionId of wrong) run = engine.dispatch(run, { type: 'answer', optionId });
      run = engine.dispatch(run, { type: 'answer', optionId: question.targetId });
      run = engine.dispatch(run, { type: 'next' });
    }
  }
  return run;
}

/** Plays the current step the way a child would, then moves on. */
export function finishStep(
  engine: LessonEngine,
  start: LessonRun,
  mistakes: Mistakes = noMistakes,
): LessonRun {
  return engine.dispatch(playActivity(engine, start, mistakes), { type: 'continue' });
}

/** Plays a whole lesson. Returns the step keys visited, in order, and the finished run. */
export function playLesson(engine: LessonEngine, mistakes: Mistakes = noMistakes) {
  let run = engine.start();
  const keys = [run.stepKey];
  for (let guard = 0; run.status === 'running' && guard < 50; guard += 1) {
    run = finishStep(engine, run, mistakes);
    keys.push(run.stepKey);
  }
  return { run, keys };
}

/** Plays steps until the run is on the given step. Throws, instead of looping forever, if it never gets there. */
export function advanceTo(
  engine: LessonEngine,
  run: LessonRun,
  stepKey: string,
  mistakes: Mistakes = noMistakes,
): LessonRun {
  let current = run;
  for (let guard = 0; current.stepKey !== stepKey; guard += 1) {
    if (current.status === 'completed' || guard > 20)
      throw new Error(`the lesson never reached step ${stepKey}`);
    current = finishStep(engine, current, mistakes);
  }
  return current;
}
