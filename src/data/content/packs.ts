import type { LanguageTag } from '../../content/packs';
import type { ContentPack } from './openContentDatabase';
import { contentFileName } from './packNames';

/**
 * The content databases bundled with the app, one per language pack. A language with learning
 * content has an entry here; one without (English today) simply has none.
 *
 * Adding a language: author content-src/<tag>/, run `npm run content:build`, commit the generated
 * assets/content/content.<tag>.db, and add one line below. (Metro needs a literal require.)
 * Not imported by tests: Jest cannot load a .db file. The bundle export and a phone cover it.
 */
export const CONTENT_PACKS: Partial<Record<LanguageTag, ContentPack>> = {
  'mr-IN': {
    language: 'mr-IN',
    fileName: contentFileName('mr-IN'),
    assetId: require('../../../assets/content/content.mr-IN.db') as number,
  },
};

export const findContentPack = (language: string): ContentPack | undefined =>
  CONTENT_PACKS[language as LanguageTag];
