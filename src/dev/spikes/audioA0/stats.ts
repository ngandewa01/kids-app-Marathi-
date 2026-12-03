/** Plain statistics for the A0 latency numbers. Developer tools only. */

export type Summary = { n: number; median: number; p95: number; worst: number; mean: number };

const round = (value: number) => Math.round(value * 10) / 10;

/** The value at a fraction of the sorted list (nearest-rank, so p95 of 20 numbers is the 19th). */
function percentile(sorted: readonly number[], fraction: number): number {
  const rank = Math.max(1, Math.ceil(fraction * sorted.length));
  return sorted[rank - 1];
}

export function summarize(values: readonly number[]): Summary | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const median =
    sorted.length % 2 === 1 ? sorted[Math.floor(middle)] : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    n: sorted.length,
    median: round(median),
    p95: round(percentile(sorted, 0.95)),
    worst: round(sorted[sorted.length - 1]),
    mean: round(sorted.reduce((sum, v) => sum + v, 0) / sorted.length),
  };
}

/** One line for a screen or a report. */
export function describe(summary: Summary | null): string {
  return summary
    ? `n=${summary.n} median ${summary.median} ms, p95 ${summary.p95} ms, worst ${summary.worst} ms`
    : 'no data';
}

/** Compares the first and last `window` values: the T15 test wants the last within 20% of the first. */
export function drift(values: readonly number[], window = 50) {
  if (values.length < window * 2) return null;
  const first = summarize(values.slice(0, window))!;
  const last = summarize(values.slice(-window))!;
  const ratio = first.median === 0 ? 1 : last.median / first.median;
  return { first, last, ratio: Math.round(ratio * 100) / 100, within20Percent: ratio <= 1.2 };
}
