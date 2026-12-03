import { describe, summarize } from './stats';
import { formatTime, type LogEntry } from './eventLog';

/** Recorded outcomes and measurements for the A0 report. Module level, so they survive leaving the panel. Developer tools only. */

export type Verdict = 'PASS' | 'FAIL';
export type TestRun = {
  test: string;
  strategy: string;
  condition: string;
  repeat: number;
  verdict: Verdict;
  /** Sound nobody asked for, counted during the run. Any value above 0 makes a no-resume test fail. */
  unrequested: number;
  note: string;
};

/** What the panel is currently set to; read by the guard's callbacks (module level, so no React refs are needed). */
export const config: { strategy: string; condition: string; seriesKey: string | null } = {
  strategy: 'S1',
  condition: 'normal',
  seriesKey: null,
};

export const runs: TestRun[] = [];
export const series = new Map<string, number[]>();

export function addSample(key: string, ms: number): void {
  const list = series.get(key) ?? [];
  list.push(ms);
  series.set(key, list);
}

export function clearResults(): void {
  runs.length = 0;
  series.clear();
}

export type Decision = 'PASS' | 'FAIL' | 'INCONCLUSIVE';

/**
 * The verdict of one interruption run, decided from the log counters, not from anyone's memory:
 *  - sound nobody asked for at any time during the run: FAIL
 *  - no interruption was detected (the tone was never interrupted): INCONCLUSIVE, not counted
 *  - otherwise: PASS
 */
export function decideVerdict(counters: { interruptions: number; unrequestedPlays: number }): Decision {
  if (counters.unrequestedPlays > 0) return 'FAIL';
  if (counters.interruptions === 0) return 'INCONCLUSIVE';
  return 'PASS';
}

export const NO_RESUME_TESTS = ['T7', 'T8', 'T9'] as const;

/** Number of recorded passes for a test and strategy, in a row from the latest run backwards. */
export function passesInARow(test: string, strategy: string): number {
  let count = 0;
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const run = runs[i];
    if (run.test !== test || run.strategy !== strategy) continue;
    if (run.verdict !== 'PASS') break;
    count += 1;
  }
  return count;
}

/** The mandatory requirement: 3 of 3 for each of T7, T8 and T9 with one strategy. */
export function strategiesMeetingTheRequirement(strategies: readonly string[]): string[] {
  return strategies.filter((strategy) => NO_RESUME_TESTS.every((test) => passesInARow(test, strategy) >= 3));
}

export type ReportInput = {
  meta: Record<string, string>;
  entries: readonly LogEntry[];
  strategies: readonly string[];
};

const NOT_TESTABLE = [
  'T19 iOS: silent switch, session release, interruption resume, route change (no Mac or Apple account known)',
  'Native memory in T15 (no memory dump tool in the panel; state it as not measured unless the owner provides a dump)',
  'Output latency (the panel measures tap to "playing" in JavaScript, not the phone\'s own audio output delay)',
];

/** The text the owner shares from the phone. */
export function buildReport({ meta, entries, strategies }: ReportInput): string {
  const lines: string[] = ['A0 AUDIO SPIKE REPORT (developer-only)', ''];
  for (const [key, value] of Object.entries(meta)) lines.push(`${key}: ${value}`);

  lines.push('', '== Latency series ==');
  if (series.size === 0) lines.push('(none recorded)');
  for (const [key, values] of series) lines.push(`${key}: ${describe(summarize(values))}`);

  lines.push('', '== Recorded runs ==');
  if (runs.length === 0) lines.push('(none recorded)');
  for (const run of runs) {
    lines.push(
      `${run.test} ${run.strategy} [${run.condition}] #${run.repeat}: ${run.verdict} (unrequested sounds: ${run.unrequested})${run.note ? ` - ${run.note}` : ''}`,
    );
  }

  lines.push('', '== Mandatory requirement: no automatic resume (3 of 3 each for T7, T8, T9) ==');
  for (const strategy of strategies) {
    const detail = NO_RESUME_TESTS.map((test) => `${test}: ${passesInARow(test, strategy)}/3`).join('  ');
    lines.push(`${strategy}: ${detail}`);
  }
  const winners = strategiesMeetingTheRequirement(strategies);
  lines.push(
    winners.length > 0
      ? `Strategies meeting the requirement: ${winners.join(', ')}`
      : 'NO strategy has met the requirement yet. If none can, S5 applies: report the limitation and propose an alternative (needs the owner approval). The requirement is not weakened.',
  );

  lines.push('', '== Not testable here ==');
  for (const item of NOT_TESTABLE) lines.push(`- ${item}`);

  // Latest 250 entries only, so the report stays short enough to send in one message.
  lines.push('', `== Event log (latest last, ${Math.min(entries.length, 250)} of ${entries.length}) ==`);
  for (const entry of entries.slice(-250))
    lines.push(`${formatTime(entry.at)} ${entry.kind.toUpperCase()} ${entry.text}`);
  return lines.join('\n');
}
