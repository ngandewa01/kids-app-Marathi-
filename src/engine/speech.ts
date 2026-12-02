import type { Item } from '../content/schema';

/** A spoken part: a word to say, or a pause in milliseconds. */
export type SpeechPart = { say: string } | { pauseMs: number };

export const LETTER_PAUSE_MS = 450;

/**
 * What to say when a child taps an item. A letter with a picture is said as
 * "letter, pause, word" (अ … अननस), so the two do not run together.
 * Anything else is just its name.
 */
export function speechParts(item: Item): SpeechPart[] {
  const hasPicture = Boolean(item.emoji || item.character);
  if (item.symbol && hasPicture) {
    return [{ say: item.symbol }, { pauseMs: LETTER_PAUSE_MS }, { say: item.name }];
  }
  return [{ say: item.name }];
}
