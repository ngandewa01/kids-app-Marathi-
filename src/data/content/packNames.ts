/**
 * One content database per language pack: `content.mr-IN.db`, `content.en-IN.db` ...
 * Pure on purpose (no Expo, no asset requires) so scripts and tests can use it.
 * The C0 spike uses a different name (see src/dev/spikes/contentDb/names.ts).
 */
export const contentFileName = (language: string) => `content.${language}.db`;

/** Where the generated database for a language is committed. */
export const contentAssetPath = (language: string) => `assets/content/${contentFileName(language)}`;
