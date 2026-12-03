import { clearLog, getCounters, getEntries } from '../../src/dev/spikes/audioA0/eventLog';
import {
  createGuardedPlayer,
  type AudioApi,
  type PlayerLike,
  type SourceLike,
  type Strategy,
  type StatusLike,
} from '../../src/dev/spikes/audioA0/guardedPlayer';
import {
  addSample,
  buildReport,
  clearResults,
  decideVerdict,
  passesInARow,
  runs,
  strategiesMeetingTheRequirement,
} from '../../src/dev/spikes/audioA0/results';
import { describe as describeStats, drift, summarize } from '../../src/dev/spikes/audioA0/stats';

/**
 * Milestone 4, A0. The pure parts of the spike, on a FAKE library that behaves the way the expo-audio
 * source reads on Android: a focus loss pauses a playing player and remembers it; when focus returns it
 * resumes every remembered player that is still registered and still has a source.
 * (The real phone decides the real answer: tests T7 to T9 in docs/MILESTONE_4_A0_PLAN.md.)
 */

const status = (over: Partial<StatusLike> = {}): StatusLike => ({
  playing: false,
  didJustFinish: false,
  isLoaded: true,
  currentTime: 0,
  ...over,
});

class FakeLibrary {
  registered = new Set<FakePlayer>();
  sessionActive = true;
  create(): FakePlayer {
    const player = new FakePlayer(this);
    this.registered.add(player);
    return player;
  }
  /** A call or alarm: playing players are paused and remembered. */
  focusLossTransient() {
    for (const p of this.registered) if (p.playing) p.systemPause();
  }
  /** The call ends: the library resumes what it paused (the behaviour the guard must defeat). */
  focusGain() {
    for (const p of this.registered) p.systemResumeIfRemembered();
  }
}

class FakePlayer implements PlayerLike {
  playing = false;
  source: SourceLike = null;
  pausedBySystem = false;
  removed = false;
  calls: string[] = [];
  private listeners: ((s: StatusLike) => void)[] = [];
  constructor(private library: FakeLibrary) {}
  addListener(_event: 'playbackStatusUpdate', listener: (s: StatusLike) => void) {
    this.listeners.push(listener);
    return { remove: () => (this.listeners = this.listeners.filter((l) => l !== listener)) };
  }
  emit(s: StatusLike) {
    [...this.listeners].forEach((l) => l(s));
  }
  replace(source: SourceLike) {
    this.calls.push(`replace:${source === null ? 'null' : 'source'}`);
    this.source = source;
    this.pausedBySystem = false;
  }
  play() {
    this.calls.push('play');
    this.playing = true;
    this.emit(status({ playing: true }));
  }
  pause() {
    this.calls.push('pause');
    this.playing = false;
    this.pausedBySystem = false;
    this.emit(status());
  }
  remove() {
    this.calls.push('remove');
    this.removed = true;
    this.library.registered.delete(this);
  }
  systemPause() {
    this.playing = false;
    this.pausedBySystem = true;
    this.emit(status());
  }
  systemResumeIfRemembered() {
    if (this.pausedBySystem && this.source !== null && !this.removed) {
      this.pausedBySystem = false;
      this.playing = true;
      this.emit(status({ playing: true }));
    }
  }
  finish() {
    this.playing = false;
    this.emit(status({ didJustFinish: true }));
  }
}

function setup(strategy: Strategy) {
  const library = new FakeLibrary();
  let time = 1000;
  const sessionCalls: boolean[] = [];
  const api: AudioApi = {
    createPlayer: () => library.create(),
    setActive: async (active) => {
      sessionCalls.push(active);
      library.sessionActive = active;
    },
    now: () => time,
  };
  const latencies: number[] = [];
  const events = {
    onLatency: (ms: number) => latencies.push(ms),
    onEnded: jest.fn(),
    onInterrupted: jest.fn(),
  };
  const guard = createGuardedPlayer(api, () => strategy, events);
  const advance = (ms: number) => (time += ms);
  return { library, guard, events, latencies, sessionCalls, advance };
}

beforeEach(() => {
  clearLog();
  clearResults();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

const LONG = 7;

describe('the guard, on a library that resumes after a call', () => {
  it('baseline (no strategy): the library resumes by itself, and the panel flags it as a failure', async () => {
    const { library, guard } = setup('none');
    await guard.play(LONG, 'long');
    library.focusLossTransient();
    expect(getCounters().interruptions).toBe(1);
    library.focusGain();
    expect(getCounters().unrequestedPlays).toBe(1);
    expect(getEntries().some((e) => e.kind === 'flag')).toBe(true);
  });

  it.each(['S1', 'S2', 'S3'] as const)('%s: after a call nothing resumes', async (strategy) => {
    const { library, guard, events } = setup(strategy);
    await guard.play(LONG, 'long');
    library.focusLossTransient();
    library.focusGain();
    jest.advanceTimersByTime(60_000);
    expect(getCounters().unrequestedPlays).toBe(0);
    expect(getCounters().interruptions).toBe(1);
    expect(events.onInterrupted).toHaveBeenCalledTimes(1);
    expect(guard.isExpectingSound).toBe(false);
  });

  it('S1 keeps the player but clears its source; S2 releases it; S3 releases it and deactivates the session', async () => {
    const s1 = setup('S1');
    await s1.guard.play(LONG, 'long');
    const kept = [...s1.library.registered][0];
    s1.library.focusLossTransient();
    expect(kept.calls).toEqual(expect.arrayContaining(['pause', 'replace:null']));
    expect(s1.library.registered.size).toBe(1);

    const s2 = setup('S2');
    await s2.guard.play(LONG, 'long');
    s2.library.focusLossTransient();
    expect(s2.library.registered.size).toBe(0);
    expect(s2.guard.hasPlayer).toBe(false);

    const s3 = setup('S3');
    await s3.guard.play(LONG, 'long');
    s3.library.focusLossTransient();
    await Promise.resolve();
    expect(s3.library.registered.size).toBe(0);
    expect(s3.sessionCalls).toEqual([true, false]);
  });

  it('plays again on the next tap after an interruption (a fresh player for S2 and S3)', async () => {
    for (const strategy of ['S1', 'S2', 'S3'] as const) {
      const { library, guard } = setup(strategy);
      await guard.play(LONG, 'long');
      library.focusLossTransient();
      await guard.play(LONG, 'again');
      expect(guard.isExpectingSound).toBe(true);
      expect([...library.registered].some((p) => p.playing)).toBe(true);
    }
  });

  it('treats a clip finishing, a stop and a replace as normal, never as an interruption', async () => {
    const { library, guard, events } = setup('S2');
    await guard.play(LONG, 'a');
    await guard.play(LONG, 'b'); // replace mid-clip
    [...library.registered][0].finish();
    expect(events.onEnded).toHaveBeenCalledTimes(1);
    await guard.play(LONG, 'c');
    guard.stop('button');
    expect(getCounters().interruptions).toBe(0);
    expect(getCounters().unrequestedPlays).toBe(0);
  });

  it('counts the time from the request to the first "playing" as the latency, once per request', async () => {
    const { guard, latencies, advance } = setup('S1');
    const pending = guard.play(LONG, 'a');
    advance(0);
    await pending;
    expect(latencies).toHaveLength(1);
    expect(latencies[0]).toBeGreaterThanOrEqual(0);
  });

  it('the app going to the background is an interruption the guard handles (T12)', async () => {
    const { library, guard } = setup('S2');
    await guard.play(LONG, 'long');
    guard.interrupt('app went to background');
    expect(library.registered.size).toBe(0);
    library.focusGain();
    expect(getCounters().unrequestedPlays).toBe(0);
  });

  it('releasing the player (the panel closing, T13) leaves nothing registered to play', async () => {
    const { library, guard } = setup('S1');
    await guard.play(LONG, 'long');
    guard.release('panel closed');
    expect(library.registered.size).toBe(0);
    library.focusGain();
    expect(getCounters().unrequestedPlays).toBe(0);
  });

  it('the watchdog flags a player that is playing when nobody asked, even without a status event', async () => {
    const { library, guard } = setup('none');
    await guard.play(LONG, 'long');
    const player = [...library.registered][0];
    guard.stop('button');
    player.playing = true; // sound appears with no status event
    jest.advanceTimersByTime(300);
    expect(getCounters().unrequestedPlays).toBe(1);
  });
});

describe('the A0 report numbers', () => {
  it('summarises latency: median, 95th percentile, worst', () => {
    const values = Array.from({ length: 20 }, (_, i) => (i + 1) * 10); // 10..200
    expect(summarize(values)).toEqual({ n: 20, median: 105, p95: 190, worst: 200, mean: 105 });
    expect(summarize([])).toBeNull();
    expect(describeStats(null)).toBe('no data');
    expect(summarize([5])).toMatchObject({ median: 5, p95: 5, worst: 5 });
  });

  it('compares the last 50 plays with the first 50 (within 20%)', () => {
    const steady = [...Array(50).fill(100), ...Array(100).fill(110), ...Array(50).fill(115)];
    expect(drift(steady)).toMatchObject({ within20Percent: true });
    const slower = [...Array(50).fill(100), ...Array(100).fill(110), ...Array(50).fill(130)];
    expect(drift(slower)).toMatchObject({ within20Percent: false, ratio: 1.3 });
    expect(drift([1, 2, 3])).toBeNull();
  });

  it('requires 3 passes in a row, for each of T7, T8 and T9, with the same strategy', () => {
    const add = (test: string, strategy: string, verdict: 'PASS' | 'FAIL') =>
      runs.push({
        test,
        strategy,
        condition: 'normal',
        repeat: runs.length + 1,
        verdict,
        unrequested: 0,
        note: '',
      });
    for (const test of ['T7', 'T8', 'T9']) for (let i = 0; i < 3; i += 1) add(test, 'S2', 'PASS');
    for (const test of ['T7', 'T8']) for (let i = 0; i < 3; i += 1) add(test, 'S1', 'PASS');
    add('T9', 'S1', 'PASS');
    add('T9', 'S1', 'FAIL');
    add('T9', 'S1', 'PASS');
    expect(passesInARow('T9', 'S2')).toBe(3);
    expect(passesInARow('T9', 'S1')).toBe(1); // a failure breaks the run
    expect(strategiesMeetingTheRequirement(['none', 'S1', 'S2', 'S3'])).toEqual(['S2']);
  });

  it('builds a report that states the mandatory requirement honestly, and what could not be tested', () => {
    addSample('T1 preloaded [normal]', 80);
    addSample('T1 preloaded [normal]', 120);
    runs.push({
      test: 'T7',
      strategy: 'S1',
      condition: 'normal',
      repeat: 1,
      verdict: 'FAIL',
      unrequested: 1,
      note: 'resumed',
    });
    const text = buildReport({
      meta: { Phone: 'android 36' },
      entries: [{ at: 0, kind: 'note', text: 'hello' }],
      strategies: ['none', 'S1'],
    });
    expect(text).toContain('T1 preloaded [normal]: n=2 median 100 ms');
    expect(text).toContain('T7 S1 [normal] #1: FAIL (unrequested sounds: 1) - resumed');
    expect(text).toContain('NO strategy has met the requirement yet');
    expect(text).toContain('The requirement is not weakened');
    expect(text).toContain('T19 iOS');
    expect(text).toContain('NOTE hello');
  });
});

describe('the log stays short enough to send', () => {
  it('records state changes and a 5-second tick, not a line per 100 ms status update', async () => {
    const { library, guard } = setup('S1');
    await guard.play(LONG, 'long');
    const player = [...library.registered][0];
    for (let i = 0; i < 200; i += 1) player.emit(status({ playing: true, currentTime: i / 10 })); // 20 s of 100 ms updates
    const lines = getEntries().filter((e) => e.kind === 'status');
    expect(lines.length).toBeLessThan(12);
    expect(lines.some((e) => e.text.startsWith('still playing'))).toBe(true);
  });

  it('puts the latency of every play in the log, even outside a numbered series', async () => {
    const { guard } = setup('S1');
    await guard.play(LONG, 'long');
    expect(getEntries().some((e) => e.text.startsWith('playing after'))).toBe(true);
  });

  it('keeps only the latest 250 entries in the report', () => {
    const entries = Array.from({ length: 400 }, (_, i) => ({ at: i, kind: 'note' as const, text: `n${i}` }));
    const text = buildReport({ meta: {}, entries, strategies: ['S1'] });
    expect(text).toContain('250 of 400');
    expect(text).toContain('n399');
    expect(text).not.toContain('NOTE n100');
  });
});

describe('the guided interruption test decides its own verdict', () => {
  it('FAIL when any sound nobody asked for was flagged, PASS when interrupted and quiet, INCONCLUSIVE when never interrupted', () => {
    expect(decideVerdict({ interruptions: 1, unrequestedPlays: 1 })).toBe('FAIL');
    expect(decideVerdict({ interruptions: 0, unrequestedPlays: 1 })).toBe('FAIL');
    expect(decideVerdict({ interruptions: 1, unrequestedPlays: 0 })).toBe('PASS');
    expect(decideVerdict({ interruptions: 0, unrequestedPlays: 0 })).toBe('INCONCLUSIVE');
  });

  it('end to end on the fake library: a call with no resume passes, a call with a resume fails', async () => {
    const quiet = setup('S1');
    await quiet.guard.play(LONG, 'long');
    quiet.library.focusLossTransient();
    quiet.library.focusGain();
    expect(decideVerdict(getCounters())).toBe('PASS');

    clearLog();
    const resumed = setup('none');
    await resumed.guard.play(LONG, 'long');
    resumed.library.focusLossTransient();
    resumed.library.focusGain();
    expect(decideVerdict(getCounters())).toBe('FAIL');
  });
});

describe('only an interruption of a clip that is playing counts (found in the owner’s full report)', () => {
  it('the app going to the background while nothing plays is not an interruption, so a tone that finished untouched is INCONCLUSIVE', async () => {
    const { library, guard, events } = setup('S1');
    await guard.play(LONG, 'long');
    [...library.registered][0].finish(); // the 20 s tone played to the end, nobody interrupted it
    guard.interrupt('app went to background'); // the owner leaves the app afterwards
    guard.interrupt('app went to background');
    expect(getCounters().interruptions).toBe(0);
    expect(events.onInterrupted).not.toHaveBeenCalled();
    expect(decideVerdict(getCounters())).toBe('INCONCLUSIVE');
    expect(getEntries().some((e) => e.text.includes('not an interruption of a test'))).toBe(true);
  });

  it('still cleans up when nothing was playing (S2 releases the player, so nothing can resume later)', async () => {
    const { library, guard } = setup('S2');
    await guard.play(LONG, 'long');
    [...library.registered][0].finish();
    guard.interrupt('app went to background');
    expect(library.registered.size).toBe(0);
  });

  it('a clip that really is playing when the app goes to the background still counts', async () => {
    const { guard } = setup('S1');
    await guard.play(LONG, 'long');
    guard.interrupt('app went to background');
    expect(getCounters().interruptions).toBe(1);
  });
});
