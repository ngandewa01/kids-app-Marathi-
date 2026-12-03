import {
  THRESHOLDS,
  describeSummary,
  summariseTimings,
  type Timing,
} from '../../src/dev/spikes/audioA3/protocol';

const answer = (reaction: string, totalMs: number, completed = true): Timing => ({
  assetIds: ['mr-IN.narrator.word.numbers.1', `mr-IN.gajju.reaction.${reaction}`],
  totalMs,
  completed,
});

describe('the pilot evaluation summary (plan 6.4)', () => {
  it('uses the approved thresholds: median at most 3.5 s and maximum at most 5 s', () => {
    expect(THRESHOLDS).toEqual({ medianMs: 3500, maxMs: 5000 });
  });

  it('measures only answer sequences, separates the ones the child cut short, and reports median and maximum', () => {
    const s = summariseTimings([
      { assetIds: ['mr-IN.narrator.prompt.welcome'], totalMs: 9000, completed: true }, // not an answer: ignored
      answer('correct.a', 2800),
      answer('retry.a', 3200),
      answer('correct.b', 4000),
      answer('correct.c', 1000, false),
    ]);
    expect(s).toMatchObject({
      sequences: 4,
      completed: 3,
      cutShort: 1,
      medianMs: 3200,
      maxMs: 4000,
      overMax: 0,
      withinThresholds: true,
    });
  });

  it('fails the thresholds when the median is over 3.5 s or any sequence is over 5 s', () => {
    expect(
      summariseTimings([answer('correct.a', 3600), answer('correct.b', 3700), answer('correct.c', 3800)])
        .withinThresholds,
    ).toBe(false);
    expect(
      summariseTimings([answer('correct.a', 2000), answer('correct.b', 2000), answer('correct.c', 5200)])
        .withinThresholds,
    ).toBe(false);
  });

  it('counts the same reaction heard twice in a row (the rule is never) and how often each was heard', () => {
    const s = summariseTimings([
      answer('correct.a', 2000),
      answer('correct.a', 2000),
      answer('correct.b', 2000),
      answer('retry.a', 2000),
    ]);
    expect(s.repeatedReactions).toBe(1);
    expect(s.reactionCounts).toEqual({
      'mr-IN.gajju.reaction.correct.a': 2,
      'mr-IN.gajju.reaction.correct.b': 1,
      'mr-IN.gajju.reaction.retry.a': 1,
    });
    expect(
      summariseTimings([
        answer('correct.a', 2000),
        answer('correct.b', 2000),
        answer('correct.c', 2000),
        answer('correct.d', 2000),
        answer('correct.a', 2000),
      ]).repeatedReactions,
    ).toBe(0);
  });

  it('says "not measured" with nothing heard, and never claims the tones prove anything about real voices', () => {
    const s = summariseTimings([]);
    expect(s).toMatchObject({ sequences: 0, medianMs: null, maxMs: null, withinThresholds: null });
    expect(describeSummary(s).join('\n')).toContain('not measured yet');
    expect(describeSummary(summariseTimings([answer('correct.a', 2000)])).join('\n')).toContain(
      'only prove the measurement works',
    );
  });
});
