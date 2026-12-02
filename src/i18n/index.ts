import { create } from 'zustand';
import { DEFAULT_LANGUAGE, LANGUAGE_PACKS, findPack, type LanguageTag } from '../content/packs';
import { enIN } from './packs/en-IN';
import { mrIN, type Strings } from './packs/mr-IN';
import { translate, type Params, type StringKey } from './translate';

export type { StringKey, Params } from './translate';

/** Interface text for each language tag. */
const PACK_STRINGS: Record<LanguageTag, Strings> = {
  'mr-IN': mrIN,
  'en-IN': enIN,
};

type LanguageState = {
  language: LanguageTag;
  setLanguage: (tag: string) => void;
};

/**
 * The active language. It lives in memory for now; saving the choice on the device comes with
 * the data layer in a later milestone. Unknown language tags are ignored.
 */
export const useLanguage = create<LanguageState>((set) => ({
  language: DEFAULT_LANGUAGE,
  setLanguage: (tag) => {
    const pack = findPack(tag);
    if (pack) set({ language: pack.tag });
  },
}));

/** The text lookup for components: `const { t } = useStrings(); t('common.back')`. */
export function useStrings() {
  const language = useLanguage((state) => state.language);
  const setLanguage = useLanguage((state) => state.setLanguage);
  const strings = PACK_STRINGS[language];
  return {
    language,
    setLanguage,
    languages: LANGUAGE_PACKS,
    t: (key: StringKey, params?: Params) => translate(strings, PACK_STRINGS[DEFAULT_LANGUAGE], key, params),
  };
}

export { PACK_STRINGS };
