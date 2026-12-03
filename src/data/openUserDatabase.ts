import { openDatabaseAsync } from 'expo-sqlite';
import { createDatabase, type Database, type SqlDriver } from './db';
import { migrate } from './migrate';
import { USER_MIGRATIONS } from './migrations';

export const USER_DATABASE_NAME = 'user.db';

/** Connects the app's database file (expo-sqlite) to the Database interface. */
export async function openUserDatabase(): Promise<Database> {
  const native = await openDatabaseAsync(USER_DATABASE_NAME);
  const driver: SqlDriver = {
    exec: (sql) => native.execAsync(sql),
    run: async (sql, params) => {
      const result = await native.runAsync(sql, [...params]);
      return { changes: result.changes };
    },
    all: (sql, params) => native.getAllAsync<Record<string, unknown>>(sql, [...params]),
  };
  const db = createDatabase(driver);
  // Foreign keys are off by default in SQLite and are set per connection. Deleting a profile
  // relies on them to remove the child's data, so turn them on and make sure they took effect.
  await db.exec('PRAGMA foreign_keys = ON');
  const check = await db.first<{ foreign_keys: number }>('PRAGMA foreign_keys');
  if (check?.foreign_keys !== 1) throw new Error('SQLite foreign keys could not be enabled');
  await migrate(db, USER_MIGRATIONS);
  return db;
}
