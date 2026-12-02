/**
 * The language packs the app knows about. A pack is one language's text, curriculum and audio.
 * The app is a single application that supports several packs.
 */
export type LanguageTag = 'mr-IN' | 'en-IN';

export type LanguagePack = {
  tag: LanguageTag;
  englishName: string;
  nativeName: string;
  /** True when the pack has learning content. A pack with only interface text has none yet. */
  hasContent: boolean;
};

export const LANGUAGE_PACKS: readonly LanguagePack[] = [
  { tag: 'mr-IN', englishName: 'Marathi', nativeName: 'मराठी', hasContent: true },
  { tag: 'en-IN', englishName: 'English', nativeName: 'English', hasContent: false },
];

/** Marathi is the first language of the product. */
export const DEFAULT_LANGUAGE: LanguageTag = 'mr-IN';

export function findPack(tag: string): LanguagePack | undefined {
  return LANGUAGE_PACKS.find((pack) => pack.tag === tag);
}
