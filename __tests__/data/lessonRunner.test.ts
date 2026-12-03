import { continueLesson, startLesson, type LessonSession } from '../../src/data/lessonRunner';
import {
  getLessonProgress,
  listStepResults,
  saveCheckpoint,
  beginLesson,
} from '../../src/data/repositories/lessonProgress';
import { createProfile, setActiveChild } from '../../src/data/repositories/profiles';
import { playActivity, engineFor, noMistakes, type Mistakes } from '../../test-support/lessons';
import { migratedDatabase } from '../../test-support/testDatabase';

const session = (childId = 'c1', lessonId = 'swar-01', contentHash = 'h1'): LessonSession => ({
  childId,
  lessonId,
  contentHash,
});

async function setup() {
  const made = await migratedDatabase();
  await createProfile(made.db, { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' }, { id: 'c1' });
  await createProfile(made.db, { nickname: 'Bala', ageMonths: 72, avatarId: 'blue' }, { id: 'c2' });
  return made;
}

type Db = Awaited<ReturnType<typeof setup>>['db'];

/** Plays the current step and moves on, saving as the app will. */
async function playStep(
  db: Db,
  s: LessonSession,
  run: Awaited<ReturnType<typeof startLesson>>['run'],
  mistakes: Mistakes = noMistakes,
) {
  const engine = engineFor(s.lessonId);
  return continueLesson(db, s, engine, playActivity(engine, run, mistakes));
}

describe('playing a whole lesson with saving', () => {
  it('saves each step, and the completion with its stars', async () => {
    const { db } = await setup();
    const s = session();
    let { run } = await startLesson(db, s, engineFor('swar-01'));
    const seen: string[] = [run.stepKey];
    while (run.status === 'running') {
      run = await playStep(db, s, run);
      seen.push(run.stepKey);
      if (run.status === 'running')
        expect((await getLessonProgress(db, 'c1', 'swar-01'))?.currentStepKey).toBe(run.stepKey);
    }
    expect(seen).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'explore',
      'guided_practice',
      'independent_practice',
      'completion',
    ]);
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      status: 'completed',
      bestStars: 3,
      attempts: 1,
      currentStepKey: 'completion',
    });
    expect((await listStepResults(db, 'c1', 'swar-01')).map((r) => r.stepKey)).toEqual([
      'guided_practice',
      'independent_practice',
    ]);
  });
});

describe('an interrupted lesson', () => {
  it('resumes at the saved step with the same score and mistakes, and finishes with the same stars as an uninterrupted lesson', async () => {
    const mistakes: Mistakes = (id) => (id === 'swar.a' ? 1 : 0);
    const { db } = await setup();
    const s = session();

    // play up to the start of the independent practice, then "kill the app"
    let { run } = await startLesson(db, s, engineFor('swar-01'));
    while (run.stepKey !== 'independent_practice') run = await playStep(db, s, run, mistakes);
    const before = engineFor('swar-01').resumePoint(run);

    // a new start with a brand new engine, as after a restart
    const again = await startLesson(db, s, engineFor('swar-01', 99));
    expect(again.started).toBe('resumed');
    expect(again.attempts).toBe(1);
    expect(again.run.stepKey).toBe('independent_practice');
    expect(engineFor('swar-01').resumePoint(again.run)).toEqual(before);

    run = again.run;
    while (run.status === 'running') run = await playStep(db, s, run, mistakes);
    // the same lesson played in one go
    const engine = engineFor('swar-01');
    let straight = engine.start();
    while (straight.status === 'running')
      straight = engine.dispatch(playActivity(engine, straight, mistakes), { type: 'continue' });
    expect(run.stars).toBe(straight.stars);
    expect(run.scored).toEqual(straight.scored);
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.attempts).toBe(1);
  });

  it('keeps counting one attempt however often it is resumed', async () => {
    const { db } = await setup();
    const s = session();
    const { run } = await startLesson(db, s, engineFor('swar-01'));
    await playStep(db, s, run);
    for (let i = 0; i < 4; i += 1) {
      const resumed = await startLesson(db, s, engineFor('swar-01'));
      expect(resumed.started).toBe('resumed');
    }
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.attempts).toBe(1);
  });

  it('restarts from the first step when the lesson changed under it, keeping best stars and the attempt count', async () => {
    const { db } = await setup();
    const s = session();
    let { run } = await startLesson(db, s, engineFor('swar-01'));
    while (run.status === 'running') run = await playStep(db, s, run); // completed: 3 stars
    const replay = await startLesson(db, s, engineFor('swar-01')); // attempt 2
    run = await playStep(db, s, replay.run);
    run = await playStep(db, s, run); // part way through the replay

    const changed = await startLesson(db, session('c1', 'swar-01', 'h2'), engineFor('swar-01'));
    expect(changed).toMatchObject({ started: 'restarted', reason: 'content-changed', attempts: 2 });
    expect(changed.run.stepKey).toBe('welcome');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      bestStars: 3,
      attempts: 2,
      contentHash: 'h2',
      currentStepKey: 'welcome',
    });
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);
  });
});

describe('replaying', () => {
  it('a worse replay does not lower the best result and clears the old step results', async () => {
    const { db } = await setup();
    const s = session();
    let { run } = await startLesson(db, s, engineFor('swar-01'));
    while (run.status === 'running') run = await playStep(db, s, run);
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.bestStars).toBe(3);

    const replay = await startLesson(db, s, engineFor('swar-01'));
    expect(replay).toMatchObject({ started: 'replay', attempts: 2 });
    expect(replay.run.stepKey).toBe('welcome');
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]);

    run = replay.run;
    while (run.status === 'running') run = await playStep(db, s, run, () => 1); // a mistake on every question
    expect(run.stars).toBe(1);
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({
      status: 'completed',
      bestStars: 3,
      attempts: 2,
    });
  });
});

describe('when saving fails', () => {
  it('the step is not advanced and nothing is half saved; trying again works', async () => {
    const { db, raw } = await setup();
    const s = session();
    const engine = engineFor('swar-01');
    let { run } = await startLesson(db, s, engine);
    while (run.stepKey !== 'guided_practice') run = await playStep(db, s, run);
    const savedBefore = await getLessonProgress(db, 'c1', 'swar-01');
    const finished = playActivity(engine, run);

    raw.exec(
      "CREATE TRIGGER block_update BEFORE UPDATE ON lesson_progress BEGIN SELECT RAISE(ABORT, 'disk full'); END",
    );
    await expect(continueLesson(db, s, engine, finished)).rejects.toThrow('disk full');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toEqual(savedBefore);
    expect(await listStepResults(db, 'c1', 'swar-01')).toEqual([]); // the result was rolled back with the step

    raw.exec('DROP TRIGGER block_update');
    const next = await continueLesson(db, s, engine, finished); // the screen still holds the finished step
    expect(next.stepKey).toBe('independent_practice');
    expect(await listStepResults(db, 'c1', 'swar-01')).toHaveLength(1);
  });

  it('does nothing when the step is not finished yet', async () => {
    const { db } = await setup();
    const s = session();
    const engine = engineFor('swar-01');
    const { run } = await startLesson(db, s, engine);
    const moved = await continueLesson(db, s, engine, engine.dispatch(run, { type: 'continue' })); // introduction, not finished
    expect(moved.stepKey).toBe('introduction');
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.currentStepKey).toBe('welcome');
  });

  it('refuses a run that belongs to another lesson', async () => {
    const { db } = await setup();
    const other = engineFor('swar-02');
    const { run } = await startLesson(db, session('c1', 'swar-02'), other);
    await expect(continueLesson(db, session('c1', 'swar-01'), engineFor('swar-01'), run)).rejects.toThrow(
      /different lesson/,
    );
  });
});

describe('who the progress belongs to', () => {
  it('goes to the child who started the lesson, even if another child is made active meanwhile', async () => {
    const { db } = await setup();
    const s = session('c1');
    let { run } = await startLesson(db, s, engineFor('swar-01'));
    await setActiveChild(db, 'c2');
    run = await playStep(db, s, run);
    run = await playStep(db, s, run);
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.currentStepKey).toBe(run.stepKey);
    expect(await getLessonProgress(db, 'c2', 'swar-01')).toBeUndefined();
  });

  it('two children play the same lesson and keep separate results', async () => {
    const { db } = await setup();
    for (const [child, mistakes] of [
      ['c1', () => 0],
      ['c2', () => 1],
    ] as const) {
      const s = session(child);
      let { run } = await startLesson(db, s, engineFor('swar-01'));
      while (run.status === 'running') run = await playStep(db, s, run, mistakes);
    }
    expect((await getLessonProgress(db, 'c1', 'swar-01'))?.bestStars).toBe(3);
    expect((await getLessonProgress(db, 'c2', 'swar-01'))?.bestStars).toBe(1);
  });
});

describe('resuming where the saved step no longer applies', () => {
  it('finishes a lesson that was saved at a review step with nothing to review', async () => {
    const { db } = await setup();
    const s = session();
    await beginLesson(db, 'c1', 'swar-01', {
      contentHash: 'h1',
      stepKeys: engineFor('swar-01').steps.map((st) => st.key),
    });
    await saveCheckpoint(db, 'c1', 'swar-01', { contentHash: 'h1', stepKey: 'review' });
    const resumed = await startLesson(db, s, engineFor('swar-01'));
    expect(resumed.run.status).toBe('completed');
    expect(await getLessonProgress(db, 'c1', 'swar-01')).toMatchObject({ status: 'completed', attempts: 1 });
  });
});
