import type { Category, Item } from '../content/schema';

/**
 * The quiz rules, as pure functions so they can be tested without a screen.
 *
 * - Each question shows one picture (or letter) and three word choices.
 * - A wrong tap only removes that choice; the child keeps trying.
 * - Stars come from first-try answers, so retrying is never a failure.
 */

export type Question = { target: Item; options: Item[] };

export type RoundState = {
  questions: Question[];
  index: number;
  solved: boolean;
  eliminated: string[];
  wrongThisQuestion: number;
  correctFirstTry: number;
};

export type AnswerResult = 'correct' | 'wrong' | 'ignored';

export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildQuestions(category: Category, random: () => number = Math.random): Question[] {
  if (category.items.length < 3) {
    throw new Error(`topic ${category.id} needs at least 3 items for a quiz`);
  }
  return shuffled(category.items, random).map((target) => {
    const others = shuffled(
      category.items.filter((item) => item.id !== target.id),
      random,
    ).slice(0, 2);
    return { target, options: shuffled([target, ...others], random) };
  });
}

export function startRound(category: Category, random: () => number = Math.random): RoundState {
  return {
    questions: buildQuestions(category, random),
    index: 0,
    solved: false,
    eliminated: [],
    wrongThisQuestion: 0,
    correctFirstTry: 0,
  };
}

export function currentQuestion(state: RoundState): Question | undefined {
  return state.questions[state.index];
}

export function isFinished(state: RoundState): boolean {
  return state.index >= state.questions.length;
}

/** Applies one tap. Returns the new state and what happened. */
export function answer(state: RoundState, optionId: string): { state: RoundState; result: AnswerResult } {
  const question = currentQuestion(state);
  if (!question || state.solved || state.eliminated.includes(optionId)) {
    return { state, result: 'ignored' };
  }
  if (optionId === question.target.id) {
    return {
      state: {
        ...state,
        solved: true,
        correctFirstTry: state.correctFirstTry + (state.wrongThisQuestion === 0 ? 1 : 0),
      },
      result: 'correct',
    };
  }
  return {
    state: {
      ...state,
      eliminated: [...state.eliminated, optionId],
      wrongThisQuestion: state.wrongThisQuestion + 1,
    },
    result: 'wrong',
  };
}

/** Moves on after a correct answer. Does nothing if the question is still open. */
export function nextQuestion(state: RoundState): RoundState {
  if (!state.solved) return state;
  return { ...state, index: state.index + 1, solved: false, eliminated: [], wrongThisQuestion: 0 };
}

/** 3 stars at 90% or better, 2 at 60% or better, otherwise 1. Finishing always earns a star. */
export function starsFor(correct: number, total: number): number {
  if (total <= 0) return 0;
  const ratio = correct / total;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.6) return 2;
  return 1;
}
