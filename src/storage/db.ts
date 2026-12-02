import * as SQLite from 'expo-sqlite';

/** Offline storage on the device: the child's profile, best stars per topic, and settings. */

const DB_NAME = 'kids-learning.db';

const SCHEMA_VERSION = 1;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      age INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS best_stars (
      topic_id TEXT PRIMARY KEY,
      stars INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 3)
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    PRAGMA user_version = ${SCHEMA_VERSION};
  `);
}

export type Profile = { name: string; age: number };

export async function loadProfile(db: SQLite.SQLiteDatabase): Promise<Profile | null> {
  const row = await db.getFirstAsync<{ name: string; age: number }>('SELECT name, age FROM profile WHERE id = 1');
  return row ? { name: row.name, age: row.age } : null;
}

export async function saveProfile(db: SQLite.SQLiteDatabase, profile: Profile): Promise<void> {
  await db.runAsync(
    'INSERT INTO profile (id, name, age) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, age = excluded.age',
    [profile.name, profile.age],
  );
}

export async function loadBestStars(db: SQLite.SQLiteDatabase): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ topic_id: string; stars: number }>('SELECT topic_id, stars FROM best_stars');
  return Object.fromEntries(rows.map((row) => [row.topic_id, row.stars]));
}

/** Keeps the higher of the stored and new value, so stars never go down. */
export async function recordBestStars(db: SQLite.SQLiteDatabase, topicId: string, stars: number): Promise<void> {
  await db.runAsync(
    `INSERT INTO best_stars (topic_id, stars) VALUES (?, ?)
     ON CONFLICT(topic_id) DO UPDATE SET stars = MAX(best_stars.stars, excluded.stars)`,
    [topicId, stars],
  );
}

export async function resetBestStars(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM best_stars');
}

export type Settings = { voiceOn: boolean; soundOn: boolean };

export async function loadSettings(db: SQLite.SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return { voiceOn: map.voiceOn !== 'false', soundOn: map.soundOn !== 'false' };
}

export async function saveSetting(db: SQLite.SQLiteDatabase, key: keyof Settings, on: boolean): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, on ? 'true' : 'false'],
  );
}
