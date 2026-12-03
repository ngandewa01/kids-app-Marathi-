import {
  CORRECT_VARIANTS,
  RETRY_VARIANTS,
  REACTION_POLICY,
  answerRequests,
  clipIds,
  speakRequests,
  tapRequest,
  type ClipRequest,
  type ReactionPolicy,
} from '../../src/features/lessons/lessonClips';
import { createReactionRotator } from '../../src/features/lessons/lessonReactions';
import { PILOT_IDS } from '../../test-support/audio/pilot';

const L = 'mr-IN';
const ids = (requests: readonly ClipRequest[]) => requests.map((r) => r.assetId);

describe('which clips a step speaks (plan 2.2)', () => {
  it('welcome: the lesson title, then the welcome prompt', () => {
    expect(ids(speakRequests(L, { type: 'welcome', lessonId: 'numbers-01' }))).toEqual([
      'mr-IN.narrator.title.numbers-01',
      'mr-IN.narrator.prompt.welcome',
    ]);
  });
  it('a flashcard, in both forms: the item word', () => {
    expect(ids(speakRequests(L, { type: 'present', itemId: 'colors.red' }))).toEqual([
      'mr-IN.narrator.word.colors.red',
    ]);
  });
  it('explore: the explore prompt', () => {
    expect(ids(speakRequests(L, { type: 'explore' }))).toEqual(['mr-IN.narrator.prompt.explore']);
  });
  it('a question that shows a picture: only the "what is it called" prompt, never the name', () => {
    const clips = ids(
      speakRequests(L, { type: 'question', ask: 'visual', targetId: 'numbers.3', firstOfReview: false }),
    );
    expect(clips).toEqual(['mr-IN.narrator.prompt.pick-name']);
    expect(clips.join()).not.toContain('numbers.3');
  });
  it('a question that shows a name: the word, then "where is it?"', () => {
    expect(
      ids(speakRequests(L, { type: 'question', ask: 'name', targetId: 'colors.blue', firstOfReview: false })),
    ).toEqual(['mr-IN.narrator.word.colors.blue', 'mr-IN.narrator.prompt.pick-picture-suffix']);
  });
  it('the first question of the review step starts with the review prompt, the others do not', () => {
    expect(
      ids(speakRequests(L, { type: 'question', ask: 'visual', targetId: 'numbers.1', firstOfReview: true })),
    ).toEqual(['mr-IN.narrator.prompt.review', 'mr-IN.narrator.prompt.pick-name']);
    expect(
      ids(speakRequests(L, { type: 'question', ask: 'visual', targetId: 'numbers.1', firstOfReview: false })),
    ).toEqual(['mr-IN.narrator.prompt.pick-name']);
  });
  it("completion: Gajju's finish line for the stars earned, and nothing for an impossible star count", () => {
    expect(ids(speakRequests(L, { type: 'completion', stars: 1 }))).toEqual([
      'mr-IN.gajju.reaction.finish.one-star',
    ]);
    expect(ids(speakRequests(L, { type: 'completion', stars: 2 }))).toEqual([
      'mr-IN.gajju.reaction.finish.two-stars',
    ]);
    expect(ids(speakRequests(L, { type: 'completion', stars: 3 }))).toEqual([
      'mr-IN.gajju.reaction.finish.three-stars',
    ]);
    expect(speakRequests(L, { type: 'completion', stars: 0 })).toEqual([]);
    expect(speakRequests(L, { type: 'completion', stars: 9 })).toEqual([]);
  });
  it('kinds: words, titles and prompts are narration; reactions are character voices', () => {
    expect(speakRequests(L, { type: 'welcome', lessonId: 'x' }).every((r) => r.kind === 'narration')).toBe(
      true,
    );
    expect(speakRequests(L, { type: 'completion', stars: 3 })[0].kind).toBe('character');
    expect(tapRequest(L, 'numbers.1')).toEqual({
      assetId: 'mr-IN.narrator.word.numbers.1',
      kind: 'narration',
    });
  });
  it('every id it can build for the pilot lessons is one of the 28 pilot assets (and pick-answer is never used)', () => {
    const built = new Set<string>();
    for (const lesson of ['numbers-01', 'colors-01'])
      built.add(ids(speakRequests(L, { type: 'welcome', lessonId: lesson }))[0]);
    for (const item of [
      'numbers.1',
      'numbers.2',
      'numbers.3',
      'numbers.4',
      'numbers.5',
      'colors.red',
      'colors.blue',
      'colors.green',
      'colors.yellow',
      'colors.orange',
    ]) {
      built.add(tapRequest(L, item).assetId);
    }
    for (const prompt of [
      'welcome',
      'explore',
      'pick-name',
      'pick-picture-suffix',
      'review',
      'try-again',
    ] as const)
      built.add(clipIds.prompt(L, prompt));
    for (const v of CORRECT_VARIANTS) built.add(clipIds.reaction(L, `correct.${v}`));
    for (const v of RETRY_VARIANTS) built.add(clipIds.reaction(L, `retry.${v}`));
    for (const stars of [1, 2, 3]) built.add(speakRequests(L, { type: 'completion', stars })[0].assetId);
    expect([...built].sort()).toEqual([...PILOT_IDS].sort());
    expect([...built].join()).not.toContain('pick-answer');
  });
});

describe('how an answer is answered (plan 2.4)', () => {
  const rotator = () => createReactionRotator({ correct: CORRECT_VARIANTS, retry: RETRY_VARIANTS });
  const answer = (opts: {
    correct: boolean;
    firstTry?: boolean;
    off?: string[];
    policy?: ReactionPolicy;
    r?: ReturnType<typeof rotator>;
  }) => {
    const r = opts.r ?? rotator();
    return ids(
      answerRequests({
        locale: L,
        optionId: 'colors.red',
        correct: opts.correct,
        firstTry: opts.firstTry ?? true,
        isPlayable: (c) => !(opts.off ?? []).some((frag) => c.assetId.includes(frag)),
        pick: r.pick,
        policy: opts.policy,
      }),
    );
  };

  it('a right answer: the tapped word, then a cheer', () => {
    expect(answer({ correct: true })).toEqual([
      'mr-IN.narrator.word.colors.red',
      'mr-IN.gajju.reaction.correct.a',
    ]);
  });
  it('a wrong tap: the tapped word, then a gentle retry', () => {
    expect(answer({ correct: false })).toEqual([
      'mr-IN.narrator.word.colors.red',
      'mr-IN.gajju.reaction.retry.a',
    ]);
  });
  it("character voices off: a right answer plays only the word; a wrong tap plays the word then the narrator's try-again (Q3)", () => {
    expect(answer({ correct: true, off: ['gajju'] })).toEqual(['mr-IN.narrator.word.colors.red']);
    expect(answer({ correct: false, off: ['gajju'] })).toEqual([
      'mr-IN.narrator.word.colors.red',
      'mr-IN.narrator.prompt.try-again',
    ]);
  });
  it('narration off: only the reaction (a wrong tap has no narrator fallback)', () => {
    expect(answer({ correct: true, off: ['narrator'] })).toEqual(['mr-IN.gajju.reaction.correct.a']);
    expect(answer({ correct: false, off: ['narrator'] })).toEqual(['mr-IN.gajju.reaction.retry.a']);
  });
  it('everything unavailable: silence', () => {
    expect(answer({ correct: true, off: ['narrator', 'gajju'] })).toEqual([]);
    expect(answer({ correct: false, off: ['narrator', 'gajju'] })).toEqual([]);
  });
  it('only approved variants take part, and a missing word does not stop the reaction', () => {
    expect(answer({ correct: true, off: ['correct.a', 'correct.b', 'correct.c'] })).toEqual([
      'mr-IN.narrator.word.colors.red',
      'mr-IN.gajju.reaction.correct.d',
    ]);
    expect(answer({ correct: true, off: ['word.colors.red'] })).toEqual(['mr-IN.gajju.reaction.correct.a']);
  });
  it('the reaction policy is data: first-try only, no wrong-tap reaction, no tapped word', () => {
    expect(REACTION_POLICY).toEqual({ speakTappedWord: true, reactToRight: 'always', reactToWrong: true });
    const firstTryOnly: ReactionPolicy = {
      speakTappedWord: true,
      reactToRight: 'first-try',
      reactToWrong: true,
    };
    expect(answer({ correct: true, firstTry: false, policy: firstTryOnly })).toEqual([
      'mr-IN.narrator.word.colors.red',
    ]);
    expect(answer({ correct: true, firstTry: true, policy: firstTryOnly })).toHaveLength(2);
    expect(answer({ correct: false, policy: { ...REACTION_POLICY, reactToWrong: false } })).toEqual([
      'mr-IN.narrator.word.colors.red',
    ]);
    expect(answer({ correct: true, policy: { ...REACTION_POLICY, speakTappedWord: false } })).toEqual([
      'mr-IN.gajju.reaction.correct.a',
    ]);
  });
});

describe('the choice of variant is deterministic and never repeats at once (plan 2.4)', () => {
  const order = { correct: CORRECT_VARIANTS, retry: RETRY_VARIANTS };
  it('cycles in the fixed order', () => {
    const r = createReactionRotator(order);
    const seen = Array.from({ length: 9 }, () => r.pick('correct', CORRECT_VARIANTS));
    expect(seen).toEqual(['a', 'b', 'c', 'd', 'a', 'b', 'c', 'd', 'a']);
    const retries = Array.from({ length: 5 }, () => r.pick('retry', RETRY_VARIANTS));
    expect(retries).toEqual(['a', 'b', 'c', 'a', 'b']);
  });
  it('kinds are independent, and a fresh rotator starts again', () => {
    const r = createReactionRotator(order);
    r.pick('correct', CORRECT_VARIANTS);
    expect(r.pick('retry', RETRY_VARIANTS)).toBe('a');
    expect(createReactionRotator(order).pick('correct', CORRECT_VARIANTS)).toBe('a');
  });
  it('never the same twice in a row when there is a choice, whichever variants are available', () => {
    const subsets = [
      ['a', 'b'],
      ['a', 'c', 'd'],
      ['b', 'd'],
      ['a', 'b', 'c', 'd'],
    ];
    for (const available of subsets) {
      const r = createReactionRotator(order);
      let previous: string | null = null;
      for (let i = 0; i < 25; i++) {
        const next = r.pick('correct', available);
        expect(available).toContain(next);
        expect(next).not.toBe(previous);
        previous = next;
      }
    }
  });
  it('with a single available variant it repeats; with none it says nothing', () => {
    const r = createReactionRotator(order);
    expect([r.pick('correct', ['c']), r.pick('correct', ['c'])]).toEqual(['c', 'c']);
    expect(r.pick('correct', [])).toBeNull();
  });
  it('copes with the last variant disappearing', () => {
    const r = createReactionRotator(order);
    r.pick('correct', ['a', 'b', 'c', 'd']);
    r.pick('correct', ['a', 'b', 'c', 'd']);
    expect(r.pick('correct', ['a', 'd'])).toBe('d');
  });
  it('reset forgets the history', () => {
    const r = createReactionRotator(order);
    r.pick('correct', CORRECT_VARIANTS);
    r.reset();
    expect(r.pick('correct', CORRECT_VARIANTS)).toBe('a');
  });
});
