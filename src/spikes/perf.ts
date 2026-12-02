/** Summary of how smoothly frames were produced during a test run. */
export type FrameStats = {
  frames: number;
  avgFps: number;
  worstFrameMs: number;
  slowFramePercent: number;
};

/**
 * Turns frame-to-frame times (milliseconds) into a summary. A frame is "slow" if it took longer
 * than slowAboveMs; 20 ms is a little over the 16.7 ms budget of a 60 Hz screen.
 */
export function summarizeFrames(intervalsMs: number[], slowAboveMs = 20): FrameStats {
  if (intervalsMs.length === 0) {
    return { frames: 0, avgFps: 0, worstFrameMs: 0, slowFramePercent: 0 };
  }
  const total = intervalsMs.reduce((sum, value) => sum + value, 0);
  const slow = intervalsMs.filter((value) => value > slowAboveMs).length;
  return {
    frames: intervalsMs.length,
    avgFps: total > 0 ? (intervalsMs.length / total) * 1000 : 0,
    worstFrameMs: Math.max(...intervalsMs),
    slowFramePercent: (slow / intervalsMs.length) * 100,
  };
}
