import { summarizeFrames } from '../../src/dev/spikes/perf';

describe('summarizeFrames', () => {
  test('an empty run gives zeros', () => {
    expect(summarizeFrames([])).toEqual({ frames: 0, avgFps: 0, worstFrameMs: 0, slowFramePercent: 0 });
  });

  test('a steady 60 fps run has no slow frames', () => {
    const stats = summarizeFrames(Array(60).fill(1000 / 60));
    expect(stats.avgFps).toBeCloseTo(60, 0);
    expect(stats.slowFramePercent).toBe(0);
    expect(stats.worstFrameMs).toBeCloseTo(16.67, 1);
  });

  test('slow frames are counted against the threshold', () => {
    const stats = summarizeFrames([16, 16, 50, 16], 20);
    expect(stats.frames).toBe(4);
    expect(stats.slowFramePercent).toBe(25);
    expect(stats.worstFrameMs).toBe(50);
  });
});
