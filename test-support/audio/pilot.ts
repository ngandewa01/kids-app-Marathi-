import { createCatalogue, type Catalogue } from '../../src/audio/catalogue';

/** The 28 pilot asset ids (docs/MILESTONE_4_A3_PLAN.md section 3). Test support only: nothing in src/ imports this file. */
export const PILOT_LOCALE = 'mr-IN';
const word = (id: string) => `${PILOT_LOCALE}.narrator.word.${id}`;
export const PILOT_IDS: readonly string[] = [
  ...['numbers.1', 'numbers.2', 'numbers.3', 'numbers.4', 'numbers.5'].map(word),
  ...['colors.red', 'colors.blue', 'colors.green', 'colors.yellow', 'colors.orange'].map(word),
  `${PILOT_LOCALE}.narrator.title.numbers-01`,
  `${PILOT_LOCALE}.narrator.title.colors-01`,
  ...['welcome', 'explore', 'pick-name', 'pick-picture-suffix', 'review', 'try-again'].map(
    (k) => `${PILOT_LOCALE}.narrator.prompt.${k}`,
  ),
  ...[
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
  ].map((k) => `${PILOT_LOCALE}.gajju.reaction.${k}`),
];

/** A catalogue of the given ids whose source numbers are 1, 2, 3 ... in order, and the way back from a source to its id. */
export function pilotCatalogue(ids: readonly string[] = PILOT_IDS): {
  catalogue: Catalogue;
  idOf: (source: unknown) => string;
} {
  const entries = Object.fromEntries(ids.map((id, i) => [id, { source: i + 1 }]));
  return { catalogue: createCatalogue(entries), idOf: (source) => ids[(source as number) - 1] };
}
