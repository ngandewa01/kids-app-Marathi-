/**
 * Asset ids: `<locale>.<speaker>.<category>.<key>` (docs/MILESTONE_4_A1_PLAN.md section 2).
 *
 * The key is the stable semantic id of what is said (content ids contain dots), so the first three
 * parts are fixed and everything after the third dot is the key. Ids never depend on array
 * positions, file names or paths, and never carry a version: a replacement is a new REVISION.
 */

export const CATEGORIES = ['word', 'letter', 'title', 'prompt', 'reaction', 'effect'] as const;
export type Category = (typeof CATEGORIES)[number];

/** The locale of audio that is genuinely language neutral (effects with no spoken transcript). */
export const NEUTRAL_LOCALE = 'zxx';

const ASSET_ID =
  /^([a-z]{2,3}(?:-[A-Z]{2})?)\.([a-z][a-z0-9-]*)\.(word|letter|title|prompt|reaction|effect)\.([a-z0-9][a-z0-9._-]*)$/;

export type ParsedAssetId = { locale: string; speaker: string; category: Category; key: string };

export function parseAssetId(id: string): ParsedAssetId | null {
  const match = ASSET_ID.exec(id);
  if (!match) return null;
  return { locale: match[1], speaker: match[2], category: match[3] as Category, key: match[4] };
}

export const makeAssetId = (locale: string, speaker: string, category: Category, key: string) =>
  `${locale}.${speaker}.${category}.${key}`;

/**
 * Where the approved production file for a revision lives, relative to `audio-src/`. The id never
 * depends on this path: it is derived once and stored in the manifest.
 */
export function productionPath(id: string, revision: number): string {
  const parsed = parseAssetId(id);
  if (!parsed) throw new Error(`not an asset id: ${id}`);
  return `${parsed.locale}/${parsed.speaker}/${parsed.category}/${parsed.key}.r${revision}.m4a`;
}
