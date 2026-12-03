import { mkdtempSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from '../../src/data/db';
import { createDataStore } from '../../src/data/store';
import { migrate } from '../../src/data/migrate';
import { USER_MIGRATIONS } from '../../src/data/migrations';
import {
  ChildSettingError,
  listChildSettings,
  setChildSetting,
} from '../../src/data/repositories/childSettings';
import { createProfile, deleteProfile } from '../../src/data/repositories/profiles';
import { migratedDatabase, nodeDriver } from '../../test-support/testDatabase';
import {
  DEFAULT_SOUND_SETTINGS,
  SOUND_SETTING_KEYS,
  encodeSetting,
  parseSoundSettings,
} from '../../src/audio/settings';

const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };
const bala = { nickname: 'Bala', ageMonths: 72, avatarId: 'blue' };
const chitra = { nickname: 'Chitra', ageMonths: 60, avatarId: 'pink' };

async function twoChildren() {
  const { db } = await migratedDatabase();
  const a = await createProfile(db, anu, { id: 'c1' });
  const b = await createProfile(db, bala, { id: 'c2' });
  return { db, a, b };
}

describe('the repository', () => {
  it('a child with no rows has no settings, so the defaults apply', async () => {
    const { db } = await twoChildren();
    expect(await listChildSettings(db, 'c1')).toEqual([]);
    expect(parseSoundSettings(await listChildSettings(db, 'c1'))).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it("saves, replaces and lists one child's settings", async () => {
    const { db } = await twoChildren();
    await setChildSetting(db, 'c1', 'audio.narration', '0', new Date('2026-12-03T10:00:00Z'));
    await setChildSetting(db, 'c1', 'audio.enabled', '1');
    await setChildSetting(db, 'c1', 'audio.narration', '1', new Date('2026-12-03T11:00:00Z'));
    expect(await listChildSettings(db, 'c1')).toEqual([
      { key: 'audio.enabled', value: '1' },
      { key: 'audio.narration', value: '1' },
    ]);
    const row = await db.first<{ updated_at: string }>(
      'SELECT updated_at FROM child_settings WHERE key = ?',
      ['audio.narration'],
    );
    expect(row?.updated_at).toBe('2026-12-03T11:00:00.000Z');
  });

  it('refuses a malformed key and an unknown child, and writes nothing', async () => {
    const { db } = await twoChildren();
    await expect(setChildSetting(db, 'c1', 'Audio', '1')).rejects.toBeInstanceOf(ChildSettingError);
    await expect(setChildSetting(db, 'c1', 'audio.', '1')).rejects.toMatchObject({ code: 'invalid-key' });
    await expect(setChildSetting(db, 'nobody', 'audio.enabled', '1')).rejects.toMatchObject({
      code: 'child-not-found',
    });
    expect(await db.all('SELECT * FROM child_settings')).toEqual([]);
  });

  it('knows nothing about audio', () => {
    expect(
      readFileSync('src/data/repositories/childSettings.ts', 'utf8').replace(/\/\*\*[\s\S]*?\*\//, ''),
    ).not.toMatch(/audio|sound/i);
  });
});

describe("each child's sound settings are independent (R1)", () => {
  it('changing one child never touches another', async () => {
    const { db } = await twoChildren();
    await setChildSetting(db, 'c1', SOUND_SETTING_KEYS.narration, encodeSetting(false));
    await setChildSetting(db, 'c1', SOUND_SETTING_KEYS.autoNarrate, encodeSetting(true));
    await setChildSetting(db, 'c2', SOUND_SETTING_KEYS.enabled, encodeSetting(false));
    expect(parseSoundSettings(await listChildSettings(db, 'c1'))).toEqual({
      ...DEFAULT_SOUND_SETTINGS,
      narration: false,
      autoNarrate: true,
    });
    expect(parseSoundSettings(await listChildSettings(db, 'c2'))).toEqual({
      ...DEFAULT_SOUND_SETTINGS,
      enabled: false,
    });
    // a third child, created later, starts from the defaults
    await createProfile(db, chitra, { id: 'c3' });
    expect(parseSoundSettings(await listChildSettings(db, 'c3'))).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it("deleting a child removes only that child's settings", async () => {
    const { db } = await twoChildren();
    await setChildSetting(db, 'c1', 'audio.enabled', '0');
    await setChildSetting(db, 'c2', 'audio.enabled', '0');
    await deleteProfile(db, 'c1');
    expect(await listChildSettings(db, 'c1')).toEqual([]);
    expect(await listChildSettings(db, 'c2')).toEqual([{ key: 'audio.enabled', value: '0' }]);
  });

  it('survives closing and reopening the database file (a restart)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'settings-'));
    const file = join(dir, 'user.db');
    let raw = new DatabaseSync(file);
    raw.exec('PRAGMA foreign_keys = ON');
    let db = createDatabase(nodeDriver(raw));
    await migrate(db, USER_MIGRATIONS);
    await createProfile(db, anu, { id: 'c1' });
    await createProfile(db, bala, { id: 'c2' });
    await setChildSetting(db, 'c1', 'audio.narration', '0');
    await setChildSetting(db, 'c2', 'audio.autoNarrate', '1');
    raw.close();

    raw = new DatabaseSync(file);
    raw.exec('PRAGMA foreign_keys = ON');
    db = createDatabase(nodeDriver(raw));
    await migrate(db, USER_MIGRATIONS); // opening again applies nothing new: no migration was added for settings
    expect(parseSoundSettings(await listChildSettings(db, 'c1')).narration).toBe(false);
    expect(parseSoundSettings(await listChildSettings(db, 'c1')).autoNarrate).toBe(false);
    expect(parseSoundSettings(await listChildSettings(db, 'c2')).autoNarrate).toBe(true);
    raw.close();
  });

  it('no migration was added: the schema version is unchanged by the sound settings', () => {
    expect(USER_MIGRATIONS.map((m) => m.version)).toEqual([1, 2]);
  });
});

describe('through the data store', () => {
  it("reads and writes one child's settings; a failed write throws and saves nothing", async () => {
    const { db } = await twoChildren();
    const store = createDataStore(async () => db);
    await store.getState().init();
    await store.getState().writeChildSetting('c1', 'audio.narration', '0');
    expect(await store.getState().readChildSettings('c1')).toEqual([{ key: 'audio.narration', value: '0' }]);
    expect(await store.getState().readChildSettings('c2')).toEqual([]);
    await expect(store.getState().writeChildSetting('c1', 'bad key', '1')).rejects.toBeInstanceOf(
      ChildSettingError,
    );
    expect(await store.getState().readChildSettings('c1')).toEqual([{ key: 'audio.narration', value: '0' }]);
  });
});
