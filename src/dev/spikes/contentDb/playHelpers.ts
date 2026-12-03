import type { LessonEngine, LessonRun } from '../../../domain/lessonRun';

/** Plays the taps of the current step like a child would (optionally with wrong taps), without moving on. */
export function playTaps(
  engine: LessonEngine,
  start: LessonRun,
  wrongFor: (targetId: string) => number,
): LessonRun {
  let run = start;
  const activity = run.activity;
  if (activity?.kind === 'flashcard') {
    for (let i = 0; i < activity.itemIds.length; i += 1) run = engine.dispatch(run, { type: 'next' });
  } else if (activity?.kind === 'explore') {
    for (const itemId of activity.itemIds) run = engine.dispatch(run, { type: 'tap', itemId });
  } else if (activity?.kind === 'multiple_choice') {
    for (let q = 0; q < activity.questions.length; q += 1) {
      const state = run.activity;
      if (state?.kind !== 'multiple_choice') break;
      const question = state.questions[state.index];
      const wrong = question.optionIds
        .filter((id) => id !== question.targetId)
        .slice(0, wrongFor(question.targetId));
      for (const optionId of wrong) run = engine.dispatch(run, { type: 'answer', optionId });
      run = engine.dispatch(run, { type: 'answer', optionId: question.targetId });
      run = engine.dispatch(run, { type: 'next' });
    }
  }
  return run;
}
