import { useLanguage } from '../../src/i18n';
import { createDataStore } from '../../src/data/store';
import { migratedDatabase } from '../../test-support/testDatabase';

jest.mock('../../src/data/openUserDatabase', () => ({ openUserDatabase: jest.fn() }));

const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };

beforeEach(() => {
  useLanguage.setState({ language: 'mr-IN' });
});

describe('data store', () => {
  test('opens the database and loads an empty family', async () => {
    const { db } = await migratedDatabase();
    const store = createDataStore(async () => db);
    expect(store.getState().status).toBe('idle');
    await store.getState().init();
    expect(store.getState()).toMatchObject({
      status: 'ready',
      profiles: [],
      activeChildId: null,
      language: 'mr-IN',
    });
  });

  test('keeps profiles and the active child in step with what is saved', async () => {
    const { db } = await migratedDatabase();
    const store = createDataStore(async () => db);
    await store.getState().init();

    const a = await store.getState().addProfile(anu);
    const b = await store.getState().addProfile({ ...anu, nickname: 'Bala' });
    expect(store.getState().profiles.map((p) => p.nickname)).toEqual(['Anu', 'Bala']);
    expect(store.getState().activeChildId).toBe(a.id);

    await store.getState().chooseChild(b.id);
    expect(store.getState().activeChildId).toBe(b.id);

    await store.getState().editProfile(b.id, { ...anu, nickname: 'Balu' });
    expect(store.getState().profiles[1].nickname).toBe('Balu');

    await store.getState().removeProfile(b.id);
    expect(store.getState().profiles.map((p) => p.id)).toEqual([a.id]);
    expect(store.getState().activeChildId).toBeNull();
  });

  test('profiles and the language are still there after the app restarts', async () => {
    const { db } = await migratedDatabase();
    const first = createDataStore(async () => db);
    await first.getState().init();
    await first.getState().addProfile(anu);
    await first.getState().changeLanguage('en-IN');
    expect(useLanguage.getState().language).toBe('en-IN');

    // A restart: a brand new store and interface language, opening the same saved database.
    useLanguage.setState({ language: 'mr-IN' });
    const second = createDataStore(async () => db);
    await second.getState().init();
    expect(second.getState().profiles.map((p) => p.nickname)).toEqual(['Anu']);
    expect(second.getState().language).toBe('en-IN');
    expect(useLanguage.getState().language).toBe('en-IN');
  });

  test('reports a failure to open, and recovers when retried', async () => {
    const { db } = await migratedDatabase();
    let fail = true;
    const store = createDataStore(async () => {
      if (fail) throw new Error('disk full');
      return db;
    });
    await store.getState().init();
    expect(store.getState()).toMatchObject({ status: 'error', error: 'disk full' });
    fail = false;
    await store.getState().init();
    expect(store.getState().status).toBe('ready');
  });

  test('rejects a language the app does not have, and keeps the current one', async () => {
    const { db } = await migratedDatabase();
    const store = createDataStore(async () => db);
    await store.getState().init();
    await expect(store.getState().changeLanguage('fr-FR')).rejects.toThrow();
    expect(store.getState().language).toBe('mr-IN');
  });
});
