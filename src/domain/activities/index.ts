import type { FlowStep, LearningItem } from '../../content/curriculumSchema';
import { createExplore, isExploreDone, reduceExplore, type ExploreEvent, type ExploreState } from './explore';
import {
  createFlashcards,
  isFlashcardsDone,
  reduceFlashcards,
  type FlashcardEvent,
  type FlashcardState,
} from './flashcard';
import {
  createMultipleChoice,
  isMultipleChoiceDone,
  reduceMultipleChoice,
  type MultipleChoiceEvent,
  type MultipleChoiceState,
} from './multipleChoice';

/**
 * The activities a lesson step can run. Every one is playable in silence.
 *
 * To add an activity: write its module (state, events, create, reduce, isDone), add it to the two
 * unions below, add its entry to MODULES and CREATORS, and add its variant to the flow-step schema in
 * src/content/curriculumSchema.ts. Nothing else needs to change.
 */
export type ActivityState = FlashcardState | ExploreState | MultipleChoiceState;
export type ActivityEvent = FlashcardEvent | ExploreEvent | MultipleChoiceEvent;

type Module<S extends ActivityState> = {
  reduce(state: S, event: ActivityEvent): S;
  isDone(state: S): boolean;
};
type Modules = { [K in ActivityState['kind']]: Module<Extract<ActivityState, { kind: K }>> };

const MODULES: Modules = {
  flashcard: { reduce: reduceFlashcards, isDone: isFlashcardsDone },
  explore: { reduce: reduceExplore, isDone: isExploreDone },
  multiple_choice: { reduce: reduceMultipleChoice, isDone: isMultipleChoiceDone },
};

export function reduceActivity(state: ActivityState, event: ActivityEvent): ActivityState {
  return (MODULES[state.kind] as Module<ActivityState>).reduce(state, event);
}

export function isActivityDone(state: ActivityState): boolean {
  return (MODULES[state.kind] as Module<ActivityState>).isDone(state);
}

/** What a step needs to start its activity. */
export type ActivityContext = {
  /** The lesson's items, in lesson order. */
  items: readonly LearningItem[];
  /** Everything in the lesson's category: where wrong answers are taken from. */
  pool: readonly LearningItem[];
  /** Items the child has got wrong so far in this lesson. */
  missedItemIds: readonly string[];
  random: () => number;
};

/** The activity a step starts with, or null for a step with none (welcome, completion). */
export function createActivity(step: FlowStep, context: ActivityContext): ActivityState | null {
  switch (step.type) {
    case 'present':
      return createFlashcards(context.items, step.params.show);
    case 'explore':
      return createExplore(context.items);
    case 'practice':
      return createMultipleChoice(context.items, context.pool, step.params, context.random);
    case 'review': {
      const missed = context.items.filter((item) => context.missedItemIds.includes(item.id));
      return createMultipleChoice(missed, context.pool, step.params, context.random);
    }
    case 'welcome':
    case 'completion':
      return null;
    default: {
      const unknown: never = step;
      throw new Error(`unknown step ${JSON.stringify(unknown)}`);
    }
  }
}

export type {
  ExploreEvent,
  ExploreState,
  FlashcardEvent,
  FlashcardState,
  MultipleChoiceEvent,
  MultipleChoiceState,
};
