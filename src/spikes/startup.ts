/**
 * When the JavaScript side of the app started, in milliseconds since the JS runtime began
 * (performance.now()). This is not the full cold-start time: it leaves out the time the
 * operating system takes to start the app process.
 */
export const timings = {
  moduleLoadedMs: performance.now(),
  firstRenderMs: 0,
};

export function markFirstRender(): void {
  if (timings.firstRenderMs === 0) timings.firstRenderMs = performance.now();
}
