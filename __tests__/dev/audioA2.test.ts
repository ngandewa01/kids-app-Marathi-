import {
  NO_RESUME_TESTS,
  PRODUCTION_STRATEGY,
  buildReport,
  decideNoResume,
  decideRapidReplace,
  meetsNoResumeRequirement,
  meetsRapidReplaceRequirement,
  passesInARow,
  type RunRecord,
} from '../../src/dev/spikes/audioA2/protocol';

const run = (
  test: string,
  verdict: 'PASS' | 'FAIL',
  repeat = 1,
  strategy = PRODUCTION_STRATEGY,
): RunRecord => ({
  test,
  strategy,
  repeat,
  verdict,
  unrequested: verdict === 'FAIL' ? 1 : 0,
  note: '',
});

describe('A2 no-resume verdicts', () => {
  it('FAIL on any unrequested sound or a clip playing again during the watch', () => {
    expect(decideNoResume({ interruptions: 1, unrequested: 1, playingDuringWatch: false })).toBe('FAIL');
    expect(decideNoResume({ interruptions: 1, unrequested: 0, playingDuringWatch: true })).toBe('FAIL');
    expect(decideNoResume({ interruptions: 0, unrequested: 1, playingDuringWatch: false })).toBe('FAIL');
  });
  it('INCONCLUSIVE (never counted) when no playing clip was interrupted', () => {
    expect(decideNoResume({ interruptions: 0, unrequested: 0, playingDuringWatch: false })).toBe(
      'INCONCLUSIVE',
    );
  });
  it('PASS only with an interruption and nothing unrequested', () => {
    expect(decideNoResume({ interruptions: 1, unrequested: 0, playingDuringWatch: false })).toBe('PASS');
  });
});

describe('T16 rapid replacement verdicts', () => {
  it('PASS when exactly the last clip finished and nothing was unrequested', () => {
    expect(decideRapidReplace({ requests: 20, finished: 1, unrequested: 0, stillPlaying: false })).toBe(
      'PASS',
    );
  });
  it('FAIL when a replaced clip counted as finished, sound was unrequested, or something still plays', () => {
    expect(decideRapidReplace({ requests: 20, finished: 2, unrequested: 0, stillPlaying: false })).toBe(
      'FAIL',
    );
    expect(decideRapidReplace({ requests: 20, finished: 1, unrequested: 1, stillPlaying: false })).toBe(
      'FAIL',
    );
    expect(decideRapidReplace({ requests: 20, finished: 1, unrequested: 0, stillPlaying: true })).toBe(
      'FAIL',
    );
  });
  it('INCONCLUSIVE when nothing finished yet or too few requests', () => {
    expect(decideRapidReplace({ requests: 20, finished: 0, unrequested: 0, stillPlaying: false })).toBe(
      'INCONCLUSIVE',
    );
    expect(decideRapidReplace({ requests: 1, finished: 1, unrequested: 0, stillPlaying: false })).toBe(
      'INCONCLUSIVE',
    );
  });
});

describe('the mandatory requirement: T7, T8, T9 each 3 of 3 with the same strategy', () => {
  const three = (test: string) => [run(test, 'PASS', 1), run(test, 'PASS', 2), run(test, 'PASS', 3)];

  it('needs all three tests, three passes each', () => {
    const all = NO_RESUME_TESTS.flatMap(three);
    expect(meetsNoResumeRequirement(all)).toBe(true);
    expect(meetsNoResumeRequirement(all.slice(1))).toBe(false); // T7 has only 2
    expect(meetsNoResumeRequirement([...three('T7'), ...three('T8')])).toBe(false); // no T9
  });

  it('a failure ends the count; only passes after it count', () => {
    const runs = [run('T7', 'PASS'), run('T7', 'PASS'), run('T7', 'FAIL'), run('T7', 'PASS')];
    expect(passesInARow(runs, 'T7')).toBe(1);
  });

  it('runs with another strategy never count toward the production strategy', () => {
    const mixed = NO_RESUME_TESTS.flatMap((t) =>
      three(t).map((r, i) => ({ ...r, strategy: i === 2 ? 'S2' : 'S1' })),
    );
    expect(meetsNoResumeRequirement(mixed)).toBe(false);
  });

  it('T16 needs three passes in a row', () => {
    expect(meetsRapidReplaceRequirement([run('T16', 'PASS'), run('T16', 'PASS')])).toBe(false);
    expect(meetsRapidReplaceRequirement([run('T16', 'PASS'), run('T16', 'PASS'), run('T16', 'PASS')])).toBe(
      true,
    );
  });
});

describe('the report', () => {
  it('states the requirement honestly, lists what is not verified, and never claims iOS', () => {
    const none = buildReport({ meta: { Phone: 'test' }, runs: [], observations: [], log: [] });
    expect(none).toContain('REQUIREMENT NOT YET MET');
    expect(none).toContain('NO iOS claim is made');
    expect(none).toContain('Headphone and Bluetooth');
    const all = NO_RESUME_TESTS.flatMap((t) => [run(t, 'PASS', 1), run(t, 'PASS', 2), run(t, 'PASS', 3)]);
    expect(buildReport({ meta: {}, runs: all, observations: [], log: [] })).toContain('REQUIREMENT MET');
  });
});
