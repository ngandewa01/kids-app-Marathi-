import type { LearningItem } from '../../content/curriculumSchema';

/**
 * Flashcards: the child looks at one item at a time and moves on. Silent and unscored.
 * `show` says what is on the card: just the visual, or the visual with its name.
 */
export type FlashcardState = {
  kind: 'flashcard';
  itemIds: string[];
  /** The card being looked at. Equal to itemIds.length once the last card has been passed. */
  index: number;
  show: 'visual' | 'visual_name';
};
export type FlashcardEvent = { type: 'next' };

export function createFlashcards(
  items: readonly LearningItem[],
  show: FlashcardState['show'],
): FlashcardState {
  return { kind: 'flashcard', itemIds: items.map((item) => item.id), index: 0, show };
}

export function reduceFlashcards(state: FlashcardState, event: { type: string }): FlashcardState {
  if (event.type !== 'next' || isFlashcardsDone(state)) return state;
  return { ...state, index: state.index + 1 };
}

export const isFlashcardsDone = (state: FlashcardState) => state.index >= state.itemIds.length;
