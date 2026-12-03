import { shuffled, starsFor } from '../../src/domain/quiz';
import { badgeFor, maxStars, recordStars, totalStars } from '../../src/domain/progress';

describe('shuffled', () => {
  test('keeps every element, in a new array', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffled(input, () => 0.3);
    expect([...out].sort()).toEqual(input);
    expect(out).not.toBe(input);
  });

  test('is repeatable with the same random source and leaves the input alone', () => {
    const input = ['a', 'b', 'c', 'd'];
    expect(shuffled(input, () => 0.5)).toEqual(shuffled(input, () => 0.5));
    expect(input).toEqual(['a', 'b', 'c', 'd']);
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
