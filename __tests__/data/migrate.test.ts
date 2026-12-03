import { MigrationError, migrate, validateMigrations, type Migration } from '../../src/data/migrate';
import { USER_MIGRATIONS } from '../../src/data/migrations';
import { emptyDatabase, migratedDatabase } from '../../test-support/testDatabase';

const step = (version: number, sql: string): Migration => ({ version, name: `step ${version}`, sql });

describe('migration list', () => {
  test('the real migrations are numbered 1, 2, 3… with no gaps', () => {
    expect(() => validateMigrations(USER_MIGRATIONS)).not.toThrow();
  });

  test('rejects gaps, repeats and empty steps', () => {
    expect(() => validateMigrations([step(1, 'SELECT 1'), step(3, 'SELECT 1')])).toThrow(MigrationError);
    expect(() => validateMigrations([step(1, 'SELECT 1'), step(1, 'SELECT 1')])).toThrow(MigrationError);
    expect(() => validateMigrations([step(1, '  ')])).toThrow(MigrationError);
  });
});

describe('migrate', () => {
  test('builds the full schema on a new database', async () => {
    const { db } = await migratedDatabase();
    const tables = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    expect(tables.map((t) => t.name)).toEqual([
      'child_profiles',
      'child_settings',
      'family',
      'lesson_progress',
      'lesson_step_results',
      'schema_migrations',
    ]);
    const family = await db.first<{ language: string; active_child_id: string | null }>(
      'SELECT * FROM family',
    );
    expect(family).toMatchObject({ language: 'mr-IN', active_child_id: null });
  });

  test('records each step that was applied', async () => {
    const { db } = await migratedDatabase();
    const rows = await db.all<{ version: number }>('SELECT version FROM schema_migrations');
    expect(rows.map((r) => r.version)).toEqual(USER_MIGRATIONS.map((m) => m.version));
  });

  test('running again does nothing', async () => {
    const { db } = await migratedDatabase();
    const result = await migrate(db, USER_MIGRATIONS);
    expect(result).toEqual({ from: USER_MIGRATIONS.length, to: USER_MIGRATIONS.length, applied: [] });
  });

  test('upgrades an existing database by applying only the new steps, keeping its data', async () => {
    const { db } = await migratedDatabase();
    await db.run(
      `INSERT INTO child_profiles (id, nickname, age_months, age_recorded_at, avatar_id, sort_order, created_at, updated_at)
       VALUES ('c1', 'Anu', 48, 'x', 'teal', 1, 'x', 'x')`,
    );
    const next: Migration = step(
      USER_MIGRATIONS.length + 1,
      'ALTER TABLE child_settings ADD COLUMN note TEXT',
    );
    const result = await migrate(db, [...USER_MIGRATIONS, next]);
    expect(result.applied).toEqual([next.name]);
    expect(await db.first('SELECT nickname FROM child_profiles WHERE id = ?', ['c1'])).toEqual({
      nickname: 'Anu',
    });
    const columns = await db.all<{ name: string }>('SELECT name FROM pragma_table_info(?)', [
      'child_settings',
    ]);
    expect(columns.map((c) => c.name)).toContain('note');
  });

  test('a failing step is undone completely and the database stays at the last good step', async () => {
    const { db } = await migratedDatabase();
    const bad: Migration = step(
      USER_MIGRATIONS.length + 1,
      'CREATE TABLE half_done (a INTEGER); INSERT INTO no_such_table VALUES (1);',
    );
    await expect(migrate(db, [...USER_MIGRATIONS, bad])).rejects.toMatchObject({ code: 'failed' });
    const leftover = await db.all("SELECT name FROM sqlite_master WHERE name = 'half_done'");
    expect(leftover).toEqual([]);
    const version = await db.first<{ v: number }>('SELECT MAX(version) AS v FROM schema_migrations');
    expect(version?.v).toBe(USER_MIGRATIONS.length);
  });

  test('refuses a database made by a newer version of the app and leaves it untouched', async () => {
    const { db } = await migratedDatabase();
    await db.run("INSERT INTO schema_migrations (version, name, applied_at) VALUES (99, 'future', 'x')");
    await expect(migrate(db, USER_MIGRATIONS)).rejects.toMatchObject({ code: 'database-too-new' });
    const rows = await db.all('SELECT version FROM schema_migrations');
    expect(rows).toHaveLength(USER_MIGRATIONS.length + 1);
  });
});

describe('transactions', () => {
  test('everything inside is undone if anything throws', async () => {
    const { db } = emptyDatabase();
    await db.exec('CREATE TABLE t (a INTEGER)');
    await expect(
      db.transaction(async (tx) => {
        await tx.run('INSERT INTO t VALUES (1)');
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.all('SELECT * FROM t')).toEqual([]);
  });

  test('transactions started together run one after another, not mixed', async () => {
    const { db } = emptyDatabase();
    await db.exec('CREATE TABLE t (a INTEGER)');
    const slow = db.transaction(async (tx) => {
      await tx.run('INSERT INTO t VALUES (1)');
      await new Promise((resolve) => setTimeout(resolve, 20));
      await tx.run('INSERT INTO t VALUES (2)');
    });
    const quick = db.transaction(async (tx) => {
      await tx.run('INSERT INTO t VALUES (3)');
    });
    await Promise.all([slow, quick]);
    const rows = await db.all<{ a: number }>('SELECT a FROM t ORDER BY rowid');
    expect(rows.map((r) => r.a)).toEqual([1, 2, 3]);
  });
});
