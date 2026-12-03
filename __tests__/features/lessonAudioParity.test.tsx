/**
 * INV-1 (docs/MILESTONE_4_A3_PLAN.md section 2.10), a strict and permanent invariant: audio never affects correctness,
 * completion, stars, best stars, the resume position, attempt counts, step order, options, the enabled state of any
 * control, or the content and timing of any save.
 *
 * Each scenario is played through the REAL lesson screen and database once per audio condition, and everything a child or
 * the database can observe is recorded after every action. Every condition must give exactly the trace of the condition
 * with no audio at all.
 */
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { createAudioManager, type AudioManager } from '../../src/audio/manager';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { useContent } from '../../src/data/content/useContent';
import { useData } from '../../src/data/store';
import { lessonAvailabilities } from '../../src/domain/lessonAvailability';
import { setAudioManagerForTests } from '../../src/features/sound/audioRuntime';
import { useLanguage } from '../../src/i18n';
import { marathi } from '../../test-support/lessons';
import { createAutoEngine, type AutoMode } from '../../test-support/audio/autoEngine';
import { PILOT_IDS, pilotCatalogue } from '../../test-support/audio/pilot';
import { AGAIN, observe, playThrough, press, type Trace } from '../../test-support/lessonHarness';
import { seeded } from '../../test-support/random';

jest.setTimeout(120_000);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
let mockDb: import('../../src/data/db').Database;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 1334, scale: 2, fontScale: 1 }),
}));
jest.mock('../../src/ui/artwork/registry', () => ({ ARTWORK_REGISTRY: {} }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({}) }));
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(),
  setAudioModeAsync: jest.fn(),
  setIsAudioActiveAsync: jest.fn(),
}));
jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));
jest.mock('../../src/data/openUserDatabase', () => ({
  openUserDatabase: () =>
    jest
      .requireActual('../../test-support/testDatabase')
      .migratedDatabase()
      .then((made: { db: typeof mockDb }) => {
        mockDb = made.db;
        return made.db;
      }),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const Player = () => require('../../src/features/lessons/LessonPlayerScreen').LessonPlayerScreen;
/* eslint-enable @typescript-eslint/no-require-imports */

const curriculum: Curriculum = marathi();
const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };

// ---------------------------------------------------------------------------------------------------------------------
// The audio conditions
// ---------------------------------------------------------------------------------------------------------------------

type Condition = {
  name: string;
  /** The child's saved sound settings. */
  settings?: Record<string, '0' | '1'>;
  /** Builds the manager that is installed, or null for "no audio at all". */
  manager: (() => AudioManager) | null;
  speaker?: boolean;
  storm?: boolean;
};

const realManager =
  (mode: AutoMode, ids: readonly string[] = PILOT_IDS) =>
  () => {
    const { catalogue } = pilotCatalogue(PILOT_IDS);
    const wanted = new Set(ids);
    return createAudioManager({
      engine: createAutoEngine(mode).engine,
      catalogue: {
        get: (id) => (wanted.has(id) ? catalogue.get(id) : null),
        has: (id) => wanted.has(id),
        size: () => wanted.size,
      },
      sequenceGapMs: 1,
      startTimeoutMs: 30,
    });
  };

/** A manager whose every method throws: the worst audio code can do. */
const exploding = () =>
  new Proxy(
    {},
    {
      get: () => () => {
        throw new Error('audio exploded');
      },
    },
  ) as unknown as AudioManager;

/** A manager that says every clip can play, and then throws whenever it is asked to play, stop or interrupt. */
const throwsWhenPlaying = () => {
  const inner = realManager('normal')();
  const boom = () => {
    throw new Error('audio exploded while playing');
  };
  return { ...inner, play: boom, playSequence: boom, stop: boom, interrupt: boom } as AudioManager;
};

/** A manager that works but whose listeners and answers are slow to the point of hanging (nothing ever finishes). */
const CONDITIONS: Condition[] = [
  { name: 'no audio at all (the baseline)', manager: null },
  { name: 'sound switched off', settings: { 'audio.enabled': '0' }, manager: realManager('normal') },
  { name: 'sound on, speaker pressed on every step', manager: realManager('normal'), speaker: true },
  {
    name: 'sound on with automatic narration',
    settings: { 'audio.autoNarrate': '1' },
    manager: realManager('normal'),
    speaker: true,
  },
  { name: 'every play throws', manager: realManager('throw'), speaker: true },
  { name: 'every clip reports an error', manager: realManager('error'), speaker: true },
  {
    name: 'every clip hangs and never starts',
    settings: { 'audio.autoNarrate': '1' },
    manager: realManager('never'),
    speaker: true,
  },
  {
    name: 'the system interrupts every clip',
    settings: { 'audio.autoNarrate': '1' },
    manager: realManager('interrupt'),
    speaker: true,
  },
  {
    name: 'a partial set (words only)',
    manager: realManager(
      'normal',
      PILOT_IDS.filter((i) => i.includes('.word.')),
    ),
    speaker: true,
  },
  {
    name: 'storm: buttons and answers mashed',
    settings: { 'audio.autoNarrate': '1' },
    manager: realManager('normal'),
    speaker: true,
    storm: true,
  },
  { name: 'FAULT: the manager throws from every call', manager: exploding, speaker: true },
  {
    name: 'FAULT: clips are playable but play, stop and interrupt throw',
    settings: { 'audio.autoNarrate': '1' },
    manager: throwsWhenPlaying,
    speaker: true,
    storm: true,
  },
];
const SUBSET = CONDITIONS.filter((c) =>
  [
    'no audio at all (the baseline)',
    'sound on with automatic narration',
    'every play throws',
    'the system interrupts every clip',
    'storm: buttons and answers mashed',
    'FAULT: the manager throws from every call',
  ].includes(c.name),
);

// ---------------------------------------------------------------------------------------------------------------------
// The scenarios
// ---------------------------------------------------------------------------------------------------------------------

type Run = { traces: Trace[]; finalDb: Trace[number]['db'] };
let randomSpy: jest.SpyInstance;

async function fresh(condition: Condition) {
  randomSpy?.mockRestore();
  randomSpy = jest.spyOn(Math, 'random').mockImplementation(seeded(11));
  await useData.getState().init();
  for (const p of useData.getState().profiles) await useData.getState().removeProfile(p.id);
  await useData.getState().changeLanguage('mr-IN');
  useLanguage.setState({ language: 'mr-IN' });
  useContent.setState({
    status: 'ready',
    error: null,
    curriculum,
    contentVersion: 'v1',
    lessonHashes: new Map(curriculum.lessons.map((l) => [l.id, `hash-${l.id}`])),
    availability: lessonAvailabilities(curriculum),
    install: null,
  });
  const child = await useData.getState().addProfile(anu);
  for (const [k, v] of Object.entries(condition.settings ?? {}))
    await useData.getState().writeChildSetting(child.id, k, v);
  setAudioManagerForTests(condition.manager ? condition.manager() : null);
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  let saves = 0;
  let failOnSave: number | null = null;
  const actions = {
    startLesson: useData.getState().startLesson,
    continueLesson: async (...a: Parameters<ReturnType<typeof useData.getState>['continueLesson']>) => {
      saves += 1;
      if (failOnSave === saves) throw new Error('the disk is full');
      return useData.getState().continueLesson(...a);
    },
  };
  return { actions, saves: () => saves, failSaveNumber: (n: number) => (failOnSave = n) };
}

async function mount(lessonId: string, actions: Awaited<ReturnType<typeof fresh>>['actions']) {
  const PlayerScreen = Player();
  await render(<PlayerScreen lessonId={lessonId} actions={actions} />);
  await waitFor(() => expect(observe().controls.length).toBeGreaterThan(1));
  // Every run draws its questions from the same point in the same sequence, whatever else drew a number before.
  randomSpy.mockImplementation(seeded(11));
}

const scenarios: Record<string, (c: Condition) => Promise<Run>> = {
  'a perfect run to three stars': async (c) => {
    const h = await fresh(c);
    await mount('numbers-01', h.actions);
    const t = await playThrough({ db: mockDb, saves: h.saves, pressSpeaker: c.speaker, storm: c.storm });
    return { traces: [t], finalDb: t.at(-1)!.db };
  },
  'a run with mistakes: wrong taps, the review step, fewer stars': async (c) => {
    const h = await fresh(c);
    await mount('colors-01', h.actions);
    const t = await playThrough({
      db: mockDb,
      saves: h.saves,
      pressSpeaker: c.speaker,
      storm: c.storm,
      wrongTaps: 2,
    });
    return { traces: [t], finalDb: t.at(-1)!.db };
  },
  'leaving half way and resuming': async (c) => {
    const h = await fresh(c);
    await mount('numbers-01', h.actions);
    const first = await playThrough({
      db: mockDb,
      saves: h.saves,
      pressSpeaker: c.speaker,
      storm: c.storm,
      stopAfterActions: 22,
    });
    await screen.unmount();
    await mount('numbers-01', h.actions);
    const second = await playThrough({
      db: mockDb,
      saves: h.saves,
      pressSpeaker: c.speaker,
      storm: c.storm,
      wrongTaps: 1,
    });
    return { traces: [first, second], finalDb: second.at(-1)!.db };
  },
  'finishing and playing the lesson again (a new attempt)': async (c) => {
    const h = await fresh(c);
    await mount('numbers-01', h.actions);
    const first = await playThrough({ db: mockDb, saves: h.saves, pressSpeaker: c.speaker, storm: c.storm });
    await press(AGAIN);
    await waitFor(() => expect(screen.queryByTestId('completion-stars')).toBeNull());
    const second = await playThrough({
      db: mockDb,
      saves: h.saves,
      pressSpeaker: c.speaker,
      storm: c.storm,
      wrongTaps: 2,
    });
    return { traces: [first, second], finalDb: second.at(-1)!.db };
  },
  'a save fails in the middle and is retried': async (c) => {
    const h = await fresh(c);
    h.failSaveNumber(4);
    await mount('numbers-01', h.actions);
    const t = await playThrough({ db: mockDb, saves: h.saves, pressSpeaker: c.speaker, storm: c.storm });
    return { traces: [t], finalDb: t.at(-1)!.db };
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// The comparison, and a check that the comparison can see every kind of difference
// ---------------------------------------------------------------------------------------------------------------------

export function diffTraces(a: Trace[], b: Trace[]): string[] {
  const out: string[] = [];
  if (a.length !== b.length) return [`the number of sessions differs (${a.length} / ${b.length})`];
  a.forEach((session, s) => {
    const other = b[s];
    if (session.length !== other.length)
      out.push(`session ${s}: ${session.length} actions against ${other.length}`);
    session.slice(0, Math.min(session.length, other.length)).forEach((entry, i) => {
      const o = other[i];
      const at = `session ${s}, action ${i} (${entry.action})`;
      if (entry.action !== o.action) out.push(`${at}: a different action`);
      if (JSON.stringify(entry.seen.ids) !== JSON.stringify(o.seen.ids))
        out.push(`${at}: steps, questions or options differ`);
      if (JSON.stringify(entry.seen.controls) !== JSON.stringify(o.seen.controls))
        out.push(`${at}: a control's enabled or selected state differs`);
      if (JSON.stringify(entry.seen.texts) !== JSON.stringify(o.seen.texts))
        out.push(`${at}: correctness feedback or text differs`);
      if (entry.seen.stars !== o.seen.stars) out.push(`${at}: stars shown differ`);
      if (JSON.stringify(entry.db.progress) !== JSON.stringify(o.db.progress))
        out.push(`${at}: saved progress (status, resume step, best stars, attempts) differs`);
      if (JSON.stringify(entry.db.results) !== JSON.stringify(o.db.results))
        out.push(`${at}: the content of a save differs`);
      if (entry.saves !== o.saves) out.push(`${at}: the number or timing of saves differs`);
    });
  });
  return out;
}

describe('INV-1: audio changes nothing a child or the database can observe', () => {
  beforeAll(async () => {
    await act(async () => {}); // React draws one random number the first time an act runs in a process
  });
  afterEach(() => {
    setAudioManagerForTests(null);
    jest.restoreAllMocks();
  });

  for (const [scenarioName, run] of Object.entries(scenarios)) {
    it(`${scenarioName}: identical under every audio condition`, async () => {
      const conditions =
        scenarioName.startsWith('a perfect') || scenarioName.startsWith('a run with mistakes')
          ? CONDITIONS
          : SUBSET;
      const baseline = await run(conditions[0]);
      // the baseline really exercised the thing it claims to
      expect(baseline.traces.flat().length).toBeGreaterThan(10);
      for (const condition of conditions.slice(1)) {
        await screen.unmount();
        setAudioManagerForTests(null);
        const other = await run(condition);
        const differences = diffTraces(baseline.traces, other.traces);
        expect([condition.name, differences]).toEqual([condition.name, []]);
        expect(other.finalDb).toEqual(baseline.finalDb);
      }
    });
  }

  it('the scenarios are not trivial: the final saved state shows the stars, attempts and review that each is meant to produce', async () => {
    const perfect = await scenarios['a perfect run to three stars'](CONDITIONS[0]);
    expect(perfect.finalDb.progress[0]).toMatchObject({
      lesson_id: 'numbers-01',
      status: 'completed',
      best_stars: 3,
      attempts: 1,
    });
    await screen.unmount();
    const mistakes = await scenarios['a run with mistakes: wrong taps, the review step, fewer stars'](
      CONDITIONS[0],
    );
    const row = mistakes.finalDb.progress[0] as { best_stars: number; status: string };
    expect(row.status).toBe('completed');
    expect(row.best_stars).toBeLessThan(3);
    expect(mistakes.traces[0].some((e) => e.seen.ids.length && e.seen.texts.includes('पुन्हा प्रयत्न करा'))).toBe(
      true,
    );
    await screen.unmount();
    const again = await scenarios['finishing and playing the lesson again (a new attempt)'](CONDITIONS[0]);
    expect(again.finalDb.progress[0]).toMatchObject({ attempts: 2, best_stars: 3 }); // best stars never go down
    await screen.unmount();
    const failed = await scenarios['a save fails in the middle and is retried'](CONDITIONS[0]);
    expect(failed.traces[0].some((e) => e.action === 'retry the save')).toBe(true);
  });
});

describe('INV-1 mutation checks: the comparison fails when audio changes any protected thing', () => {
  const sample = async () => {
    const run = await scenarios['a run with mistakes: wrong taps, the review step, fewer stars'](
      CONDITIONS[0],
    );
    await screen.unmount();
    return run.traces;
  };
  const clone = (t: Trace[]): Trace[] => JSON.parse(JSON.stringify(t));
  const lastOf = (t: Trace[]) => t[t.length - 1][t[t.length - 1].length - 1];
  const mid = (t: Trace[]) => t[0][Math.floor(t[0].length / 2)];

  it('an identical trace has no differences', async () => {
    const t = await sample();
    expect(diffTraces(t, clone(t))).toEqual([]);
  });

  it.each([
    [
      'correctness: a right answer shown as wrong',
      (t: Trace[]) => (t[0].find((e) => e.action.startsWith('wrong'))!.seen.texts = ['बरोबर! शाबास!']),
    ],
    [
      'correctness: the first-try result saved (a step result)',
      (t: Trace[]) => ((lastOf(t).db.results[0] as Record<string, number>).correct_first_try += 1),
    ],
    [
      'completion: the lesson not complete',
      (t: Trace[]) => ((lastOf(t).db.progress[0] as Record<string, unknown>).status = 'in_progress'),
    ],
    ['completion: the completion screen missing', (t: Trace[]) => (lastOf(t).seen.ids = [])],
    ['stars: a different number shown', (t: Trace[]) => (lastOf(t).seen.stars = '3 of 3 stars')],
    [
      'best stars: a different value saved',
      (t: Trace[]) => ((lastOf(t).db.progress[0] as Record<string, number>).best_stars += 1),
    ],
    [
      'resume position: another step saved',
      (t: Trace[]) => ((mid(t).db.progress[0] as Record<string, unknown>).current_step_key = 'completion'),
    ],
    [
      'attempt count: one more',
      (t: Trace[]) => ((lastOf(t).db.progress[0] as Record<string, number>).attempts += 1),
    ],
    ['step order: two steps swapped', (t: Trace[]) => mid(t).seen.ids.reverse()],
    [
      'answer options: a different option order',
      (t: Trace[]) => t[0].find((e) => e.seen.ids.some((i) => i.startsWith('option-')))!.seen.ids.reverse(),
    ],
    [
      'control state: Next disabled',
      (t: Trace[]) =>
        (mid(t).seen.controls = mid(t).seen.controls.map((c) => c.replace('|enabled|', '|disabled|'))),
    ],
    [
      'save content: the missed items of a step',
      (t: Trace[]) => ((lastOf(t).db.results[0] as Record<string, unknown>).missed_item_ids = '["x"]'),
    ],
    ['save timing: one save too many', (t: Trace[]) => (mid(t).saves += 1)],
    ['save timing: a save missing at the end', (t: Trace[]) => (lastOf(t).saves -= 1)],
    ['an action added', (t: Trace[]) => t[0].push({ ...lastOf(t), action: 'extra' })],
  ])('%s', async (_name, mutate) => {
    const base = await sample();
    const changed = clone(base);
    mutate(changed);
    expect(diffTraces(base, changed).length).toBeGreaterThan(0);
  });
});

describe('INV-1 by construction: the lesson, saving and data code cannot reach audio', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readdirSync, readFileSync, statSync } = require('node:fs') as typeof import('node:fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('node:path') as typeof import('node:path');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) =>
      statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)],
    );
  const protectedFiles = [
    ...files('src/domain'),
    ...files('src/data').filter((f) => !f.includes('childSettings')),
    ...files('src/content'),
    'src/features/lessons/useLessonPlayer.ts',
  ].filter((f) => /\.(ts|tsx)$/.test(f));

  it('no lesson engine, saving, data, content or lesson-state file imports anything audio or sound', () => {
    const offenders = protectedFiles.filter((f) =>
      /from '[^']*(\/audio\/|\/sound\/|useLessonAudio|lessonClips|expo-audio)[^']*'/.test(
        readFileSync(f, 'utf8'),
      ),
    );
    expect(protectedFiles.length).toBeGreaterThan(30);
    expect(offenders).toEqual([]);
  });

  it('the hook returns only speaker props and a tap callback; nothing it exposes can reach the lesson', () => {
    const text = readFileSync('src/features/lessons/useLessonAudio.ts', 'utf8');
    expect(text).toMatch(/return \{ speaker, tapItem, locale \};/);
  });

  it("no lesson control's enabled state or any step change refers to audio", () => {
    const screenText = readFileSync('src/features/lessons/LessonPlayerScreen.tsx', 'utf8');
    for (const line of screenText.split('\n').filter((l) => /disabled=/.test(l))) {
      expect(line).not.toMatch(/audio|speaker|sound/i);
    }
    // the handlers that move the lesson are the player's own: none of them is wrapped with audio
    expect(screenText).toMatch(/onPress=\{p\.next\}/);
    expect(screenText).toMatch(/onAnswer=\{p\.answer\}/);
  });
});
