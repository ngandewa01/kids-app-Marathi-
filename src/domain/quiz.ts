/**
 * Small pure helpers shared by the lesson activities.
 *
 * - `shuffled` puts a list in a random order (the random source is injected so tests are repeatable).
 * - `starsFor` turns first-try answers into stars.
 */

export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 3 stars at 90% or better, 2 at 60% or better, otherwise 1. Finishing always earns a star. */
export function starsFor(correct: number, total: number): number {
  if (total <= 0) return 0;
  const ratio = correct / total;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.6) return 2;
  return 1;
}
