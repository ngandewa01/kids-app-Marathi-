import { useLanguage } from '../../src/i18n';
import { createDataStore } from '../../src/data/store';
import { getLessonProgress } from '../../src/data/repositories/lessonProgress';
import { playActivity, engineFor } from '../../test-support/lessons';
import { migratedDatabase } from '../../test-support/testDatabase';

jest.mock('../../src/data/openUserDatabase', () => ({ openUserDatabase: jest.fn() }));

beforeEach(() => {
  useLanguage.setState({ language: 'mr-IN' });
});

async function ready() {
  const { db } = await migratedDatabase();
  const store = createDataStore(async () => db);
  await store.getState().init();
  const anu = await store.getState().addProfile({ nickname: 'Anu', ageMonths: 48, avatarId: 'teal' });
  const bala = await store.getState().addProfile({ nickname: 'Bala', ageMonths: 72, avatarId: 'blue' });
  return { db, store, anu, bala };
}

describe('lesson progress in the data store', () => {
  it('starts with no progress', async () => {
    const { store } = await ready();
    expect(store.getState().progress).toEqual({});
  });

  it('shows the active child’s progress, and switches with the active child', async () => {
    const { store, anu, bala } = await ready();
    const engine = engineFor('swar-01');
    await store.getState().startLesson({ childId: anu.id, lessonId: 'swar-01', contentHash: 'h1' }, engine);
    expect(store.getState().activeChildId).toBe(anu.id); // the first profile is active
    expect(Object.keys(store.getState().progress)).toEqual(['swar-01']);
    expect(store.getState().progress['swar-01']).toMatchObject({ status: 'in_progress', attempts: 1 });

    await store.getState().chooseChild(bala.id);
    expect(store.getState().progress).toEqual({}); // Bala has none
    await store.getState().chooseChild(anu.id);
    expect(store.getState().progress['swar-01'].attempts).toBe(1);
  });

  it('keeps saving for the child who started the lesson after another child is chosen', async () => {
    const { db, store, anu, bala } = await ready();
    const engine = engineFor('swar-01');
    const session = { childId: anu.id, lessonId: 'swar-01', contentHash: 'h1' };
    let { run } = await store.getState().startLesson(session, engine);
    await store.getState().chooseChild(bala.id);
    run = await store.getState().continueLesson(session, engine, run); // welcome -> introduction
    expect((await getLessonProgress(db, anu.id, 'swar-01'))?.currentStepKey).toBe('introduction');
    expect(await getLessonProgress(db, bala.id, 'swar-01')).toBeUndefined();
    expect(store.getState().progress).toEqual({}); // the screen shows Bala, who has none
    expect(run.stepKey).toBe('introduction');
  });

  it('reflects a finished lesson and then a replay, keeping the best stars', async () => {
    const { store, anu } = await ready();
    const engine = engineFor('swar-01');
    const session = { childId: anu.id, lessonId: 'swar-01', contentHash: 'h1' };
    let { run } = await store.getState().startLesson(session, engine);
    while (run.status === 'running') {
      run = await store.getState().continueLesson(session, engine, playActivity(engine, run));
    }
    expect(store.getState().progress['swar-01']).toMatchObject({ status: 'completed', bestStars: 3 });

    const replay = await store.getState().startLesson(session, engine);
    expect(store.getState().progress['swar-01']).toMatchObject({
      status: 'in_progress',
      attempts: 2,
      bestStars: 3,
    });

    expect(replay.run.stepKey).toBe('welcome');
  });

  it('removes a deleted child’s progress from the screen and from the database', async () => {
    const { db, store, anu } = await ready();
    await store
      .getState()
      .startLesson({ childId: anu.id, lessonId: 'swar-01', contentHash: 'h1' }, engineFor('swar-01'));
    await store.getState().removeProfile(anu.id);
    expect(store.getState().progress).toEqual({});
    expect(await db.all('SELECT * FROM lesson_progress')).toEqual([]);
  });
});
