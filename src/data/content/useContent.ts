import { createContentStore } from './contentStore';
import { openContentDatabase } from './openContentDatabase';
import { findContentPack } from './packs';

/**
 * The app's content store, backed by the bundled content database for the language. A language
 * with no content database (English today) simply has no lessons. Separate from the user-data
 * store: a content problem never touches profiles, settings or progress.
 */
export const useContent = createContentStore(async (language) => {
  const pack = findContentPack(language);
  return pack ? openContentDatabase(pack) : null;
});
