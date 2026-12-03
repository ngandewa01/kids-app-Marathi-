/**
 * The rules of the A2 developer panel's device tests, kept free of React so they are unit-tested. Developer tools only.
 * They apply the SAME validity rules as A0 to the PRODUCTION AudioManager (docs/MILESTONE_4_A2_PLAN.md section 7):
 * only an interruption of a clip that was playing counts, an invalid run is never recorded as a pass and never hidden,
 * and the test and strategy are fixed when the run starts.
 */

/** The interruption-handling strategy the production manager uses (A0's S1: pause, clear the source, never resume). */
export const PRODUCTION_STRATEGY = 'S1';

export const NO_RESUME_TESTS = ['T7', 'T8', 'T9'] as const;
export type NoResumeTest = (typeof NO_RESUME_TESTS)[number];

export type Decision = 'PASS' | 'FAIL' | 'INCONCLUSIVE';

export type RunRecord = {
  test: string;
  strategy: string;
  repeat: number;
  verdict: 'PASS' | 'FAIL';
  unrequested: number;
  note: string;
};

export type Observation = { test: string; text: string; at: number };

/**
 * The verdict of one T7, T8 or T9 run, decided from the manager's own counters, not from anyone's memory:
 *  - sound nobody asked for, or a clip playing again during the watch: FAIL
 *  - no interruption of a PLAYING clip was seen (the tone was never interrupted, or had not started): INCONCLUSIVE, not counted
 *  - otherwise: PASS
 */
export function decideNoResume(c: {
  interruptions: number;
  unrequested: number;
  playingDuringWatch: boolean;
}): Decision {
  if (c.unrequested > 0 || c.playingDuringWatch) return 'FAIL';
  if (c.interruptions === 0) return 'INCONCLUSIVE';
  return 'PASS';
}

/**
 * T16, rapid source replacement: after N quick requests only the last clip may finish (once), no sound nobody asked for.
 * `finished` counts clips the manager saw complete; stale finishes from replaced sources must have been ignored.
 */
export function decideRapidReplace(c: {
  requests: number;
  finished: number;
  unrequested: number;
  stillPlaying: boolean;
}): Decision {
  if (c.requests < 2) return 'INCONCLUSIVE';
  if (c.unrequested > 0 || c.stillPlaying || c.finished > 1) return 'FAIL';
  return c.finished === 1 ? 'PASS' : 'INCONCLUSIVE';
}

/** Consecutive passes for a test, counted back from the latest run of that test; any FAIL ends the count. */
export function passesInARow(
  runs: readonly RunRecord[],
  test: string,
  strategy = PRODUCTION_STRATEGY,
): number {
  let count = 0;
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const run = runs[i];
    if (run.test !== test || run.strategy !== strategy) continue;
    if (run.verdict !== 'PASS') break;
    count += 1;
  }
  return count;
}

/** The mandatory A2 requirement: T7, T8 and T9 each 3 of 3 with the SAME strategy on the production manager. */
export function meetsNoResumeRequirement(
  runs: readonly RunRecord[],
  strategy = PRODUCTION_STRATEGY,
): boolean {
  return NO_RESUME_TESTS.every((test) => passesInARow(runs, test, strategy) >= 3);
}

export const T16_REQUIRED_PASSES = 3;
export const meetsRapidReplaceRequirement = (runs: readonly RunRecord[]) =>
  passesInARow(runs, 'T16') >= T16_REQUIRED_PASSES;

export const NOT_VERIFIED = [
  'iOS: silent switch, session release, interruption resume, route change (no iOS device or Apple account known; NO iOS claim is made)',
  'Headphone and Bluetooth disconnection, unless the log below shows a run with that hardware',
  'More than one phone and one Android version',
  'Audio-focus restoration is an OBSERVATION by ear (the library reports no focus events), not a measurement',
  'Speech clarity under ducking (needs real voice clips, A3)',
];

export type ReportInput = {
  meta: Record<string, string>;
  runs: readonly RunRecord[];
  observations: readonly Observation[];
  log: readonly string[];
};

export function buildReport({ meta, runs, observations, log }: ReportInput): string {
  const lines = [
    'A2 AUDIO MANAGER DEVICE REPORT (developer-only; production AudioManager with developer tones)',
    '',
  ];
  for (const [key, value] of Object.entries(meta)) lines.push(`${key}: ${value}`);
  lines.push('', '== Recorded runs ==');
  if (runs.length === 0) lines.push('(none recorded)');
  for (const run of runs) {
    lines.push(
      `${run.test} ${run.strategy} #${run.repeat}: ${run.verdict} (unrequested sounds: ${run.unrequested})${run.note ? ` - ${run.note}` : ''}`,
    );
  }
  lines.push(
    '',
    '== Mandatory: no automatic resume on the production manager (3 of 3 each, same strategy) ==',
  );
  lines.push(
    NO_RESUME_TESTS.map((t) => `${t}: ${passesInARow(runs, t)}/3`).join('  ') +
      `  (strategy ${PRODUCTION_STRATEGY})`,
  );
  lines.push(meetsNoResumeRequirement(runs) ? 'REQUIREMENT MET' : 'REQUIREMENT NOT YET MET');
  lines.push(
    '',
    `== T16 rapid source replacement (${T16_REQUIRED_PASSES} passes in a row proposed) ==`,
    `T16: ${passesInARow(runs, 'T16')}/${T16_REQUIRED_PASSES}  ${meetsRapidReplaceRequirement(runs) ? 'MET' : 'NOT YET MET'}`,
  );
  lines.push('', '== Observations by the owner (focus restoration, hardware) ==');
  if (observations.length === 0) lines.push('(none recorded)');
  for (const o of observations) lines.push(`${o.test}: ${o.text}`);
  lines.push('', '== Not verified ==');
  for (const item of NOT_VERIFIED) lines.push(`- ${item}`);
  lines.push('', `== Log (latest ${Math.min(log.length, 250)} of ${log.length}) ==`);
  lines.push(...log.slice(-250));
  return lines.join('\n');
}
