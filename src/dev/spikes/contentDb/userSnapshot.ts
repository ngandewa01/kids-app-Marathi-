import { openDatabaseAsync } from 'expo-sqlite';

/** Children and settings in the real user.db, read only, so a check can prove it is not touched. */
export async function userSnapshot(): Promise<string> {
  try {
    const db = await openDatabaseAsync('user.db');
    const profiles = await db.getAllAsync<Record<string, unknown>>(
      'SELECT id, nickname, age_months FROM child_profiles ORDER BY id',
    );
    const settings = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM child_settings');
    return `children=${profiles.length} settings=${settings?.n ?? 0} ${JSON.stringify(profiles)}`;
  } catch (error) {
    return `unreadable (${error instanceof Error ? error.message : String(error)})`;
  }
}
