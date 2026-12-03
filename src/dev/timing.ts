import { SPIKES_ENABLED } from './spikes/enabled';

/**
 * Developer-only timing of the three things a child waits for. It does nothing in a normal build
 * (the calls stay in the screens, but return at once), and the panel that shows the numbers
 * (`spikes/TimingCheck.tsx`) is part of the developer tools only.
 *
 * Budgets agreed with the product owner (Milestone 3, C4):
 *   first screen            under 1000 ms  (app code loaded -> the child's home shown)
 *   Learn tap -> lessons    under  500 ms  (the lesson list drawn with its lessons)
 *   lesson tap -> step one  under  500 ms  (the first step of the lesson drawn)
 */
export const BUDGET_MS = { firstScreen: 1000, learnToList: 500, lessonOpen: 500 } as const;

export type Flow = 'learnToList' | 'lessonOpen';

const startedAt: Partial<Record<Flow, number>> = {};
export const samples: Record<Flow, number[]> = { learnToList: [], lessonOpen: [] };

/** Call when the child taps. A second tap before the first finished simply restarts the clock. */
export function startTiming(flow: Flow): void {
  if (!SPIKES_ENABLED) return;
  startedAt[flow] = performance.now();
}

/** Call once the result is on screen. Ignored if no tap started the clock (for example a screen opened by Back). */
export function endTiming(flow: Flow): void {
  if (!SPIKES_ENABLED) return;
  const started = startedAt[flow];
  if (started === undefined) return;
  delete startedAt[flow];
  samples[flow].push(Math.round(performance.now() - started));
}

/** Like `endTiming`, but waits until the next frame has been drawn, so the number includes the drawing. */
export function endTimingAfterPaint(flow: Flow): void {
  if (!SPIKES_ENABLED) return;
  requestAnimationFrame(() => requestAnimationFrame(() => endTiming(flow)));
}

export const withinBudget = (ms: number, budget: number): boolean => ms < budget;
