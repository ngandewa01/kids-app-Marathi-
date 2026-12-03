import { DEFAULT_LANGUAGE, findPack, type LanguageTag } from '../../content/packs';
import type { Database } from '../db';

export type Family = {
  language: LanguageTag;
  activeChildId: string | null;
};

type FamilyRow = { language: string; active_child_id: string | null };

/** Reads the family settings. A language no longer supported falls back to the default. */
export async function getFamily(db: Database): Promise<Family> {
  const row = await db.first<FamilyRow>('SELECT language, active_child_id FROM family WHERE id = 1');
  if (!row) throw new Error('The family record is missing from the database');
  return {
    language: findPack(row.language)?.tag ?? DEFAULT_LANGUAGE,
    activeChildId: row.active_child_id,
  };
}

/** Saves the language choice. Only registered languages are accepted. */
export async function setLanguage(db: Database, tag: string, now: Date = new Date()): Promise<LanguageTag> {
  const pack = findPack(tag);
  if (!pack) throw new Error(`Unknown language: ${tag}`);
  await db.run('UPDATE family SET language = ?, updated_at = ? WHERE id = 1', [pack.tag, now.toISOString()]);
  return pack.tag;
}
