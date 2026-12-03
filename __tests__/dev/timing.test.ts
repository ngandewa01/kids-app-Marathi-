/** The developer timing records only when developer tools are on, and measures a tap to the drawn screen. */

type Timing = typeof import('../../src/dev/timing');

function load(enabled: boolean): Timing {
  const previous = process.env.EXPO_PUBLIC_ENABLE_SPIKES;
  process.env.EXPO_PUBLIC_ENABLE_SPIKES = enabled ? '1' : '0';
  let loaded!: Timing;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('../../src/dev/timing');
  });
  if (previous === undefined) delete process.env.EXPO_PUBLIC_ENABLE_SPIKES;
  else process.env.EXPO_PUBLIC_ENABLE_SPIKES = previous;
  return loaded;
}

describe('developer timing', () => {
  let now = 1000;
  beforeEach(() => {
    now = 1000;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  it('does nothing in a normal build', () => {
    const t = load(false);
    t.startTiming('learnToList');
    now = 1700;
    t.endTiming('learnToList');
    expect(t.samples.learnToList).toEqual([]);
  });

  it('records the time from the tap to the end', () => {
    const t = load(true);
    t.startTiming('lessonOpen');
    now = 1432;
    t.endTiming('lessonOpen');
    expect(t.samples.lessonOpen).toEqual([432]);
    expect(t.samples.learnToList).toEqual([]);
  });

  it('ignores an end that no tap started (a screen reached with Back) and counts each tap once', () => {
    const t = load(true);
    t.endTiming('learnToList');
    t.startTiming('learnToList');
    now = 1100;
    t.endTiming('learnToList');
    t.endTiming('learnToList');
    expect(t.samples.learnToList).toEqual([100]);
  });

  it('restarts the clock when the child taps again before the first finished', () => {
    const t = load(true);
    t.startTiming('learnToList');
    now = 1300;
    t.startTiming('learnToList');
    now = 1400;
    t.endTiming('learnToList');
    expect(t.samples.learnToList).toEqual([100]);
  });

  it('measures until after the next two frames have been drawn', () => {
    const frames: (() => void)[] = [];
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(() => cb(0));
      return frames.length;
    });
    const t = load(true);
    t.startTiming('learnToList');
    t.endTimingAfterPaint('learnToList');
    now = 1050;
    frames.shift()?.();
    expect(t.samples.learnToList).toEqual([]);
    now = 1066;
    frames.shift()?.();
    expect(t.samples.learnToList).toEqual([66]);
  });

  it('holds the budgets the owner agreed', () => {
    const t = load(false);
    expect(t.BUDGET_MS).toEqual({ firstScreen: 1000, learnToList: 500, lessonOpen: 500 });
    expect(t.withinBudget(499, 500)).toBe(true);
    expect(t.withinBudget(500, 500)).toBe(false);
  });
});
