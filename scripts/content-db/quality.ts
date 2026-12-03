import { findInvalidDevanagari } from '../../src/content/devanagari';
import type { Curriculum } from '../../src/content/curriculumSchema';

/** Emoji, emoji variation selectors and flag letters. Learning content and UI use designed visuals instead. */
const EMOJI = /\p{Extended_Pictographic}|️|[\u{1F1E6}-\u{1F1FF}]/u;

function* strings(value: unknown, path = ''): Generator<[string, string]> {
  if (typeof value === 'string') yield [path, value];
  else if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* strings(v, `${path}[${i}]`);
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) yield* strings(v, path ? `${path}.${k}` : k);
  }
}

/**
 * Build-time quality checks that are about the text itself: no emoji anywhere, and every Marathi
 * string is writable Devanagari. (Not run on the phone: they use newer regular expressions.)
 */
export function contentQualityProblems(curriculum: Curriculum): string[] {
  const problems: string[] = [];
  for (const [path, text] of strings(curriculum)) {
    if (EMOJI.test(text)) problems.push(`${path} contains an emoji: "${text}"`);
  }
  const marathi: [string, string][] = [
    ...curriculum.categories.map((c): [string, string] => [`category ${c.id} title`, c.title]),
    ...curriculum.lessons.map((l): [string, string] => [`lesson ${l.id} title`, l.title]),
    ...curriculum.lessons.flatMap((l): [string, string][] =>
      l.goalText ? [[`lesson ${l.id} goal`, l.goalText]] : [],
    ),
    ...curriculum.items.map((i): [string, string] => [`item ${i.id} name`, i.name]),
    ...curriculum.items.flatMap((i): [string, string][] =>
      i.visual.kind === 'symbol' ? [[`item ${i.id} symbol`, i.visual.text]] : [],
    ),
  ];
  for (const [label, text] of marathi) {
    for (const problem of findInvalidDevanagari(text)) problems.push(`${label}: ${problem}`);
  }
  return problems;
}
