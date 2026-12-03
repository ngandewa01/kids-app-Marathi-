import { createCatalogue } from '../../../audio/catalogue';

/**
 * DEVELOPER ONLY. The 28 pilot asset ids, each backed by one of the developer tones, so the lesson integration can be heard
 * on a phone before any recording exists. These are NOT production clips: they exist only in developer builds, never in
 * the registry, and the bundle guards fail if they reach a normal build (marker `dev.pilot-tone`).
 */
const TONES = [
  require('../../../../assets/spikes/spike-a0-tone-short-1.wav'),
  require('../../../../assets/spikes/spike-a0-tone-short-2.wav'),
  require('../../../../assets/spikes/spike-a0-tone-short-3.wav'),
  require('../../../../assets/spikes/spike-a0-tone-short-4.wav'),
  require('../../../../assets/spikes/spike-a0-tone-short-5.wav'),
  require('../../../../assets/spikes/spike-a0-tone-short-6.wav'),
] as const;

const L = 'mr-IN';
const words = [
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
];
const titles = ['numbers-01', 'colors-01'];
const prompts = ['welcome', 'explore', 'pick-name', 'pick-picture-suffix', 'review', 'try-again'];
const reactions = [
  'correct.a',
  'correct.b',
  'correct.c',
  'correct.d',
  'retry.a',
  'retry.b',
  'retry.c',
  'finish.one-star',
  'finish.two-stars',
  'finish.three-stars',
];

export const PILOT_TONE_IDS: string[] = [
  ...words.map((w) => `${L}.narrator.word.${w}`),
  ...titles.map((t) => `${L}.narrator.title.${t}`),
  ...prompts.map((p) => `${L}.narrator.prompt.${p}`),
  ...reactions.map((r) => `${L}.gajju.reaction.${r}`),
];

/** Words use tones 1 to 3, prompts tones 4 and 5, Gajju tone 6, so a word, a prompt and a reaction sound different. */
export const pilotToneCatalogue = () =>
  createCatalogue(
    Object.fromEntries(
      PILOT_TONE_IDS.map((id, i) => [
        id,
        {
          source: id.includes('.gajju.')
            ? TONES[5]
            : id.includes('.prompt.') || id.includes('.title.')
              ? TONES[3 + (i % 2)]
              : TONES[i % 3],
        },
      ]),
    ),
  );
export const PILOT_TONE_MARKER = 'dev.pilot-tone';
