import type { SoundKind } from '../../audio/settings';

/**
 * The mapping from what a lesson step shows to the clips that speak it (docs/MILESTONE_4_A3_PLAN.md section 2.2). PURE:
 * no React, no audio library, no storage. It only builds asset ids (the A1 grammar `<locale>.<speaker>.<category>.<key>`)
 * and decides, for an answer, which clips to play. Whether a clip exists, is approved, or is allowed by the child's
 * settings is decided elsewhere (the catalogue and the manager); nothing here can change a lesson.
 */

export type ClipRequest = { assetId: string; kind: SoundKind };

const narration = (assetId: string): ClipRequest => ({ assetId, kind: 'narration' });
const character = (assetId: string): ClipRequest => ({ assetId, kind: 'character' });

export const clipIds = {
  word: (locale: string, itemId: string) => `${locale}.narrator.word.${itemId}`,
  title: (locale: string, lessonId: string) => `${locale}.narrator.title.${lessonId}`,
  prompt: (locale: string, key: PromptKey) => `${locale}.narrator.prompt.${key}`,
  reaction: (locale: string, key: ReactionKey) => `${locale}.gajju.reaction.${key}`,
};

/** The fixed narrator prompts the lessons use. `pick-answer` is on hold (decision Q1) and is deliberately not here. */
export type PromptKey = 'welcome' | 'explore' | 'pick-name' | 'pick-picture-suffix' | 'review' | 'try-again';

export const CORRECT_VARIANTS = ['a', 'b', 'c', 'd'] as const;
export const RETRY_VARIANTS = ['a', 'b', 'c'] as const;
export const FINISH_KEYS = { 1: 'finish.one-star', 2: 'finish.two-stars', 3: 'finish.three-stars' } as const;
export type ReactionKey =
  | `correct.${(typeof CORRECT_VARIANTS)[number]}`
  | `retry.${(typeof RETRY_VARIANTS)[number]}`
  | (typeof FINISH_KEYS)[1 | 2 | 3];

/** What a step is showing, reduced to what decides its sound. */
export type StepView =
  | { type: 'welcome'; lessonId: string }
  | { type: 'present'; itemId: string }
  | { type: 'explore' }
  /** `ask: 'visual'` shows a picture or symbol and asks for its name; `ask: 'name'` shows the name and asks for the picture. */
  | { type: 'question'; ask: 'visual' | 'name'; targetId: string; firstOfReview: boolean }
  | { type: 'completion'; stars: number };

/**
 * The clips a step's speaker button plays, in order (and the lead-in when automatic narration is on). Nothing here
 * reveals an answer: a picture-to-name question never says the name; the target word is spoken only in the
 * name-to-picture direction, where it is already on screen as text.
 */
export function speakRequests(locale: string, view: StepView): ClipRequest[] {
  switch (view.type) {
    case 'welcome':
      return [narration(clipIds.title(locale, view.lessonId)), narration(clipIds.prompt(locale, 'welcome'))];
    case 'present':
      return [narration(clipIds.word(locale, view.itemId))];
    case 'explore':
      return [narration(clipIds.prompt(locale, 'explore'))];
    case 'question': {
      const lead = view.firstOfReview ? [narration(clipIds.prompt(locale, 'review'))] : [];
      return view.ask === 'visual'
        ? [...lead, narration(clipIds.prompt(locale, 'pick-name'))]
        : [
            ...lead,
            narration(clipIds.word(locale, view.targetId)),
            narration(clipIds.prompt(locale, 'pick-picture-suffix')),
          ];
    }
    case 'completion': {
      const key = (FINISH_KEYS as Record<number, ReactionKey>)[view.stars];
      return key ? [character(clipIds.reaction(locale, key))] : [];
    }
  }
}

/** The word a tap on an item says (a card, an explore cell, an answer option). */
export const tapRequest = (locale: string, itemId: string): ClipRequest =>
  narration(clipIds.word(locale, itemId));

/**
 * How the child's answers are answered. Data, so the pilot evaluation (plan 6.4) can change it with a one-line edit:
 *  speakTappedWord   the tapped option's word is said first
 *  reactToRight      'always', or 'first-try' (only an answer right at the first attempt)
 *  reactToWrong      Gajju (or the narrator's try-again) answers a wrong tap
 */
export type ReactionPolicy = {
  speakTappedWord: boolean;
  reactToRight: 'always' | 'first-try';
  reactToWrong: boolean;
};
export const REACTION_POLICY: ReactionPolicy = {
  speakTappedWord: true,
  reactToRight: 'always',
  reactToWrong: true,
};

export type AnswerArgs = {
  locale: string;
  optionId: string;
  correct: boolean;
  /** True when this right answer came with no earlier wrong tap on the question. */
  firstTry: boolean;
  /** Whether a clip may be played now (it exists, is approved, and the child's settings allow it). */
  isPlayable: (request: ClipRequest) => boolean;
  /** Picks the next variant, deterministically (see lessonReactions.ts). */
  pick: (kind: 'correct' | 'retry', available: readonly string[]) => string | null;
  policy?: ReactionPolicy;
};

/**
 * The clips for one answer, only those that can play: the tapped word, then the reaction. With character voices off, a
 * right answer plays only the word; a wrong tap plays the word and then the narrator's try-again (plan Q3). With
 * narration off only the reaction plays. If nothing can play, the list is empty and the answer is silent.
 */
export function answerRequests(args: AnswerArgs): ClipRequest[] {
  const policy = args.policy ?? REACTION_POLICY;
  const { locale, isPlayable, pick } = args;
  const parts: ClipRequest[] = [];

  if (policy.speakTappedWord) {
    const word = tapRequest(locale, args.optionId);
    if (isPlayable(word)) parts.push(word);
  }

  const variants = (kind: 'correct' | 'retry', all: readonly string[]) => {
    const available = all.filter((v) =>
      isPlayable(character(clipIds.reaction(locale, `${kind}.${v}` as ReactionKey))),
    );
    const chosen = pick(kind, available);
    return chosen ? character(clipIds.reaction(locale, `${kind}.${chosen}` as ReactionKey)) : null;
  };

  if (args.correct) {
    if (policy.reactToRight === 'always' || args.firstTry) {
      const reaction = variants('correct', CORRECT_VARIANTS);
      if (reaction) parts.push(reaction);
    }
  } else if (policy.reactToWrong) {
    const reaction = variants('retry', RETRY_VARIANTS);
    if (reaction) parts.push(reaction);
    else {
      const tryAgain = narration(clipIds.prompt(locale, 'try-again'));
      if (isPlayable(tryAgain)) parts.push(tryAgain);
    }
  }
  return parts;
}
