import { migrate } from '../../src/data/migrate';
import { CHILD_OWNED_TABLES, USER_MIGRATIONS } from '../../src/data/migrations';
import {
  ProgressError,
  beginLesson,
  completeLesson,
  getLessonProgress,
  listLessonProgress,
  listStepResults,
  saveCheckpoint,
} from '../../src/data/repositories/lessonProgress';
import { createProfile, deleteProfile } from '../../src/data/repositories/profiles';
import { migratedDatabase } from '../../test-support/testDatabase';

const KEYS = ['welcome', 'introduction', 'guided_practice', 'independent_practice', 'review', 'completion'];
const T1 = new Date('2026-12-03T10:00:00Z');
const T2 = new Date('2026-12-04T10:00:00Z');
const T3 = new Date('2026-12-05T10:00:00Z');
const guided = { stepKey: 'guided_practice', correctFirstTry: 4, total: 5, missedItemIds: ['swar.a'] };
const independent = { stepKey: 'independent_practice', correctFirstTry: 5, total: 5, missedItemIds: [] };

async function twoChildren() {
  const made = await migratedDatabase();
  await createProfile(made.db, { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' }, { id: 'c1' });
  await createProfile(made.db, { nickname: 'Bala', ageMonths: 72, avatarId: 'blue' }, { id: 'c2' });
  return made;
}
const begin = (db: Parameters<typeof beginLesson>[0], child: string, lesson: string, hash = 'h1', now = T1) =>
  beginLesson(db, child, lesson, { contentHash: hash, stepKeys: KEYS, now });

describe('migration 002 on a database that already holds data', () => {
  it('adds the progress tables and keeps everything that was there', async () => {
    const { db } = await migratedDatabase([USER_MIGRATIONS[0]]); // a version-1 database
    await createProfile(db, { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' }, { id: 'c1' });
    await createProfile(db, { nickname: 'Bala', ageMonths: 72, avatarId: 'blue' }, { id: 'c2' });
    await db.run(
      "INSERT INTO child_settings (child_id, key, value, updated_at) VALUES ('c1', 'k', 'v', 'x')",
    );
    await db.run("UPDATE family SET language = 'en-IN'");

    const result = await migrate(db, USER_MIGRATIONS);
    expect(result).toMatchObject({ from: 1, to: 2 });
    expect(result.applied).toHaveLength(1);

    expect(await db.all('SELECT id, nickname FROM child_profiles ORDER BY id')).toEqual([
      { id: 'c1', nickname: 'Anu' },
      { id: 'c2', nickname: 'Bala' },
    ]);
    expect(await db.all('SELECT child_id, key FROM child_settings')).toEqual([{ child_id: 'c1', key: 'k' }]);
    expect(await db.first('SELECT language, active_child_id FROM family')).toEqual({
      language: 'en-IN',
      active_child_id: 'c1',
    });
    expect(await db.all('SELECT * FROM lesson_progress')).toEqual([]);
    expect(await db.all('SELECT * FROM lesson_step_results')).toEqual([]);
    expect(await db.all('SELECT version FROM schema_migrations ORDER BY version')).toEqual([
      { version: 1 },
      { version: 2 },
    ]);
  });

  it('lists the new tables among the tables that hold a child’s data', () => {
    expect(CHILD_OWNED_TABLES).toEqual(['child_settings', 'lesson_progress', 'lesson_step_results']);
  });
});

describe('what the tables refuse', () => {
  it('rejects stars outside 0 to 3, an attempt count below 1, and a completed lesson with no date', async () => {
    const { db } = await twoChildren();
    const insert = (status: string, stars: number, attempts: number, completedAt: string | null) =>
      db.run(
        `INSERT INTO lesson_progress (child_id, lesson_id, status, current_step_key, best_stars, attempts, content_hash, completed_at, updated_at)
         VALUES ('c1', 'l${Math.random()}', ?, 'welcome', ?, ?, 'h', ?, 'x')`,
        [status, stars, attempts, completedAt],
      );
    await expect(insert('in_progress', 4, 1, null)).rejects.toThrow();
    await expect(insert('in_progress', -1, 1, null)).rejects.toThrow();
    await expect(insert('in_progress', 0, 0, null)).rejects.toThrow();
    await expect(insert('completed', 3, 1, null)).rejects.toThrow();
    await expect(insert('paused', 0, 1, null)).rejects.toThrow();
    await expect(insert('completed', 3, 1, '2026-12-03T10:00:00Z')).resolves.toBeDefined();
  });

  it('only allows step results for a lesson the child has progress in, and no more correct than total', async () => {
    const { db } = await twoChildren();
    const insert = (child: string, lesson: string, correct: number, total: number) =>
      db.run(
        "INSERT INTO lesson_step_results (child_id, lesson_id, step_key, correct_first_try, total, updated_at) VALUES (?, ?, 'guided_practice', ?, ?, 'x')",
        [child, lesson, correct, total],
      );
    await expect(insert('c1', 'swar-01', 1, 1)).rejects.toThrow(); // no progress row yet
    await begin(db, 'c1', 'swar-01');
    await expect(insert('c1', 'swar-01', 6, 5)).rejects.toThrow();
    await expect(insert('c1', 'swar-01', 5, 5)).resolves.toBeDefined();
  });
});

describe('starting a lesson', () => {
  it('the first start is attempt 1 from the first step', async () => {
    const { db } = await twoChildren();
    const result = await begin(db, 'c1', 'swar-01');
    expect(result).toEqual({ started: 'new', attempts: 1, resume: null });
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toEqual({
      lessonId: 'swar-01',
      status: 'in_progress',
      currentStepKey: 'welcome',
      bestStars: 0,
      attempts: 1,
      contentHash: 'h1',
      completedAt: null,
      updatedAt: T1.toISOString(),
    });
  });

  it('resuming an interrupted attempt does not change the attempt count, and rebuilds where it was', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
      now: T2,
    });
    const again = await begin(db, 'c1', 'swar-01', 'h1', T3);
    expect(again).toEqual({
      started: 'resumed',
      attempts: 1,
      resume: {
        stepKey: 'independent_practice',
        missedItemIds: ['swar.a'],
        scored: { correctFirstTry: 4, total: 5 },
      },
    });
    // resuming writes nothing, not even the update time
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.updatedAt).toBe(T2.toISOString());
    // and doing it again and again still counts one attempt
    for (let i = 0; i < 3; i += 1) await begin(db, 'c1', 'swar-01');
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.attempts).toBe(1);
  });

  it('replaying a completed lesson is a new attempt: count + 1, step results cleared, best and date kept', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
      now: T1,
    });
    await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 3,
      finalStepKey: 'completion',
      stepResult: independent,
      now: T2,
    });
    expect(await listStepResults(db, 'c1', 'swar-01')).toHaveLength(2); // kept after completion: the latest attempt

    const replay = await begin(db, 'c1', 'swar-01', 'h1', T3);
    expect(replay).toEqual({ started: 'replay', attempts: 2, resume: null });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      status: 'in_progress',
      currentStepKey: 'welcome',
      attempts: 2,
      bestStars: 3, // not cleared
      completedAt: T2.toISOString(), // not cleared
    });
  });

  it('restarts from step 1, keeping best stars and the attempt count, when the content hash changed', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    await db.run("UPDATE lesson_progress SET best_stars = 2, attempts = 4 WHERE lesson_id = 'swar-01'");
    const result = await begin(db, 'c1', 'swar-01', 'h2', T3);
    expect(result).toEqual({ started: 'restarted', reason: 'content-changed', attempts: 4, resume: null });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      currentStepKey: 'welcome',
      contentHash: 'h2',
      attempts: 4,
      bestStars: 2,
    });
  });

  it('restarts, with the same guarantees, when the saved step no longer exists', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    const fewerSteps = ['welcome', 'introduction', 'guided_practice', 'completion'];
    const result = await beginLesson(db, 'c1', 'swar-01', { contentHash: 'h1', stepKeys: fewerSteps });
    expect(result).toEqual({ started: 'restarted', reason: 'step-removed', attempts: 1, resume: null });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
  });

  it('a lesson can be replayed again and again, counting each', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    for (let n = 2; n <= 4; n += 1) {
      await completeLesson(db, 'c1', 'swar-01', { contentHash: 'h1', stars: 2, finalStepKey: 'completion' });
      expect((await begin(db, 'c1', 'swar-01')).attempts).toBe(n);
    }
  });

  it('refuses a child that does not exist and bad input, and saves nothing', async () => {
    const { db } = await twoChildren();
    await expect(begin(db, 'ghost', 'swar-01')).rejects.toMatchObject({ code: 'child-not-found' });
    await expect(beginLesson(db, 'c1', '', { contentHash: 'h', stepKeys: KEYS })).rejects.toMatchObject({
      code: 'invalid-input',
    });
    await expect(beginLesson(db, 'c1', 'swar-01', { contentHash: '', stepKeys: KEYS })).rejects.toMatchObject(
      { code: 'invalid-input' },
    );
    await expect(beginLesson(db, 'c1', 'swar-01', { contentHash: 'h', stepKeys: [] })).rejects.toMatchObject({
      code: 'invalid-input',
    });
    expect(await db.all('SELECT * FROM lesson_progress')).toEqual([]);
  });
});

describe('saving a step', () => {
  it('saves the next step and the finished step’s result together, and overwrites a repeated step', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: { ...guided, correctFirstTry: 5, missedItemIds: [] },
    });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([
      { stepKey: 'guided_practice', correctFirstTry: 5, total: 5, missedItemIds: [] },
    ]);
  });

  it('needs a started, unfinished lesson with the same content', async () => {
    const { db } = await twoChildren();
    const save = (hash = 'h1') =>
      saveCheckpoint(db, 'c1', 'swar-01', { contentHash: hash, stepKey: 'introduction' });
    await expect(save()).rejects.toMatchObject({ code: 'not-started' });
    await begin(db, 'c1', 'swar-01');
    await expect(save('other')).rejects.toMatchObject({ code: 'stale-content' });
    await completeLesson(db, 'c1', 'swar-01', { contentHash: 'h1', stars: 1, finalStepKey: 'completion' });
    await expect(save()).rejects.toMatchObject({ code: 'not-in-progress' });
  });

  it('refuses a result that cannot be true', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    const bad = (stepResult: typeof guided) =>
      saveCheckpoint(db, 'c1', 'swar-01', { contentHash: 'h1', stepKey: 'x', stepResult });
    await expect(bad({ ...guided, correctFirstTry: 6 })).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(bad({ ...guided, correctFirstTry: -1 })).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(bad({ ...guided, total: 1.5 })).rejects.toMatchObject({ code: 'invalid-input' });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
  });
});

describe('completing a lesson, stars and dates', () => {
  it('records completion, the best stars and the time', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    const done = await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 2,
      finalStepKey: 'completion',
      now: T2,
    });
    expect(done).toMatchObject({
      status: 'completed',
      bestStars: 2,
      completedAt: T2.toISOString(),
      currentStepKey: 'completion',
    });
  });

  it('best stars only go up: a worse replay never lowers them, a better one raises them', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await completeLesson(db, 'c1', 'swar-01', { contentHash: 'h1', stars: 3, finalStepKey: 'completion' });
    await begin(db, 'c1', 'swar-01');
    const worse = await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 1,
      finalStepKey: 'completion',
    });
    expect(worse.bestStars).toBe(3);

    await begin(db, 'c1', 'swar-02');
    await completeLesson(db, 'c1', 'swar-02', { contentHash: 'h1', stars: 1, finalStepKey: 'completion' });
    await begin(db, 'c1', 'swar-02');
    const better = await completeLesson(db, 'c1', 'swar-02', {
      contentHash: 'h1',
      stars: 2,
      finalStepKey: 'completion',
    });
    expect(better.bestStars).toBe(2);
  });

  it('completed_at is the latest successful completion, and starting a replay does not clear it', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01', 'h1', T1);
    await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 3,
      finalStepKey: 'completion',
      now: T1,
    });
    await begin(db, 'c1', 'swar-01', 'h1', T2);
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.completedAt).toBe(T1.toISOString()); // replay started, not finished
    await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 1,
      finalStepKey: 'completion',
      now: T3,
    });
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.completedAt).toBe(T3.toISOString()); // latest completion
  });

  it('abandoning a replay leaves the earlier completion and best stars in place', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 3,
      finalStepKey: 'completion',
      now: T1,
    });
    await begin(db, 'c1', 'swar-01', 'h1', T2); // replay started and never finished
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      status: 'in_progress',
      bestStars: 3,
      completedAt: T1.toISOString(),
    });
  });

  it('completing twice (a double tap) changes nothing the second time', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    const first = await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 2,
      finalStepKey: 'completion',
      now: T1,
    });
    const second = await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 3,
      finalStepKey: 'completion',
      now: T2,
    });
    expect(second).toEqual(first);
  });

  it('refuses impossible stars, an unstarted lesson, and stale content', async () => {
    const { db } = await twoChildren();
    const complete = (stars: number, hash = 'h1') =>
      completeLesson(db, 'c1', 'swar-01', { contentHash: hash, stars, finalStepKey: 'completion' });
    await expect(complete(2)).rejects.toMatchObject({ code: 'not-started' });
    await begin(db, 'c1', 'swar-01');
    for (const bad of [4, -1, 1.5, NaN])
      await expect(complete(bad)).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(complete(2, 'other')).rejects.toMatchObject({ code: 'stale-content' });
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.status).toBe('in_progress');
  });
});

describe('every child has their own progress', () => {
  it('two children on the same lesson stay independent', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await begin(db, 'c2', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    await completeLesson(db, 'c2', 'swar-01', { contentHash: 'h1', stars: 3, finalStepKey: 'completion' });
    await begin(db, 'c2', 'swar-01'); // child 2 replays: attempts 2

    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      status: 'in_progress',
      attempts: 1,
      bestStars: 0,
      currentStepKey: 'independent_practice',
    });
    expect(await getLessonProgress(db, 'c2', 'swar-01')).toMatchObject({
      status: 'in_progress',
      attempts: 2,
      bestStars: 3,
    });
    expect(await listStepResults(db, 'c1', 'swar-01')).toHaveLength(1);
    expect(await listStepResults(db, 'c2', 'swar-01')).toHaveLength(0);
    expect((await listLessonProgress(db, 'c1')).map((p) => p.lessonId)).toEqual(['swar-01']);
  });

  it('a child with nothing saved has no progress, and cannot read another child’s', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    expect(await listLessonProgress(db, 'c2')).toEqual([]);
    expect(await getLessonProgress(db, 'c2', 'swar-01')).toBeUndefined();
    expect(await listStepResults(db, 'c2', 'swar-01')).toEqual([]);
  });

  it('deleting a child removes only that child’s progress and step results', async () => {
    const { db } = await twoChildren();
    for (const child of ['c1', 'c2']) {
      await begin(db, child, 'swar-01');
      await saveCheckpoint(db, child, 'swar-01', {
        contentHash: 'h1',
        stepKey: 'independent_practice',
        stepResult: guided,
      });
    }
    await deleteProfile(db, 'c1');
    expect(await db.all('SELECT DISTINCT child_id FROM lesson_progress')).toEqual([{ child_id: 'c2' }]);
    expect(await db.all('SELECT DISTINCT child_id FROM lesson_step_results')).toEqual([{ child_id: 'c2' }]);
    expect(await listStepResults(db, 'c2', 'swar-01')).toHaveLength(1);
  });

  it('deletion still removes the progress if foreign-key cascades are off', async () => {
    const { db, raw } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    raw.exec('PRAGMA foreign_keys = OFF');
    await deleteProfile(db, 'c1');
    expect(await db.all('SELECT * FROM lesson_progress')).toEqual([]);
    expect(await db.all('SELECT * FROM lesson_step_results')).toEqual([]);
  });

  it('a new child with a deleted child’s nickname starts with nothing', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await completeLesson(db, 'c1', 'swar-01', { contentHash: 'h1', stars: 3, finalStepKey: 'completion' });
    await deleteProfile(db, 'c1');
    await createProfile(db, { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' }, { id: 'c3' });
    expect(await listLessonProgress(db, 'c3')).toEqual([]);
    expect(await begin(db, 'c3', 'swar-01')).toMatchObject({ started: 'new', attempts: 1 });
  });
});

describe('lessons that are no longer in the content', () => {
  it('keep their progress: it is never deleted, and other lessons carry on beside it', async () => {
    const { db } = await twoChildren();
    await begin(db, 'c1', 'removed.lesson');
    await completeLesson(db, 'c1', 'removed.lesson', {
      contentHash: 'h1',
      stars: 3,
      finalStepKey: 'completion',
    });
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    await begin(db, 'c1', 'swar-01', 'h2'); // restart of another lesson
    expect(await getLessonProgress(db, 'c1', 'removed.lesson')).toMatchObject({
      status: 'completed',
      bestStars: 3,
      attempts: 1,
    });
    expect((await listLessonProgress(db, 'c1')).map((p) => p.lessonId)).toEqual([
      'removed.lesson',
      'swar-01',
    ]);
  });
});

describe('a failed write leaves nothing half done', () => {
  const blockUpdates = (raw: { exec(sql: string): void }) =>
    raw.exec(
      "CREATE TRIGGER block_progress_update BEFORE UPDATE ON lesson_progress BEGIN SELECT RAISE(ABORT, 'blocked'); END",
    );

  it('a replay that fails keeps the old attempt count, results, best stars and status', async () => {
    const { db, raw } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    await completeLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stars: 3,
      finalStepKey: 'completion',
      now: T1,
    });
    const before = await getLessonProgress(db, 'c1', 'swar-01');

    blockUpdates(raw); // the results are cleared first, then the count update fails
    await expect(begin(db, 'c1', 'swar-01', 'h1', T2)).rejects.toThrow('blocked');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toEqual(before);
    expect(await listStepResults(db, 'c1', 'swar-01')).toHaveLength(1); // the results were NOT lost
  });

  it('a restart that fails changes neither the count nor the results', async () => {
    const { db, raw } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    await saveCheckpoint(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKey: 'independent_practice',
      stepResult: guided,
    });
    const before = await getLessonProgress(db, 'c1', 'swar-01');
    blockUpdates(raw);
    await expect(begin(db, 'c1', 'swar-01', 'h2')).rejects.toThrow('blocked');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toEqual(before);
    expect(await listStepResults(db, 'c1', 'swar-01')).toHaveLength(1);
  });

  it('a checkpoint that fails saves neither the position nor the result', async () => {
    const { db, raw } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    const before = await getLessonProgress(db, 'c1', 'swar-01');
    blockUpdates(raw);
    await expect(
      saveCheckpoint(db, 'c1', 'swar-01', {
        contentHash: 'h1',
        stepKey: 'independent_practice',
        stepResult: guided,
      }),
    ).rejects.toThrow('blocked');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toEqual(before);
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
  });

  it('a completion that fails leaves the lesson in progress with no stars', async () => {
    const { db, raw } = await twoChildren();
    await begin(db, 'c1', 'swar-01');
    blockUpdates(raw);
    await expect(
      completeLesson(db, 'c1', 'swar-01', {
        contentHash: 'h1',
        stars: 3,
        finalStepKey: 'completion',
        stepResult: independent,
      }),
    ).rejects.toThrow('blocked');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      status: 'in_progress',
      bestStars: 0,
      completedAt: null,
    });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
  });

  it('a failed first start leaves no row behind', async () => {
    const { db, raw } = await twoChildren();
    raw.exec(
      "CREATE TRIGGER block_progress_insert BEFORE INSERT ON lesson_progress BEGIN SELECT RAISE(ABORT, 'blocked'); END",
    );
    await expect(begin(db, 'c1', 'swar-01')).rejects.toThrow('blocked');
    expect(await listLessonProgress(db, 'c1')).toEqual([]);
  });

  it('errors are ProgressError with a code, so screens can tell them apart', async () => {
    const { db } = await twoChildren();
    const error = await begin(db, 'ghost', 'swar-01').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProgressError);
  });
});
