/**
 * The choice of Gajju's variant. DETERMINISTIC (no randomness, so it can be tested): for each kind the next variant is
 * the next one in the fixed order after the last used, skipping any that are not available, and never the same as the one
 * just used when there is a choice. With one variant available that one repeats. State lives in the object, one per
 * lesson session.
 */
export function createReactionRotator(order: Record<'correct' | 'retry', readonly string[]>) {
  const last: Record<'correct' | 'retry', string | null> = { correct: null, retry: null };
  return {
    pick(kind: 'correct' | 'retry', available: readonly string[]): string | null {
      const all = order[kind];
      const usable = all.filter((v) => available.includes(v));
      if (usable.length === 0) return null;
      const previous = last[kind];
      const from = previous === null ? 0 : all.indexOf(previous) + 1;
      let chosen = usable[0];
      for (let step = 0; step < all.length; step++) {
        const candidate = all[(from + step) % all.length];
        if (usable.includes(candidate) && (usable.length === 1 || candidate !== previous)) {
          chosen = candidate;
          break;
        }
      }
      last[kind] = chosen;
      return chosen;
    },
    /** Forgets the history (a new lesson session). */
    reset() {
      last.correct = null;
      last.retry = null;
    },
  };
}
export type ReactionRotator = ReturnType<typeof createReactionRotator>;
