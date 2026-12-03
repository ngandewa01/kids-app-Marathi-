import type { Database } from '../db';

/**
 * Per-child preferences in `child_settings` (created in migration 001; no migration is needed to use it).
 * A generic key and value store: THIS FILE KNOWS NOTHING ABOUT WHAT THE KEYS MEAN (the sound settings define their own
 * keys and defaults elsewhere). Every function takes a child id and only ever touches that child's rows, and rows are
 * deleted with the child (ON DELETE CASCADE).
 */

export type ChildSettingRow = { key: string; value: string };

export class ChildSettingError extends Error {
  constructor(
    public readonly code: 'invalid-key' | 'child-not-found',
    message: string,
  ) {
    super(message);
    this.name = 'ChildSettingError';
  }
}

const KEY_PATTERN = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9]*)+$/;

/** Every stored setting of one child (possibly none). Rows of other children are never returned. */
export async function listChildSettings(db: Database, childId: string): Promise<ChildSettingRow[]> {
  return db.all<ChildSettingRow>('SELECT key, value FROM child_settings WHERE child_id = ? ORDER BY key', [
    childId,
  ]);
}

/** Saves one setting for one child (insert or replace). */
export async function setChildSetting(
  db: Database,
  childId: string,
  key: string,
  value: string,
  now: Date = new Date(),
): Promise<void> {
  if (!KEY_PATTERN.test(key)) throw new ChildSettingError('invalid-key', `Not a valid setting key: ${key}`);
  const child = await db.first('SELECT 1 AS ok FROM child_profiles WHERE id = ?', [childId]);
  if (!child) throw new ChildSettingError('child-not-found', 'That child does not exist');
  await db.run(
    `INSERT INTO child_settings (child_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (child_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [childId, key, value, now.toISOString()],
  );
}
