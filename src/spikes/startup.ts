/**
 * Times from the JavaScript side of the app. performance.now() on Android counts from when the
 * phone started, not from when the app started, so only the gap between two readings means
 * anything. This is the time from the app's code loading to the first screen being drawn. It is
 * not the full cold-start time, which also includes the operating system starting the app
 * (measure that from outside with: adb shell am start -W <package>/.MainActivity).
 */
export const timings = {
  moduleLoadedMs: performance.now(),
  firstRenderMs: 0,
};

export function markFirstRender(): void {
  if (timings.firstRenderMs === 0) timings.firstRenderMs = performance.now();
}

/** Milliseconds from the code loading to the first screen, or null before the first render. */
export function loadToFirstRenderMs(): number | null {
  return timings.firstRenderMs === 0 ? null : Math.round(timings.firstRenderMs - timings.moduleLoadedMs);
}
