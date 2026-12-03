import { createAudioManager } from '../../src/audio/manager';
import { createCatalogue } from '../../src/audio/catalogue';
import { DEFAULT_SOUND_SETTINGS, type SoundSettings } from '../../src/audio/settings';
import { createFakeEngine } from '../../test-support/audio/fakeEngine';

const NAR = 'mr-IN.narrator.word.numbers.1';
const NAR2 = 'mr-IN.narrator.word.numbers.2';
const GAJJU = 'mr-IN.gajju.reaction.cheer-1';
const FX = 'zxx.fx.effect.pop';
const catalogue = createCatalogue({
  [NAR]: { source: 1 },
  [NAR2]: { source: 2 },
  [GAJJU]: { source: 3 },
  [FX]: { source: 4 },
  'mr-IN.narrator.word.broken': { source: 'not a source' },
});

function setup(settings: Partial<SoundSettings> = {}) {
  const fake = createFakeEngine();
  const manager = createAudioManager({
    engine: fake.engine,
    catalogue,
    settings: { ...DEFAULT_SOUND_SETTINGS, ...settings },
    sequenceGapMs: 100,
    startTimeoutMs: 1000,
  });
  return { fake, manager };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('laziness and "no audio unless asked" (R2, R7)', () => {
  it('building a manager and changing settings or context make no engine call', () => {
    const { fake, manager } = setup();
    manager.setSettings({ ...DEFAULT_SOUND_SETTINGS, narration: false });
    manager.setContext({ screenReader: true });
    expect(fake.calls).toEqual([]);
  });

  it('nothing plays unless a request is made: no request, no play call, whatever else happens', () => {
    const { fake, manager } = setup({ autoNarrate: true });
    manager.stop('screen opened');
    jest.advanceTimersByTime(60_000);
    expect(fake.playCalls).toBe(0);
  });

  it('play returns at once without waiting for audio', () => {
    const { manager } = setup();
    expect(manager.play(NAR, { kind: 'narration' })).toBe(true); // returned before any event
  });
});

describe('one voice at a time', () => {
  it('a new request interrupts the current clip, and only the new clip counts', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.play(NAR2, { kind: 'narration' });
    expect(manager.getSnapshot().playing).toBe(NAR2);
    expect(fake.calls).toEqual(['play#1', 'play#2']); // the new play replaces the source
  });

  it('narrator and Gajju share the voice channel and never overlap', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.play(GAJJU, { kind: 'character' });
    expect(manager.getSnapshot()).toEqual({ playing: GAJJU, kind: 'character' });
    expect(fake.playCalls).toBe(2);
  });
});

describe('sequences', () => {
  it('play in order with a gap, and finish', () => {
    const { fake, manager } = setup();
    manager.playSequence([
      { assetId: NAR, kind: 'narration' },
      { assetId: NAR2, kind: 'narration' },
    ]);
    expect(manager.getSnapshot().playing).toBe(NAR);
    fake.start();
    fake.finish();
    expect(manager.getSnapshot().playing).toBeNull();
    jest.advanceTimersByTime(99);
    expect(fake.playCalls).toBe(1);
    jest.advanceTimersByTime(1);
    expect(manager.getSnapshot().playing).toBe(NAR2);
    fake.start();
    fake.finish();
    jest.advanceTimersByTime(1000);
    expect(fake.playCalls).toBe(2);
    expect(manager.getSnapshot().playing).toBeNull();
  });

  it('a new request, a stop or an interruption cancels the whole sequence', () => {
    for (const cancel of ['request', 'stop', 'interrupt'] as const) {
      const { fake, manager } = setup();
      manager.playSequence([
        { assetId: NAR, kind: 'narration' },
        { assetId: NAR2, kind: 'narration' },
      ]);
      fake.start();
      fake.finish();
      if (cancel === 'request') manager.play(GAJJU, { kind: 'character' });
      if (cancel === 'stop') manager.stop('step changed');
      if (cancel === 'interrupt') manager.interrupt('call');
      const before = fake.playCalls;
      jest.advanceTimersByTime(5000);
      // the second part never plays (for "request" only the new clip was played)
      expect([cancel, fake.playCalls]).toEqual([cancel, before]);
      expect(fake.calls.includes('play#3')).toBe(false);
    }
  });

  it('is refused whole if any part cannot play (half a sentence is worse than none)', () => {
    const { fake, manager } = setup();
    expect(
      manager.playSequence([
        { assetId: NAR, kind: 'narration' },
        { assetId: 'mr-IN.narrator.word.missing', kind: 'narration' },
      ]),
    ).toBe(false);
    expect(fake.playCalls).toBe(0);
  });

  it('ends when a later part fails', () => {
    const { fake, manager } = setup();
    manager.playSequence([
      { assetId: NAR, kind: 'narration' },
      { assetId: NAR2, kind: 'narration' },
    ]);
    fake.start();
    fake.finish();
    jest.advanceTimersByTime(100);
    fake.fail();
    jest.advanceTimersByTime(5000);
    expect(fake.playCalls).toBe(2);
    expect(manager.getSnapshot().playing).toBeNull();
  });
});

describe('settings gate every request (R1 rules; master overrides all)', () => {
  const kinds = [
    ['narration', NAR],
    ['character', GAJJU],
    ['effect', FX],
  ] as const;

  it('with the master switch off nothing plays, whatever the other switches say', () => {
    for (const [kind, id] of kinds) {
      const { fake, manager } = setup({
        enabled: false,
        narration: true,
        characters: true,
        effects: true,
        autoNarrate: true,
      });
      expect([kind, manager.play(id, { kind })]).toEqual([kind, false]);
      expect(fake.playCalls).toBe(0);
    }
  });

  it('each kind works alone: its own switch on, the others off', () => {
    for (const [kind, id] of kinds) {
      const off = { narration: false, characters: false, effects: false };
      const key = kind === 'narration' ? 'narration' : kind === 'character' ? 'characters' : 'effects';
      const { manager } = setup({ ...off, [key]: true });
      expect([kind, manager.play(id, { kind })]).toEqual([kind, true]);
      for (const [otherKind, otherId] of kinds.filter(([k]) => k !== kind)) {
        expect([otherKind, manager.play(otherId, { kind: otherKind })]).toEqual([
          otherKind,
          otherKind === kind,
        ]);
      }
    }
  });

  it('automatic narration needs master, narration and its own switch, and is never used by character voices', () => {
    const play = (
      settings: Partial<SoundSettings>,
      kind: 'narration' | 'character' = 'narration',
      screenReader = false,
    ) => {
      const { manager } = setup(settings);
      manager.setContext({ screenReader });
      return manager.play(kind === 'narration' ? NAR : GAJJU, { kind, origin: 'auto' });
    };
    expect(play({})).toBe(false); // default: off
    expect(play({ autoNarrate: true })).toBe(true);
    expect(play({ autoNarrate: true, narration: false })).toBe(false);
    expect(play({ autoNarrate: true, enabled: false })).toBe(false);
    expect(play({ autoNarrate: true }, 'character')).toBe(false);
    expect(play({ autoNarrate: true }, 'narration', true)).toBe(false); // screen reader on
  });

  it('a tap still works with automatic narration off and with a screen reader on', () => {
    const { manager } = setup();
    manager.setContext({ screenReader: true });
    expect(manager.play(NAR, { kind: 'narration' })).toBe(true);
  });

  it('turning a setting off while its clip plays silences it at once, and drops the queue', () => {
    const { fake, manager } = setup();
    manager.playSequence([
      { assetId: NAR, kind: 'narration' },
      { assetId: NAR2, kind: 'narration' },
    ]);
    fake.start();
    manager.setSettings({ ...DEFAULT_SOUND_SETTINGS, narration: false });
    expect(manager.getSnapshot().playing).toBeNull();
    expect(fake.calls).toContain('clear');
    jest.advanceTimersByTime(5000);
    expect(fake.playCalls).toBe(1);
  });

  it('turning an unrelated setting off does not stop the clip', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.setSettings({ ...DEFAULT_SOUND_SETTINGS, characters: false });
    expect(manager.getSnapshot().playing).toBe(NAR);
  });

  it('isPlayable (the speaker button rule) follows the same gates', () => {
    const { manager } = setup({ narration: false });
    expect(manager.isPlayable(NAR, 'narration')).toBe(false);
    expect(manager.isPlayable(GAJJU, 'character')).toBe(true);
    expect(manager.isPlayable('mr-IN.narrator.word.missing', 'narration')).toBe(false);
  });
});

describe('stopping (R3)', () => {
  it.each([
    'screen left',
    'step changed',
    'app went to the background',
    'child changed',
    'master switched off',
  ])('stop(%s) silences the clip, clears the source and nothing resumes', (reason) => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.stop(reason);
    expect(manager.getSnapshot().playing).toBeNull();
    expect(fake.calls.at(-1)).toBe('clear');
    expect(fake.libraryResume()).toBe(false);
  });

  it('interrupt (call, alarm, another app, headphones) is counted when a clip was playing and is final', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.interrupt('incoming call');
    expect(manager.getStats().interruptions).toBe(1);
    expect(fake.libraryResume()).toBe(false);
  });

  it('an interrupt while nothing plays is cleaned up but not counted as an interruption', () => {
    const { fake, manager } = setup();
    manager.interrupt('app went to the background');
    expect(manager.getStats().interruptions).toBe(0);
    expect(fake.calls).toEqual(['clear']);
  });
});

describe('never resume automatically (R4)', () => {
  it('a pause nobody asked for during a clip is an interruption: the source is cleared and a resume is impossible', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    fake.systemPause();
    expect(manager.getSnapshot().playing).toBeNull();
    expect(manager.getStats().interruptions).toBe(1);
    expect(fake.libraryResume()).toBe(false);
    expect(fake.playing).toBe(false);
    jest.advanceTimersByTime(60_000);
    expect(fake.playCalls).toBe(1);
  });

  it('a pause during the gap or the second part of a sequence cancels the rest and nothing resumes', () => {
    const { fake, manager } = setup();
    manager.playSequence([
      { assetId: NAR, kind: 'narration' },
      { assetId: NAR2, kind: 'narration' },
    ]);
    fake.start();
    fake.finish();
    jest.advanceTimersByTime(100);
    fake.start();
    fake.systemPause();
    expect(fake.libraryResume()).toBe(false);
    jest.advanceTimersByTime(10_000);
    expect(fake.playCalls).toBe(2);
    expect(manager.getSnapshot().playing).toBeNull();
  });

  it('a library that plays on its own after the source was cleared is silenced and counted', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.interrupt('alarm');
    fake.forcePlaying();
    expect(manager.getStats().unrequested).toBe(1);
    expect(fake.calls.filter((c) => c === 'clear').length).toBe(2);
    expect(fake.playing).toBe(false);
  });

  it("only the child's next tap plays again", () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    fake.systemPause();
    expect(manager.play(NAR, { kind: 'narration' })).toBe(true);
    expect(fake.playCalls).toBe(2);
  });
});

describe('late events from cleared or replaced sources are ignored (R5)', () => {
  it('a finish that arrives after the clip was cleared (library emits finished for a null source)', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.interrupt('call');
    fake.lateEvent({ type: 'finished' });
    expect(manager.getStats().finished).toBe(0);
    expect(manager.getStats().ignoredEvents).toBeGreaterThan(0);
  });

  it("the old clip's finish arriving after a NEW clip was requested does not end the new clip", () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.play(NAR2, { kind: 'narration' }); // replaces
    fake.lateEvent({ type: 'finished' }); // the old one's finish: the new clip has not started
    expect(manager.getSnapshot().playing).toBe(NAR2);
    expect(manager.getStats().finished).toBe(0);
    fake.start();
    expect(manager.getSnapshot().playing).toBe(NAR2);
    fake.finish();
    expect(manager.getStats().finished).toBe(1);
  });

  it("an old token's events never touch a newer clip", () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    manager.play(NAR2, { kind: 'narration' });
    fake.start();
    fake.lateEvent({ type: 'finished', token: 1 });
    fake.lateEvent({ type: 'paused', token: 1 });
    fake.lateEvent({ type: 'failed', token: 1 });
    expect(manager.getSnapshot().playing).toBe(NAR2);
    expect(manager.getStats()).toMatchObject({ finished: 0, interruptions: 0, failures: 0 });
  });

  it('rapid replacement: many quick requests end with only the last clip, no unrequested end', () => {
    const { fake, manager } = setup();
    for (let i = 0; i < 20; i++) {
      manager.play(i % 2 ? NAR : NAR2, { kind: 'narration' });
      if (i % 3 === 0) fake.start();
      fake.lateEvent({ type: 'finished', token: i }); // a stale finish from the previous request
    }
    expect(manager.getStats().finished).toBe(0);
    expect(manager.getSnapshot().playing).toBe(NAR); // i = 19 is odd
    fake.start();
    fake.finish();
    expect(manager.getStats().finished).toBe(1);
  });
});

describe('missing and invalid clips fail gracefully (R6)', () => {
  it('a missing or malformed clip does nothing and says nothing', () => {
    const { fake, manager } = setup();
    expect(manager.play('mr-IN.narrator.word.missing', { kind: 'narration' })).toBe(false);
    expect(manager.play('mr-IN.narrator.word.broken', { kind: 'narration' })).toBe(false);
    expect(fake.playCalls).toBe(0);
  });

  it('an engine that throws is swallowed and counted; later clips still play', () => {
    const { fake, manager } = setup();
    fake.throwOnPlay();
    expect(manager.play(NAR, { kind: 'narration' })).toBe(false);
    expect(manager.failureCount(NAR)).toBe(1);
    fake.throwOnPlay(false);
    expect(manager.play(NAR2, { kind: 'narration' })).toBe(true);
  });

  it('a decode error is silent; after two failures the clip is no longer offered, and others are unaffected', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    fake.fail();
    expect(manager.isPlayable(NAR, 'narration')).toBe(true); // one failure: the child may press again
    manager.play(NAR, { kind: 'narration' });
    fake.fail();
    expect(manager.isPlayable(NAR, 'narration')).toBe(false);
    expect(manager.unavailableClips()).toEqual([NAR]);
    expect(manager.play(NAR, { kind: 'narration' })).toBe(false);
    expect(manager.play(NAR2, { kind: 'narration' })).toBe(true);
  });

  it('a clip that never starts is treated as failed after the timeout', () => {
    const { manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    jest.advanceTimersByTime(1000);
    expect(manager.failureCount(NAR)).toBe(1);
    expect(manager.getSnapshot().playing).toBeNull();
  });

  it('a whole session where every clip fails leaves the manager idle and responsive', () => {
    const { fake, manager } = setup();
    for (const id of [NAR, NAR2, GAJJU, FX]) {
      manager.play(id, { kind: id === GAJJU ? 'character' : id === FX ? 'effect' : 'narration' });
      fake.fail();
    }
    expect(manager.getSnapshot().playing).toBeNull();
    expect(manager.getStats().failures).toBe(4);
  });

  it('a listener that throws does not break playback', () => {
    const { manager } = setup();
    manager.subscribe(() => {
      throw new Error('bad listener');
    });
    expect(manager.play(NAR, { kind: 'narration' })).toBe(true);
  });
});

describe('dispose', () => {
  it('stops everything and ignores later events', () => {
    const { fake, manager } = setup();
    manager.play(NAR, { kind: 'narration' });
    manager.dispose();
    fake.start();
    expect(manager.getStats().ignoredEvents).toBe(0); // no longer subscribed
    expect(fake.calls.at(-1)).toBe('clear');
  });
});

describe('timing events for the pilot evaluation (plan 6.4)', () => {
  function timed() {
    const fake = createFakeEngine();
    let clock = 0;
    const events: { assetIds: string[]; totalMs: number; completed: boolean }[] = [];
    const manager = createAudioManager({
      engine: fake.engine,
      catalogue,
      sequenceGapMs: 100,
      startTimeoutMs: 1000,
      now: () => clock,
      onTiming: (e) => events.push(e),
    });
    return { fake, manager, events, advance: (ms: number) => (clock += ms) };
  }

  it('reports a single clip from request to its end', () => {
    const { fake, manager, events, advance } = timed();
    manager.play(NAR, { kind: 'narration' });
    advance(120);
    fake.start();
    advance(900);
    fake.finish();
    expect(events).toEqual([{ assetIds: [NAR], totalMs: 1020, completed: true }]);
  });

  it('reports a whole sequence once, including the gap between its parts', () => {
    const { fake, manager, events, advance } = timed();
    manager.playSequence([
      { assetId: NAR, kind: 'narration' },
      { assetId: GAJJU, kind: 'character' },
    ]);
    fake.start();
    advance(800);
    fake.finish();
    advance(100);
    jest.advanceTimersByTime(100);
    fake.start();
    advance(1500);
    fake.finish();
    expect(events).toEqual([{ assetIds: [NAR, GAJJU], totalMs: 2400, completed: true }]);
  });

  it('reports an interrupted, stopped or replaced request as not completed, and never throws into playback', () => {
    const { fake, manager, events, advance } = timed();
    manager.play(NAR, { kind: 'narration' });
    fake.start();
    advance(300);
    manager.play(NAR2, { kind: 'narration' }); // replaced
    fake.start();
    advance(200);
    manager.interrupt('call');
    manager.play(GAJJU, { kind: 'character' });
    manager.stop('left');
    expect(events.map((e) => [e.assetIds, e.completed])).toEqual([
      [[NAR], false],
      [[NAR2], false],
      [[GAJJU], false],
    ]);
    const throwing = createAudioManager({
      engine: createFakeEngine().engine,
      catalogue,
      onTiming: () => {
        throw new Error('listener');
      },
    });
    expect(() => {
      throwing.play(NAR, { kind: 'narration' });
      throwing.stop('x');
    }).not.toThrow();
  });
});
