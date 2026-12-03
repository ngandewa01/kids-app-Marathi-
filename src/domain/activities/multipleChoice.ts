import type { LearningItem, MultipleChoiceParams } from '../../content/curriculumSchema';
import { shuffled } from '../quiz';

/**
 * Multiple choice, playable in silence.
 *
 *  - One question per target item, in random order.
 *  - Each question shows a prompt and `choices` answers; the answers are other items of the same category.
 *  - `ask: 'visual'` shows the item's visual and the child picks its name; `ask: 'name'` shows the
 *    name and the child picks the visual. 'mixed' alternates, starting with the visual.
 *  - A wrong tap removes that answer and the child keeps trying: nothing is ever a failure.
 *  - A question counts as correct "first try" only if there was no wrong tap before the right one.
 *  - Items the child got wrong at least once are listed as missed, for the review step.
 */
export type Question = { targetId: string; ask: 'visual' | 'name'; optionIds: string[] };

export type MultipleChoiceState = {
  kind: 'multiple_choice';
  questions: Question[];
  index: number;
  solved: boolean;
  eliminated: string[];
  wrongThisQuestion: number;
  firstTryCorrect: number;
  missedItemIds: string[];
};

export type MultipleChoiceEvent = { type: 'answer'; optionId: string } | { type: 'next' };

export type MultipleChoiceResult = { total: number; firstTryCorrect: number; missedItemIds: string[] };

export function createMultipleChoice(
  targets: readonly LearningItem[],
  pool: readonly LearningItem[],
  params: MultipleChoiceParams,
  random: () => number,
): MultipleChoiceState {
  if (pool.length < params.choices) {
    throw new Error(`a question needs ${params.choices} answers but only ${pool.length} items are available`);
  }
  const questions = shuffled(targets, random).map((target, index): Question => {
    const others = shuffled(
      pool.filter((item) => item.id !== target.id),
      random,
    ).slice(0, params.choices - 1);
    const ask =
      params.direction === 'mixed'
        ? index % 2 === 0
          ? 'visual'
          : 'name'
        : params.direction === 'visual_to_name'
          ? 'visual'
          : 'name';
    return {
      targetId: target.id,
      ask,
      optionIds: shuffled([target, ...others], random).map((item) => item.id),
    };
  });
  return {
    kind: 'multiple_choice',
    questions,
    index: 0,
    solved: false,
    eliminated: [],
    wrongThisQuestion: 0,
    firstTryCorrect: 0,
    missedItemIds: [],
  };
}

export const currentQuestion = (state: MultipleChoiceState): Question | undefined =>
  state.questions[state.index];

export function reduceMultipleChoice(
  state: MultipleChoiceState,
  event: { type: string; optionId?: string },
): MultipleChoiceState {
  const question = currentQuestion(state);
  if (!question) return state;

  if (event.type === 'next') {
    if (!state.solved) return state;
    return { ...state, index: state.index + 1, solved: false, eliminated: [], wrongThisQuestion: 0 };
  }

  if (event.type === 'answer' && event.optionId) {
    const { optionId } = event;
    if (state.solved || state.eliminated.includes(optionId) || !question.optionIds.includes(optionId))
      return state;
    if (optionId === question.targetId) {
      return {
        ...state,
        solved: true,
        firstTryCorrect: state.firstTryCorrect + (state.wrongThisQuestion === 0 ? 1 : 0),
      };
    }
    return {
      ...state,
      eliminated: [...state.eliminated, optionId],
      wrongThisQuestion: state.wrongThisQuestion + 1,
      missedItemIds: state.missedItemIds.includes(question.targetId)
        ? state.missedItemIds
        : [...state.missedItemIds, question.targetId],
    };
  }
  return state;
}

export const isMultipleChoiceDone = (state: MultipleChoiceState) => state.index >= state.questions.length;

export const multipleChoiceResult = (state: MultipleChoiceState): MultipleChoiceResult => ({
  total: state.questions.length,
  firstTryCorrect: state.firstTryCorrect,
  missedItemIds: state.missedItemIds,
});
