import {
  answer,
  buildQuestions,
  isFinished,
  nextQuestion,
  starsFor,
  startRound,
} from '../../src/domain/quiz';
import { badgeFor, maxStars, recordStars, totalStars } from '../../src/domain/progress';
import { speechParts, LETTER_PAUSE_MS } from '../../src/domain/speech';
import { loadContent, findCategory } from '../../src/content/load';
import type { Category, Item } from '../../src/content/schema';

const category: Category = {
  id: 'c',
  title: 'C',
  icon: '🔤',
  items: [
    { id: 'x1', name: 'कुत्रा', emoji: '🐶' },
    { id: 'x2', name: 'मांजर', emoji: '🐱' },
    { id: 'x3', name: 'गाय', emoji: '🐄' },
    { id: 'x4', name: 'घोडा', emoji: '🐴' },
  ],
};

// Deterministic "random" so the tests always see the same order.
const fixed = () => 0.5;

describe('quiz questions', () => {
  test('every question has the answer plus two different wrong choices', () => {
    for (const q of buildQuestions(category, fixed)) {
      expect(q.options).toHaveLength(3);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(3);
      expect(q.options.some((o) => o.id === q.target.id)).toBe(true);
    }
  });

  test('a topic needs at least 3 items', () => {
    expect(() => buildQuestions({ ...category, items: category.items.slice(0, 2) }, fixed)).toThrow(
      /at least 3/,
    );
  });
});

describe('quiz rounds', () => {
  test('a first-try correct answer counts toward stars', () => {
    let state = startRound(category, fixed);
    let total = 0;
    while (!isFinished(state)) {
      const target = state.questions[state.index].target;
      const result = answer(state, target.id);
      expect(result.result).toBe('correct');
      state = nextQuestion(result.state);
      total += 1;
    }
    expect(state.correctFirstTry).toBe(total);
  });

  test('a wrong tap removes that choice and does not count', () => {
    const start = startRound(category, fixed);
    const q = start.questions[0];
    const wrong = q.options.find((o) => o.id !== q.target.id) as Item;
    const afterWrong = answer(start, wrong.id);
    expect(afterWrong.result).toBe('wrong');
    expect(afterWrong.state.eliminated).toContain(wrong.id);
    // The same wrong choice cannot be tapped again.
    expect(answer(afterWrong.state, wrong.id).result).toBe('ignored');
    // Solving it now does not give a first-try star.
    const solved = answer(afterWrong.state, q.target.id);
    expect(solved.state.correctFirstTry).toBe(0);
  });

  test('cannot move on before the question is solved', () => {
    const start = startRound(category, fixed);
    expect(nextQuestion(start)).toBe(start);
  });
});

describe('stars and badges', () => {
  test('stars follow accuracy', () => {
    expect(starsFor(9, 10)).toBe(3);
    expect(starsFor(6, 10)).toBe(2);
    expect(starsFor(1, 10)).toBe(1);
    expect(starsFor(0, 0)).toBe(0);
  });

  test('stars only ever go up', () => {
    const best = recordStars(recordStars({}, 'a', 3), 'a', 1);
    expect(best.a).toBe(3);
    expect(totalStars(best)).toBe(3);
  });

  test('badges follow the share of stars earned', () => {
    expect(maxStars(4)).toBe(12);
    expect(badgeFor({}, 4)).toBe('none');
    expect(badgeFor({ a: 3 }, 4)).toBe('bronze'); // 25%
    expect(badgeFor({ a: 3, b: 3, c: 3, d: 3 }, 4)).toBe('gold');
  });
});

describe('speech', () => {
  test('a letter with a picture is said as letter, pause, word', () => {
    const letter: Item = { id: 'l', name: 'अननस', symbol: 'अ', emoji: '🍍' };
    expect(speechParts(letter)).toEqual([{ say: 'अ' }, { pauseMs: LETTER_PAUSE_MS }, { say: 'अननस' }]);
  });

  test('a plain item is just its name', () => {
    expect(speechParts({ id: 'n', name: 'एक', symbol: '१' })).toEqual([{ say: 'एक' }]);
  });
});

describe('Marathi content', () => {
  test('the alphabet groups are present with their chart words', () => {
    const content = loadContent('mr-IN');
    const swar = findCategory(content, 'swar');
    expect(swar?.items[0]).toMatchObject({ symbol: 'अ', name: 'अननस' });
    expect(swar?.items[8]).toMatchObject({ symbol: 'ऐ', name: 'ऐरावत' });
  });
});
