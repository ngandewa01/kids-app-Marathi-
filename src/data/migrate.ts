import type { Database } from './db';

/** One step in the database's history. Steps are numbered 1, 2, 3… and never edited once released. */
export type Migration = {
  version: number;
  name: string;
  /** Hand-written SQL: one or more statements. */
  sql: string;
};

export class MigrationError extends Error {
  constructor(
    message: string,
    readonly code: 'database-too-new' | 'invalid-migrations' | 'failed',
  ) {
    super(message);
    this.name = 'MigrationError';
  }
}

export type MigrationResult = { from: number; to: number; applied: string[] };

/** Checks the list itself: numbered 1, 2, 3… with no gaps, repeats or empty steps. */
export function validateMigrations(migrations: readonly Migration[]): void {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new MigrationError(
        `Migration ${index + 1} is numbered ${migration.version}; steps must be 1, 2, 3… in order`,
        'invalid-migrations',
      );
    }
    if (!migration.name.trim() || !migration.sql.trim()) {
      throw new MigrationError(`Migration ${migration.version} has no name or no SQL`, 'invalid-migrations');
    }
  });
}

/**
 * Brings the database up to date. It applies each missing step in its own transaction, so a
 * failure leaves the database at the last step that completed, never half way through one.
 * Running it again does nothing. A database from a newer version of the app is refused, because
 * this version of the app cannot know what its tables mean.
 */
export async function migrate(db: Database, migrations: readonly Migration[]): Promise<MigrationResult> {
  validateMigrations(migrations);

  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
  )`);

  const latestKnown = migrations.length;
  const row = await db.first<{ version: number | null }>(
    'SELECT MAX(version) AS version FROM schema_migrations',
  );
  const current = row?.version ?? 0;

  if (current > latestKnown) {
    throw new MigrationError(
      `The database is at version ${current} but this app only knows version ${latestKnown}. ` +
        'It was made by a newer version of the app.',
      'database-too-new',
    );
  }

  const applied: string[] = [];
  for (const migration of migrations.filter((m) => m.version > current)) {
    try {
      await db.transaction(async (tx) => {
        await tx.exec(migration.sql);
        await tx.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [
          migration.version,
          migration.name,
          new Date().toISOString(),
        ]);
      });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : String(cause);
      throw new MigrationError(
        `Migration ${migration.version} (${migration.name}) failed: ${reason}`,
        'failed',
      );
    }
    applied.push(migration.name);
  }

  return { from: current, to: latestKnown, applied };
}
