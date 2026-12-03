import { DatabaseSync } from 'node:sqlite';
import { createDatabase, type Database, type SqlDriver } from '../src/data/db';
import { migrate, type Migration } from '../src/data/migrate';
import { USER_MIGRATIONS } from '../src/data/migrations';

/** A SQL driver backed by Node's built-in SQLite, for tests. Same SQL engine as on the phone. */
export function nodeDriver(raw: DatabaseSync): SqlDriver {
  return {
    exec: async (sql) => {
      raw.exec(sql);
    },
    run: async (sql, params) => {
      const result = raw.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    all: async (sql, params) => raw.prepare(sql).all(...params) as Record<string, unknown>[],
  };
}

/** A fresh in-memory database with foreign keys on, as the app opens it. Not migrated. */
export function emptyDatabase(): { db: Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  return { db: createDatabase(nodeDriver(raw)), raw };
}

/** A fresh in-memory database with every migration applied. */
export async function migratedDatabase(migrations: readonly Migration[] = USER_MIGRATIONS) {
  const made = emptyDatabase();
  await migrate(made.db, migrations);
  return made;
}
