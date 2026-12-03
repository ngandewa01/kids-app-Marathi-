import { getFamily, setLanguage } from '../../src/data/repositories/family';
import {
  ProfileError,
  createProfile,
  deleteProfile,
  getProfile,
  listProfiles,
  setActiveChild,
  updateProfile,
} from '../../src/data/repositories/profiles';
import { CHILD_OWNED_TABLES } from '../../src/data/migrations';
import { MAX_PROFILES } from '../../src/domain/profile';
import { migratedDatabase } from '../../test-support/testDatabase';

const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };
const bala = { nickname: 'Bala', ageMonths: 72, avatarId: 'blue' };
const NOW = new Date('2026-12-03T10:00:00Z');

async function setup() {
  return migratedDatabase();
}

describe('creating profiles', () => {
  test('saves a profile with only a nickname, age and avatar, and makes the first one active', async () => {
    const { db } = await setup();
    const profile = await createProfile(db, anu, { now: NOW, id: 'c1' });
    expect(profile).toEqual({
      id: 'c1',
      nickname: 'Anu',
      ageMonths: 48,
      ageRecordedAt: NOW.toISOString(),
      avatarId: 'teal',
    });
    expect(await listProfiles(db)).toEqual([profile]);
    expect((await getFamily(db)).activeChildId).toBe('c1');
  });

  test('the table holds no other personal details', async () => {
    const { db } = await setup();
    const columns = await db.all<{ name: string }>('SELECT name FROM pragma_table_info(?)', [
      'child_profiles',
    ]);
    expect(columns.map((c) => c.name).sort()).toEqual(
      [
        'age_months',
        'age_recorded_at',
        'avatar_id',
        'created_at',
        'family_id',
        'id',
        'nickname',
        'sort_order',
        'updated_at',
      ].sort(),
    );
  });

  test('supports several independent profiles under one family, in the order they were added', async () => {
    const { db } = await setup();
    await createProfile(db, anu, { id: 'c1' });
    await createProfile(db, bala, { id: 'c2' });
    expect((await listProfiles(db)).map((p) => p.id)).toEqual(['c1', 'c2']);
    expect((await getFamily(db)).activeChildId).toBe('c1');
  });

  test('rejects bad input with a clear reason and saves nothing', async () => {
    const { db } = await setup();
    await expect(createProfile(db, { ...anu, nickname: '   ' })).rejects.toMatchObject({
      code: 'invalid-nickname',
    });
    await expect(createProfile(db, { ...anu, ageMonths: 5 })).rejects.toMatchObject({ code: 'invalid-age' });
    await expect(createProfile(db, { ...anu, avatarId: 'nope' })).rejects.toMatchObject({
      code: 'invalid-avatar',
    });
    expect(await listProfiles(db)).toEqual([]);
  });

  test('rejects a duplicate nickname, ignoring capitals', async () => {
    const { db } = await setup();
    await createProfile(db, anu);
    await expect(createProfile(db, { ...anu, nickname: 'ANU' })).rejects.toMatchObject({
      code: 'duplicate-nickname',
    });
    expect(await listProfiles(db)).toHaveLength(1);
  });

  test('stops at the profile limit', async () => {
    const { db } = await setup();
    for (let i = 0; i < MAX_PROFILES; i += 1) await createProfile(db, { ...anu, nickname: `Child ${i}` });
    await expect(createProfile(db, { ...anu, nickname: 'One more' })).rejects.toMatchObject({
      code: 'limit-reached',
    });
    expect(await listProfiles(db)).toHaveLength(MAX_PROFILES);
  });

  test('two creations started at the same time cannot both take the last place', async () => {
    const { db } = await setup();
    for (let i = 0; i < MAX_PROFILES - 1; i += 1) await createProfile(db, { ...anu, nickname: `Child ${i}` });
    const results = await Promise.allSettled([
      createProfile(db, { ...anu, nickname: 'X' }),
      createProfile(db, { ...anu, nickname: 'Y' }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await listProfiles(db)).toHaveLength(MAX_PROFILES);
  });

  test('keeps Marathi nicknames intact', async () => {
    const { db } = await setup();
    const profile = await createProfile(db, { ...anu, nickname: 'अनघा' });
    expect((await getProfile(db, profile.id))?.nickname).toBe('अनघा');
  });
});

describe('editing profiles', () => {
  test('changes the fields and restarts the age date only when the age changes', async () => {
    const { db } = await setup();
    await createProfile(db, anu, { id: 'c1', now: NOW });
    const later = new Date('2027-03-03T10:00:00Z');

    const renamed = await updateProfile(db, 'c1', { ...anu, nickname: 'Anuja' }, { now: later });
    expect(renamed.ageRecordedAt).toBe(NOW.toISOString());

    const older = await updateProfile(db, 'c1', { ...anu, nickname: 'Anuja', ageMonths: 54 }, { now: later });
    expect(older.ageRecordedAt).toBe(later.toISOString());
    expect((await getProfile(db, 'c1'))?.ageMonths).toBe(54);
  });

  test('a profile can keep its own nickname but cannot take another profile’s', async () => {
    const { db } = await setup();
    await createProfile(db, anu, { id: 'c1' });
    await createProfile(db, bala, { id: 'c2' });
    await expect(updateProfile(db, 'c1', anu)).resolves.toBeDefined();
    await expect(updateProfile(db, 'c1', { ...anu, nickname: 'bala' })).rejects.toMatchObject({
      code: 'duplicate-nickname',
    });
  });

  test('reports a missing profile', async () => {
    const { db } = await setup();
    await expect(updateProfile(db, 'nope', anu)).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('active child', () => {
  test('can be changed and cleared, and must exist', async () => {
    const { db } = await setup();
    await createProfile(db, anu, { id: 'c1' });
    await createProfile(db, bala, { id: 'c2' });
    await setActiveChild(db, 'c2');
    expect((await getFamily(db)).activeChildId).toBe('c2');
    await setActiveChild(db, null);
    expect((await getFamily(db)).activeChildId).toBeNull();
    await expect(setActiveChild(db, 'ghost')).rejects.toBeInstanceOf(ProfileError);
  });
});

describe('deleting profiles', () => {
  async function withChildData() {
    const made = await setup();
    const { db } = made;
    await createProfile(db, anu, { id: 'c1' });
    await createProfile(db, bala, { id: 'c2' });
    for (const id of ['c1', 'c2']) {
      await db.run(
        "INSERT INTO child_settings (child_id, key, value, updated_at) VALUES (?, 'k', 'v', 'x')",
        [id],
      );
    }
    return made;
  }

  test('removes the profile and all of that child’s data, and nobody else’s', async () => {
    const { db } = await withChildData();
    await deleteProfile(db, 'c1');
    expect((await listProfiles(db)).map((p) => p.id)).toEqual(['c2']);
    expect(await db.all('SELECT child_id FROM child_settings')).toEqual([{ child_id: 'c2' }]);
  });

  test('clears the active child when the active child is deleted, and only then', async () => {
    const { db } = await withChildData();
    await deleteProfile(db, 'c2');
    expect((await getFamily(db)).activeChildId).toBe('c1');
    await deleteProfile(db, 'c1');
    expect((await getFamily(db)).activeChildId).toBeNull();
  });

  test('is all-or-nothing: if any step fails, nothing is deleted', async () => {
    const { db, raw } = await withChildData();
    // Make the final step fail: a trigger that blocks deleting the profile row itself.
    raw.exec(
      "CREATE TRIGGER block_delete BEFORE DELETE ON child_profiles BEGIN SELECT RAISE(ABORT, 'blocked'); END",
    );
    await expect(deleteProfile(db, 'c1')).rejects.toThrow('blocked');
    expect((await listProfiles(db)).map((p) => p.id)).toEqual(['c1', 'c2']);
    expect(await db.all('SELECT child_id FROM child_settings ORDER BY child_id')).toEqual([
      { child_id: 'c1' },
      { child_id: 'c2' },
    ]);
    expect((await getFamily(db)).activeChildId).toBe('c1');
  });

  test('still removes the child’s data if foreign-key cascades are off', async () => {
    const { db, raw } = await withChildData();
    raw.exec('PRAGMA foreign_keys = OFF');
    await deleteProfile(db, 'c1');
    expect(await db.all("SELECT child_id FROM child_settings WHERE child_id = 'c1'")).toEqual([]);
  });

  test('reports a missing profile and changes nothing', async () => {
    const { db } = await withChildData();
    await expect(deleteProfile(db, 'ghost')).rejects.toMatchObject({ code: 'not-found' });
    expect(await listProfiles(db)).toHaveLength(2);
  });
});

describe('child data guard', () => {
  test('every table with a child_id column is listed for deletion and cascades from child_profiles', async () => {
    const { db } = await setup();
    const tables = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    );
    const owners: string[] = [];
    for (const { name } of tables) {
      const columns = await db.all<{ name: string }>('SELECT name FROM pragma_table_info(?)', [name]);
      if (columns.some((c) => c.name === 'child_id')) owners.push(name);
    }
    expect(owners.sort()).toEqual([...CHILD_OWNED_TABLES].sort());

    for (const table of owners) {
      const keys = await db.all<{ table: string; from: string; on_delete: string }>(
        'SELECT "table", "from", on_delete FROM pragma_foreign_key_list(?)',
        [table],
      );
      expect(keys).toContainEqual({ table: 'child_profiles', from: 'child_id', on_delete: 'CASCADE' });
    }
  });
});

describe('language', () => {
  test('is saved, and only registered languages are accepted', async () => {
    const { db } = await setup();
    expect((await getFamily(db)).language).toBe('mr-IN');
    await setLanguage(db, 'en-IN');
    expect((await getFamily(db)).language).toBe('en-IN');
    await expect(setLanguage(db, 'fr-FR')).rejects.toThrow('Unknown language');
    expect((await getFamily(db)).language).toBe('en-IN');
  });

  test('a saved language that the app no longer supports falls back to the default', async () => {
    const { db } = await setup();
    await db.run("UPDATE family SET language = 'xx-XX' WHERE id = 1");
    expect((await getFamily(db)).language).toBe('mr-IN');
  });
});
