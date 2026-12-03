/**
 * Pure helpers for the A3 developer panel (developer tools only). They summarise what the audio manager reported while
 * the owner plays real lessons with developer tones standing in for the 28 pilot clips, using the thresholds approved for
 * the pilot evaluation (docs/MILESTONE_4_A3_PLAN.md section 6.4). With tones the NUMBERS say nothing about real voices:
 * they only prove the measurement works. The real evaluation happens with the approved recordings.
 */

export type Timing = { assetIds: string[]; totalMs: number; completed: boolean };

/** Initial thresholds approved by the owner (2026-12-03). They never justify rushing or clipping a recording. */
export const THRESHOLDS = { medianMs: 3500, maxMs: 5000 } as const;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

export type TimingSummary = {
  sequences: number;
  completed: number;
  cutShort: number;
  medianMs: number | null;
  maxMs: number | null;
  overMax: number;
  withinThresholds: boolean | null;
  /** How many times the same reaction line was heard twice in a row (the approved rule: never). */
  repeatedReactions: number;
  /** How many times each Gajju reaction was heard. */
  reactionCounts: Record<string, number>;
};

/** Only completed answer sequences (a word and a reaction) are measured; a sequence the child cut short is counted separately. */
export function summariseTimings(events: readonly Timing[]): TimingSummary {
  const reactionOf = (e: Timing) =>
    e.assetIds.find((id) => id.includes('.gajju.reaction.correct.') || id.includes('.gajju.reaction.retry.'));
  const answers = events.filter((e) => reactionOf(e) !== undefined);
  const completed = answers.filter((e) => e.completed);
  const totals = completed.map((e) => e.totalMs);
  const reactionCounts: Record<string, number> = {};
  let repeated = 0;
  let previous: string | undefined;
  for (const e of answers.filter((a) => a.completed)) {
    const r = reactionOf(e)!;
    reactionCounts[r] = (reactionCounts[r] ?? 0) + 1;
    if (r === previous) repeated += 1;
    previous = r;
  }
  const medianMs = totals.length ? median(totals) : null;
  const maxMs = totals.length ? Math.max(...totals) : null;
  const overMax = totals.filter((t) => t > THRESHOLDS.maxMs).length;
  return {
    sequences: answers.length,
    completed: completed.length,
    cutShort: answers.length - completed.length,
    medianMs,
    maxMs,
    overMax,
    withinThresholds: medianMs === null ? null : medianMs <= THRESHOLDS.medianMs && overMax === 0,
    repeatedReactions: repeated,
    reactionCounts,
  };
}

export function describeSummary(s: TimingSummary): string[] {
  const ms = (v: number | null) => (v === null ? 'none yet' : `${v} ms`);
  return [
    `Answer sequences heard: ${s.sequences} (${s.completed} to the end, ${s.cutShort} cut short by the next tap)`,
    `Median ${ms(s.medianMs)} (threshold ${THRESHOLDS.medianMs} ms); longest ${ms(s.maxMs)} (threshold ${THRESHOLDS.maxMs} ms); over the maximum: ${s.overMax}`,
    `Thresholds ${s.withinThresholds === null ? 'not measured yet' : s.withinThresholds ? 'met' : 'NOT met'} (with tones: the numbers only prove the measurement works)`,
    `The same reaction twice in a row: ${s.repeatedReactions} (must be 0)`,
    `Reactions heard: ${
      Object.entries(s.reactionCounts)
        .map(([k, v]) => `${k.split('reaction.')[1]} x${v}`)
        .join(', ') || 'none'
    }`,
  ];
}
