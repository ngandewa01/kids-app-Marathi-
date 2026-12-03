import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { createContentStore } from '../../data/content/contentStore';
import { openContentDatabase } from '../../data/content/openContentDatabase';
import { findContentPack } from '../../data/content/packs';
import { createDatabase, type Database } from '../../data/db';
import { continueLesson, startLesson, type LessonSession } from '../../data/lessonRunner';
import { migrate } from '../../data/migrate';
import { USER_MIGRATIONS } from '../../data/migrations';
import { getLessonProgress, listStepResults } from '../../data/repositories/lessonProgress';
import { createProfile, deleteProfile, listProfiles } from '../../data/repositories/profiles';
import { createLessonEngine } from '../../domain/lessonRun';
import { colors, space } from '../../ui/theme';
import { playTaps } from './contentDb/playHelpers';
import { userSnapshot } from './contentDb/userSnapshot';
import { Section, spikeStyles } from './Section';

/** Marker for check:bundle: this developer screen must not be in a normal build. */
export const PROGRESS_C2_DEVICE_CHECK = 'PROGRESS_C2_DEVICE_CHECK';

/** A scratch database: the real migrations and the real progress code, but never the child's real user.db. */
const SCRATCH = 'c2-check.db';
/** A lesson that has exactly five items (the expected scores below depend on that). */
const LESSON = 'numbers-01';

type Say = (ok: boolean | null, text: string) => void;
type Line = { ok: boolean | null; text: string };

async function prepare(fresh: boolean) {
  if (fresh) await deleteDatabaseAsync(SCRATCH).catch(() => undefined);
  const native = await openDatabaseAsync(SCRATCH);
  const db: Database = createDatabase({
    exec: (sql) => native.execAsync(sql),
    run: async (sql, params) => ({ changes: (await native.runAsync(sql, [...params])).changes }),
    all: (sql, params) => native.getAllAsync<Record<string, unknown>>(sql, [...params]),
  });
  await db.exec('PRAGMA foreign_keys = ON');
  await migrate(db, USER_MIGRATIONS);

  // The real content (C1 layer) gives the lesson's items, flow and content hash.
  const content = createContentStore(async (language) => {
    const pack = findContentPack(language);
    return pack ? openContentDatabase(pack) : null;
  });
  await content.getState().init('mr-IN');
  const { curriculum, lessonHashes } = content.getState();
  if (!curriculum) throw new Error(`content not available: ${content.getState().error}`);
  const lesson = curriculum.lessons.find((l) => l.id === LESSON)!;
  const byId = new Map(curriculum.items.map((i) => [i.id, i]));
  const engine = () =>
    createLessonEngine({
      lessonId: LESSON,
      items: lesson.itemIds.map((id) => byId.get(id)!),
      pool: curriculum.items.filter((i) => i.categoryId === lesson.categoryId),
      flow: curriculum.flows.find((f) => f.id === lesson.flowId)!,
    });
  return { native, db, engine, hash: lessonHashes.get(LESSON) ?? 'unknown' };
}

const childId = async (db: Database, nickname: string) =>
  (await listProfiles(db)).find((p) => p.nickname === nickname)?.id;

const summary = async (db: Database, id: string) => {
  const p = await getLessonProgress(db, id, LESSON);
  return p
    ? `${p.status} · step ${p.currentStepKey} · attempts ${p.attempts} · best ${p.bestStars} · completed ${p.completedAt ? 'yes' : 'no'}`
    : 'no progress';
};

/** Step 1: two children, different progress. Then force-close the app. */
async function write(say: Say) {
  const { native, db, engine, hash } = await prepare(true);
  try {
    const asha = await createProfile(db, { nickname: 'Asha', ageMonths: 60, avatarId: 'teal' });
    const ravi = await createProfile(db, { nickname: 'Ravi', ageMonths: 84, avatarId: 'blue' });
    const eng = engine();

    // Asha: stops part way, after a wrong tap on the first question item.
    const a: LessonSession = { childId: asha.id, lessonId: LESSON, contentHash: hash };
    let { run } = await startLesson(db, a, eng);
    while (run.stepKey !== 'independent_practice') {
      run = await continueLesson(
        db,
        a,
        eng,
        playTaps(eng, run, (id) => (id === 'numbers.1' ? 1 : 0)),
      );
    }
    // Ravi: finishes with no mistakes.
    const r: LessonSession = { childId: ravi.id, lessonId: LESSON, contentHash: hash };
    let rr = (await startLesson(db, r, engine())).run;
    const engR = engine();
    while (rr.status === 'running')
      rr = await continueLesson(
        db,
        r,
        engR,
        playTaps(engR, rr, () => 0),
      );

    say(null, `Asha: ${await summary(db, asha.id)}`);
    say(null, `Ravi: ${await summary(db, ravi.id)}`);
    say(
      true,
      'written. Now FORCE-CLOSE the app, reopen it, open Developer tools and press "2 · Verify after restart".',
    );
  } finally {
    await native.closeAsync();
  }
}

/** Step 2: after a restart, everything is still there and separate; then the rules, on the phone's SQLite. */
async function verify(say: Say) {
  const { native, db, engine, hash } = await prepare(false);
  try {
    const asha = await childId(db, 'Asha');
    const ravi = await childId(db, 'Ravi');
    if (!asha || !ravi) {
      say(false, 'Asha and Ravi are not there. Press "1 · Write" first.');
      return;
    }
    const a = await getLessonProgress(db, asha, LESSON);
    const r = await getLessonProgress(db, ravi, LESSON);
    say(
      a?.status === 'in_progress' && a.currentStepKey === 'independent_practice' && a.attempts === 1,
      `Asha survived the restart: ${await summary(db, asha)}`,
    );
    say(
      r?.status === 'completed' && r.bestStars === 3 && r.attempts === 1,
      `Ravi survived the restart: ${await summary(db, ravi)}`,
    );
    const results = await listStepResults(db, asha, LESSON);
    say(
      results.length === 1 && results[0].correctFirstTry === 4 && results[0].total === 5,
      `Asha's saved step result: ${JSON.stringify(results[0])}`,
    );
    say((await listStepResults(db, ravi, LESSON)).length === 2, `Ravi has his own 2 step results`);

    // Resume: same attempt, same score.
    const sa: LessonSession = { childId: asha, lessonId: LESSON, contentHash: hash };
    const eng = engine();
    const resumed = await startLesson(db, sa, eng);
    say(
      resumed.started === 'resumed' &&
        resumed.attempts === 1 &&
        resumed.run.stepKey === 'independent_practice' &&
        resumed.run.scored.total === 5,
      `Asha resumes: ${resumed.started}, attempts ${resumed.attempts}, step ${resumed.run.stepKey}, score ${resumed.run.scored.correctFirstTry}/${resumed.run.scored.total}`,
    );
    let run = resumed.run;
    while (run.status === 'running')
      run = await continueLesson(
        db,
        sa,
        eng,
        playTaps(eng, run, () => 0),
      );
    say(run.status === 'completed', `Asha finishes: stars ${run.stars} · ${await summary(db, asha)}`);

    // Replay: new attempt, best result and date kept, old step results cleared.
    const before = await getLessonProgress(db, ravi, LESSON);
    const sr: LessonSession = { childId: ravi, lessonId: LESSON, contentHash: hash };
    const engR = engine();
    const replay = await startLesson(db, sr, engR);
    const during = await getLessonProgress(db, ravi, LESSON);
    say(
      replay.started === 'replay' &&
        during?.attempts === 2 &&
        during.bestStars === 3 &&
        during.completedAt === before?.completedAt &&
        (await listStepResults(db, ravi, LESSON)).length === 0,
      `Ravi replays: attempt ${during?.attempts}, best ${during?.bestStars}, completion date kept ${during?.completedAt === before?.completedAt}, old step results cleared`,
    );
    let rr = replay.run;
    while (rr.status === 'running')
      rr = await continueLesson(
        db,
        sr,
        engR,
        playTaps(engR, rr, () => 1),
      );
    const after = await getLessonProgress(db, ravi, LESSON);
    say(
      rr.stars === 1 && after?.bestStars === 3 && after.attempts === 2,
      `a worse replay (${rr.stars} star) leaves best at ${after?.bestStars}`,
    );

    // Drift: the lesson changed, so an interrupted attempt restarts but keeps best stars and the count.
    await startLesson(db, sr, engine()); // Ravi: attempt 3, in progress
    const drift = await startLesson(db, { ...sr, contentHash: `changed-${hash}` }, engine());
    const kept = await getLessonProgress(db, ravi, LESSON);
    say(
      drift.started === 'restarted' &&
        drift.reason === 'content-changed' &&
        kept?.attempts === 3 &&
        kept.bestStars === 3,
      `changed content: ${drift.started} (${drift.reason}), attempts ${kept?.attempts}, best ${kept?.bestStars}`,
    );

    // A failed write leaves nothing half done.
    const engF = engine();
    const sf: LessonSession = { childId: asha, lessonId: LESSON, contentHash: hash };
    await startLesson(db, sf, engF); // replay for Asha
    const f1 = await startLesson(db, sf, engF);
    const atWelcome = await getLessonProgress(db, asha, LESSON);
    await db.exec(
      "CREATE TRIGGER c2_block BEFORE UPDATE ON lesson_progress BEGIN SELECT RAISE(ABORT, 'simulated disk error'); END",
    );
    let failed = false;
    try {
      await continueLesson(db, sf, engF, f1.run);
    } catch {
      failed = true;
    }
    await db.exec('DROP TRIGGER c2_block');
    const unchanged = await getLessonProgress(db, asha, LESSON);
    say(
      failed &&
        unchanged?.currentStepKey === atWelcome?.currentStepKey &&
        unchanged?.attempts === atWelcome?.attempts,
      `a failed save was refused and changed nothing: ${failed} · ${await summary(db, asha)}`,
    );

    // Delete one child: only that child's progress goes.
    await deleteProfile(db, ravi);
    const left = await db.all<{ child_id: string }>('SELECT DISTINCT child_id FROM lesson_progress');
    say(
      left.length === 1 && left[0].child_id === asha,
      `Ravi deleted: progress left for ${left.length} child (Asha: ${left[0]?.child_id === asha})`,
    );
    say(
      (await db.all('SELECT * FROM lesson_step_results WHERE child_id = ?', [ravi])).length === 0,
      'Ravi has no step results left',
    );
  } finally {
    await native.closeAsync();
  }
}

/** The real user.db was upgraded by the app itself when it started: look, without writing. */
async function realDatabase(say: Say) {
  const real = await openDatabaseAsync('user.db');
  const versions = await real.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations ORDER BY version',
  );
  const tables = await real.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'lesson_%' ORDER BY name",
  );
  const children = await real.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM child_profiles');
  say(
    versions.map((v) => v.version).join(',') === '1,2',
    `real user.db migrations applied: ${versions.map((v) => v.version).join(', ')} (expect 1, 2)`,
  );
  say(tables.length === 2, `real user.db has: ${tables.map((t) => t.name).join(', ')}`);
  say(null, `real user.db children: ${children?.n} (your existing profiles were kept)`);
}

export function ProgressC2Check() {
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async (title: string, work: (say: Say) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    const out: Line[] = [{ ok: null, text: `── ${title}` }];
    const before = await userSnapshot();
    try {
      await work((ok, text) => out.push({ ok, text }));
    } catch (error) {
      out.push({ ok: false, text: `crashed: ${error instanceof Error ? error.message : String(error)}` });
    }
    const after = await userSnapshot();
    out.push({ ok: before === after, text: `real user.db unchanged by this check: ${before === after}` });
    setLines(out);
    setBusy(false);
  };

  return (
    <Section
      title="Lesson progress (Milestone 3 · C2)"
      note="Runs the real progress code on this phone's SQLite, in a scratch database (your real profiles are never written). Press 1, force-close the app, reopen, press 2. Button 3 only looks at your real user.db."
    >
      <View style={styles.buttons}>
        <TouchableOpacity
          style={spikeStyles.button}
          disabled={busy}
          onPress={() => void run('1 · Write', write)}
        >
          <Text style={spikeStyles.buttonText}>1 · Write progress for two children</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={spikeStyles.button}
          disabled={busy}
          onPress={() => void run('2 · Verify after restart', verify)}
        >
          <Text style={spikeStyles.buttonText}>2 · Verify after restart</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={spikeStyles.button}
          disabled={busy}
          onPress={() => void run('3 · Real user.db', realDatabase)}
        >
          <Text style={spikeStyles.buttonText}>3 · Check the real user.db upgrade</Text>
        </TouchableOpacity>
      </View>
      {lines.map((line, index) => (
        <Text
          key={index}
          style={[styles.line, line.ok === true && styles.ok, line.ok === false && styles.bad]}
        >
          {line.ok === true ? '✓ ' : line.ok === false ? '✗ ' : ''}
          {line.text}
        </Text>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: space.xs },
  line: { fontSize: 12, color: colors.ink, fontFamily: 'monospace' },
  ok: { color: '#1b7f3b' },
  bad: { color: '#b3261e', fontWeight: '700' },
});
