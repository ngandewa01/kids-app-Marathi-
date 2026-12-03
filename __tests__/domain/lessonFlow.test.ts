import type { FlowTemplate } from '../../src/content/curriculumSchema';
import { conditionHolds, nextRunnableIndex, resolveFlow } from '../../src/domain/lessonFlow';
import { marathi } from '../../test-support/lessons';

const standard = (): FlowTemplate => marathi().flows.find((f) => f.id === 'standard')!;
const keys = (count: number) => resolveFlow(standard(), count).map((s) => s.key);

describe('the standard eight-step flow', () => {
  it('has the approved eight steps, in order, with stable keys', () => {
    expect(standard().steps.map((s) => s.key)).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'explore',
      'guided_practice',
      'independent_practice',
      'review',
      'completion',
    ]);
  });

  it('keeps every step for a lesson of 5 or 6 items', () => {
    expect(keys(5)).toHaveLength(8);
    expect(keys(6)).toHaveLength(8);
  });

  it('leaves out mixed practice for a lesson of 4 items', () => {
    expect(keys(4)).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'explore',
      'guided_practice',
      'review',
      'completion',
    ]);
  });

  it('leaves out the explore grid and mixed practice for a lesson of 3 items', () => {
    expect(keys(3)).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'guided_practice',
      'review',
      'completion',
    ]);
  });

  it('always keeps the first and last steps, whatever the size', () => {
    for (const count of [3, 4, 5, 6]) {
      const resolved = keys(count);
      expect(resolved[0]).toBe('welcome');
      expect(resolved[resolved.length - 1]).toBe('completion');
    }
  });
});

describe('skip conditions', () => {
  it('evaluates the closed list of conditions', () => {
    expect(conditionHolds('always', { mistakes: 0 })).toBe(true);
    expect(conditionHolds('has_mistakes', { mistakes: 0 })).toBe(false);
    expect(conditionHolds('has_mistakes', { mistakes: 2 })).toBe(true);
  });

  it('skips the review step when there were no mistakes, and runs it when there were', () => {
    const steps = resolveFlow(standard(), 5);
    const afterIndependent = steps.findIndex((s) => s.key === 'independent_practice') + 1;
    expect(steps[nextRunnableIndex(steps, afterIndependent, { mistakes: 0 })].key).toBe('completion');
    expect(steps[nextRunnableIndex(steps, afterIndependent, { mistakes: 1 })].key).toBe('review');
  });

  it('returns -1 when nothing at or after the index should run', () => {
    const steps = resolveFlow(standard(), 5);
    expect(nextRunnableIndex(steps, steps.length, { mistakes: 0 })).toBe(-1);
  });
});
