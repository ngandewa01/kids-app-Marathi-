import type { LessonRun } from '../../domain/lessonRun';
import type { LessonAudioView } from './useLessonAudio';

const NOTHING: LessonAudioView = { key: '', step: null, answers: null };

/**
 * What the lesson screen shows, reduced to what the audio code needs. Pure and read-only: it looks at the lesson's own
 * state and returns a new small object; it never changes the run (INV-1).
 */
export function audioViewOf(input: {
  phase: string;
  run: LessonRun | null;
  stepTypes: ReadonlyMap<string, string>;
  lessonId: string | undefined;
  bestStars: number;
}): LessonAudioView {
  const { phase, run, stepTypes, lessonId, bestStars } = input;
  if (phase === 'summary')
    return { key: 'summary', step: { type: 'completion', stars: bestStars }, answers: null };
  if (phase !== 'playing' || !run || !lessonId) return NOTHING;

  const type = stepTypes.get(run.stepKey);
  const activity = run.activity;
  if (run.status === 'completed' || type === 'completion')
    return { key: `${run.stepKey}`, step: { type: 'completion', stars: run.stars ?? 0 }, answers: null };
  if (type === 'welcome') return { key: run.stepKey, step: { type: 'welcome', lessonId }, answers: null };
  if (type === 'present' && activity?.kind === 'flashcard') {
    const index = Math.min(activity.index, activity.itemIds.length - 1);
    return {
      key: `${run.stepKey}:${index}`,
      step: { type: 'present', itemId: activity.itemIds[index] },
      answers: null,
    };
  }
  if (type === 'explore' && activity?.kind === 'explore')
    return { key: run.stepKey, step: { type: 'explore' }, answers: null };
  if ((type === 'practice' || type === 'review') && activity?.kind === 'multiple_choice') {
    const question = activity.questions[activity.index];
    if (!question) return NOTHING;
    const key = `${run.stepKey}:${activity.index}`;
    return {
      key,
      step: {
        type: 'question',
        ask: question.ask,
        targetId: question.targetId,
        firstOfReview: type === 'review' && activity.index === 0,
      },
      answers: {
        questionKey: key,
        targetId: question.targetId,
        eliminated: activity.eliminated,
        solved: activity.solved,
      },
    };
  }
  return NOTHING;
}
