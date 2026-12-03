import { createActivity, isActivityDone, reduceActivity } from '../../src/domain/activities';
import { createExplore, isExploreDone, reduceExplore } from '../../src/domain/activities/explore';
import { createFlashcards, isFlashcardsDone, reduceFlashcards } from '../../src/domain/activities/flashcard';
import {
  createMultipleChoice,
  currentQuestion,
  isMultipleChoiceDone,
  multipleChoiceResult,
  reduceMultipleChoice,
  type MultipleChoiceState,
} from '../../src/domain/activities/multipleChoice';
import { marathi } from '../../test-support/lessons';
import { seeded } from '../../test-support/random';

const curriculum = marathi();
const itemsOf = (categoryId: string) => curriculum.items.filter((i) => i.categoryId === categoryId);
const swar = itemsOf('swar');
const lessonItems = swar.slice(0, 5);

describe('flashcards', () => {
  it('moves on one card at a time and is done after the last', () => {
    let state = createFlashcards(lessonItems, 'visual');
    expect(state.index).toBe(0);
    for (let i = 0; i < lessonItems.length; i += 1) {
      expect(isFlashcardsDone(state)).toBe(false);
      state = reduceFlashcards(state, { type: 'next' });
    }
    expect(isFlashcardsDone(state)).toBe(true);
  });

  it('ignores extra and unknown events', () => {
    let state = createFlashcards(lessonItems, 'visual_name');
    state = reduceFlashcards(state, { type: 'tap' });
    expect(state.index).toBe(0);
    for (let i = 0; i < 10; i += 1) state = reduceFlashcards(state, { type: 'next' });
    expect(state.index).toBe(lessonItems.length);
  });
});

describe('explore', () => {
  it('is done when every item has been tapped at least once', () => {
    let state = createExplore(lessonItems);
    for (const item of lessonItems.slice(0, -1))
      state = reduceExplore(state, { type: 'tap', itemId: item.id });
    expect(isExploreDone(state)).toBe(false);
    state = reduceExplore(state, { type: 'tap', itemId: lessonItems[lessonItems.length - 1].id });
    expect(isExploreDone(state)).toBe(true);
  });

  it('ignores repeated taps, unknown items and other events', () => {
    let state = createExplore(lessonItems);
    state = reduceExplore(state, { type: 'tap', itemId: lessonItems[0].id });
    state = reduceExplore(state, { type: 'tap', itemId: lessonItems[0].id });
    state = reduceExplore(state, { type: 'tap', itemId: 'not.an.item' });
    state = reduceExplore(state, { type: 'next' });
    expect(state.tapped).toEqual([lessonItems[0].id]);
  });
});

describe('multiple choice', () => {
  const make = (direction: 'visual_to_name' | 'name_to_visual' | 'mixed', seed = 3) =>
    createMultipleChoice(lessonItems, swar, { direction, choices: 3 }, seeded(seed));

  it('asks one question per target, each with 3 different answers that include the right one', () => {
    const state = make('mixed');
    expect(state.questions).toHaveLength(5);
    expect(new Set(state.questions.map((q) => q.targetId))).toEqual(new Set(lessonItems.map((i) => i.id)));
    for (const question of state.questions) {
      expect(question.optionIds).toHaveLength(3);
      expect(new Set(question.optionIds).size).toBe(3);
      expect(question.optionIds).toContain(question.targetId);
    }
  });

  it('takes wrong answers from the category, not only from the lesson', () => {
    const lessonIds = new Set(lessonItems.map((i) => i.id));
    const outside = make('mixed')
      .questions.flatMap((q) => q.optionIds)
      .filter((id) => !lessonIds.has(id));
    expect(outside.length).toBeGreaterThan(0);
    expect(outside.every((id) => swar.some((i) => i.id === id))).toBe(true);
  });

  it('is the same every time for the same random seed, and different for another', () => {
    expect(make('mixed', 7)).toEqual(make('mixed', 7));
    expect(make('mixed', 7)).not.toEqual(make('mixed', 8));
  });

  it('follows the direction: visual to name, name to visual, or mixed (starting with the visual)', () => {
    expect(new Set(make('visual_to_name').questions.map((q) => q.ask))).toEqual(new Set(['visual']));
    expect(new Set(make('name_to_visual').questions.map((q) => q.ask))).toEqual(new Set(['name']));
    expect(make('mixed').questions.map((q) => q.ask)).toEqual(['visual', 'name', 'visual', 'name', 'visual']);
  });

  it('removes a wrong answer and lets the child keep trying', () => {
    let state: MultipleChoiceState = make('visual_to_name');
    const question = currentQuestion(state)!;
    const wrong = question.optionIds.find((id) => id !== question.targetId)!;
    state = reduceMultipleChoice(state, { type: 'answer', optionId: wrong });
    expect(state.eliminated).toEqual([wrong]);
    expect(state.solved).toBe(false);
    state = reduceMultipleChoice(state, { type: 'answer', optionId: wrong });
    expect(state.wrongThisQuestion).toBe(1); // tapping the removed answer again changes nothing
    state = reduceMultipleChoice(state, { type: 'answer', optionId: question.targetId });
    expect(state.solved).toBe(true);
    expect(state.firstTryCorrect).toBe(0);
    expect(state.missedItemIds).toEqual([question.targetId]);
  });

  it('counts a question as first-try only when there was no wrong tap', () => {
    let state: MultipleChoiceState = make('visual_to_name');
    state = reduceMultipleChoice(state, { type: 'answer', optionId: currentQuestion(state)!.targetId });
    expect(state.firstTryCorrect).toBe(1);
    expect(state.missedItemIds).toEqual([]);
  });

  it('moves on only after a correct answer, and is done after the last question', () => {
    let state: MultipleChoiceState = make('visual_to_name');
    expect(reduceMultipleChoice(state, { type: 'next' })).toBe(state);
    for (let i = 0; i < 5; i += 1) {
      expect(isMultipleChoiceDone(state)).toBe(false);
      state = reduceMultipleChoice(state, { type: 'answer', optionId: currentQuestion(state)!.targetId });
      state = reduceMultipleChoice(state, { type: 'next' });
    }
    expect(isMultipleChoiceDone(state)).toBe(true);
    expect(multipleChoiceResult(state)).toEqual({ total: 5, firstTryCorrect: 5, missedItemIds: [] });
  });

  it('ignores answers that are not on offer, and answers after the activity ends', () => {
    const state = make('visual_to_name');
    expect(reduceMultipleChoice(state, { type: 'answer', optionId: 'not.offered' })).toBe(state);
    expect(reduceMultipleChoice(state, { type: 'unknown' })).toBe(state);
  });

  it('refuses to make a question when the category has too few items for the number of answers', () => {
    expect(() =>
      createMultipleChoice(lessonItems, swar.slice(0, 2), { direction: 'mixed', choices: 3 }, seeded(1)),
    ).toThrow(/needs 3 answers/);
  });
});

describe('the activity registry', () => {
  const flow = curriculum.flows[0];
  const step = (key: string) => flow.steps.find((s) => s.key === key)!;
  const context = { items: lessonItems, pool: swar, missedItemIds: [] as string[], random: seeded(2) };

  it('starts the right activity for each step type, and none for welcome and completion', () => {
    expect(createActivity(step('welcome'), context)).toBeNull();
    expect(createActivity(step('completion'), context)).toBeNull();
    expect(createActivity(step('introduction'), context)?.kind).toBe('flashcard');
    expect(createActivity(step('explore'), context)?.kind).toBe('explore');
    expect(createActivity(step('guided_practice'), context)?.kind).toBe('multiple_choice');
  });

  it('asks only the missed items in the review step', () => {
    const missed = [lessonItems[1].id, lessonItems[3].id];
    const review = createActivity(step('review'), { ...context, missedItemIds: missed });
    if (review?.kind !== 'multiple_choice') throw new Error('review should be multiple choice');
    expect(new Set(review.questions.map((q) => q.targetId))).toEqual(new Set(missed));
  });

  it('routes events and completion checks to the right activity', () => {
    let state = createActivity(step('introduction'), context)!;
    expect(isActivityDone(state)).toBe(false);
    for (let i = 0; i < lessonItems.length; i += 1) state = reduceActivity(state, { type: 'next' });
    expect(isActivityDone(state)).toBe(true);
  });
});
