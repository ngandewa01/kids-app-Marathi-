import type { EngineEvent } from '../../src/audio/engine';
import { AUDIO_MODE, createExpoEngine } from '../../src/audio/expoEngine';

const mockPlayers: MockPlayer[] = [];
type MockPlayer = {
  source: unknown;
  playing: boolean;
  listeners: ((s: Record<string, unknown>) => void)[];
  calls: string[];
  play(): void;
  pause(): void;
  replace(s: unknown): void;
  remove(): void;
  addListener(e: string, l: (s: Record<string, unknown>) => void): { remove(): void };
  emit(s: Record<string, unknown>): void;
};
const mockSetMode = jest.fn(() => Promise.resolve());
const mockSetActive = jest.fn(() => Promise.resolve());

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => {
    const p: MockPlayer = {
      source: null,
      playing: false,
      listeners: [],
      calls: [],
      play() {
        this.calls.push('play');
        this.playing = true;
      },
      pause() {
        this.calls.push('pause');
        this.playing = false;
      },
      replace(s) {
        this.calls.push(`replace:${String(s)}`);
        this.source = s;
      },
      remove() {
        this.calls.push('remove');
      },
      addListener(_e, l) {
        this.listeners.push(l);
        return { remove: () => undefined };
      },
      emit(s) {
        this.listeners.forEach((l) => l(s));
      },
    };
    mockPlayers.push(p);
    return p;
  }),
  setAudioModeAsync: (...a: unknown[]) =>
    (mockSetMode as unknown as (...x: unknown[]) => Promise<void>)(...a),
  setIsAudioActiveAsync: (...a: unknown[]) =>
    (mockSetActive as unknown as (...x: unknown[]) => Promise<void>)(...a),
}));

/** A real status for a clip comes at least ~100 ms after its request: step past the settle window first. */
const emitReal = (player: { emit(s: Record<string, unknown>): void }, s: Record<string, unknown>) => {
  jest.advanceTimersByTime(70);
  player.emit(s);
};
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const status = (s: Partial<{ playing: boolean; didJustFinish: boolean; error: string }>) => ({
  playing: false,
  didJustFinish: false,
  isLoaded: true,
  ...s,
});

beforeEach(() => {
  jest.useFakeTimers();
  mockPlayers.length = 0;
  mockSetMode.mockClear();
  mockSetActive.mockClear();
});
afterEach(() => jest.useRealTimers());

function setup(options = {}) {
  const engine = createExpoEngine(options);
  const events: EngineEvent[] = [];
  engine.subscribe((e) => events.push(e));
  return { engine, events };
}

describe('laziness (R2, R7)', () => {
  it('creating the engine makes no player, sets no audio mode and starts no timer', () => {
    setup();
    expect(mockPlayers).toHaveLength(0);
    expect(mockSetMode).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('the first play creates one player, sets the approved mode once, and plays', async () => {
    const { engine } = setup();
    engine.play(7, 1);
    await flush();
    expect(mockPlayers).toHaveLength(1);
    expect(mockSetMode).toHaveBeenCalledTimes(1);
    expect(mockSetMode).toHaveBeenCalledWith(AUDIO_MODE);
    expect(mockPlayers[0].calls).toEqual(['replace:7', 'play']);
    engine.play(8, 2);
    await flush();
    expect(mockPlayers).toHaveLength(1);
    expect(mockSetMode).toHaveBeenCalledTimes(1);
  });

  it('the audio mode is the approved one: duck others, respect the silent switch, no background, never mixWithOthers', () => {
    expect(AUDIO_MODE).toMatchObject({
      playsInSilentMode: false,
      interruptionMode: 'duckOthers',
      shouldPlayInBackground: false,
    });
    expect(AUDIO_MODE.interruptionMode).not.toBe('mixWithOthers');
  });
});

describe('mapping the library to events', () => {
  it('playing then finished', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    emitReal(mockPlayers[0], status({ playing: true })); // a repeat is not a second start
    emitReal(mockPlayers[0], status({ didJustFinish: true }));
    expect(events).toEqual([
      { token: 5, type: 'started' },
      { token: 5, type: 'finished' },
    ]);
  });

  it('a pause nobody asked for after starting is reported once as paused', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    emitReal(mockPlayers[0], status({ playing: false }));
    emitReal(mockPlayers[0], status({ playing: false }));
    expect(events.filter((e) => e.type === 'paused')).toEqual([{ token: 5, type: 'paused' }]);
  });

  it('not playing before it started is just loading, not a pause', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: false }));
    expect(events).toEqual([]);
  });

  it('a library error is reported as failed', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ error: 'decode' }));
    expect(events).toEqual([{ token: 5, type: 'failed', message: 'decode' }]);
  });

  it('a throwing replace is reported as failed, not thrown', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    mockPlayers[0].replace = () => {
      throw new Error('bad file');
    };
    engine.play(2, 6);
    await flush();
    expect(events).toEqual([{ token: 6, type: 'failed', message: 'Error: bad file' }]);
  });
});

describe('clear: strategy S1, nothing left to resume (R4, R5)', () => {
  it('pauses and clears the source but keeps the player', async () => {
    const { engine } = setup();
    engine.play(1, 5);
    await flush();
    engine.clear();
    expect(mockPlayers).toHaveLength(1);
    expect(mockPlayers[0].calls.slice(-2)).toEqual(['pause', 'replace:null']);
  });

  it("the library's finished event for the cleared source carries no token", async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    engine.clear();
    emitReal(mockPlayers[0], status({ didJustFinish: true }));
    expect(events.at(-1)).toEqual({ token: null, type: 'finished' });
  });

  it('after a clear, a player that reports playing is "unexpected playing" and a pause is not a pause event', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    engine.clear();
    emitReal(mockPlayers[0], status({ playing: false }));
    emitReal(mockPlayers[0], status({ playing: true }));
    expect(events.filter((e) => e.type === 'paused')).toEqual([]);
    expect(events.at(-1)).toEqual({ token: null, type: 'unexpected-playing' });
  });

  it('the watchdog reports a player that plays while nothing was requested', async () => {
    const { engine, events } = setup({ watchdogMs: 100 });
    engine.play(1, 5);
    await flush();
    engine.clear();
    mockPlayers[0].playing = true;
    jest.advanceTimersByTime(100);
    expect(events.at(-1)).toEqual({ token: null, type: 'unexpected-playing' });
  });

  it('a play that was replaced while the audio mode was being set never reaches the player', async () => {
    const { engine } = setup();
    engine.play(1, 5);
    engine.play(2, 6); // before the first microtasks ran
    await flush();
    const calls = mockPlayers[0].calls;
    expect(calls).toEqual(['replace:2', 'play']);
  });

  it("a replaced source's late finish is tagged with the new token and only counts after the new clip started", async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    engine.play(2, 6);
    await flush();
    emitReal(mockPlayers[0], status({ didJustFinish: true })); // the old clip's finish
    expect(events.at(-1)).toEqual({ token: 6, type: 'finished' }); // the manager drops it: token 6 has not started
  });
});

describe("status events right after a request belong to the previous clip (found on the owner's phone)", () => {
  it('a status from the PREVIOUS clip right after a new request is ignored: no false start, no false interruption', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true })); // clip 5 is really playing
    events.length = 0;
    engine.clear();
    engine.play(2, 6); // the step changed
    await flush();
    mockPlayers[0].emit(status({ playing: true })); // clip 5's status, delivered late (about 16 ms after the request)
    mockPlayers[0].emit(status({ playing: false })); // and then the pause of clip 5
    expect(events).toEqual([]); // not a start of clip 6, and not a pause of it
    emitReal(mockPlayers[0], status({ playing: true })); // clip 6 really starts
    emitReal(mockPlayers[0], status({ didJustFinish: true }));
    expect(events).toEqual([
      { token: 6, type: 'started' },
      { token: 6, type: 'finished' },
    ]);
  });

  it('a real interruption of a clip that is playing is still reported', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    jest.advanceTimersByTime(2000);
    mockPlayers[0].emit(status({ playing: false })); // the system paused it, seconds into the clip
    expect(events).toEqual([
      { token: 5, type: 'started' },
      { token: 5, type: 'paused' },
    ]);
  });

  it("a stale 'playing' right after a clear is the cleared clip's, not sound nobody asked for (found on the owner's phone)", async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    events.length = 0;
    engine.clear(); // the step changed and nothing new was requested
    jest.advanceTimersByTime(11);
    mockPlayers[0].emit(status({ playing: true })); // the old clip's last status, 11 ms later
    expect(events).toEqual([]);
  });

  it('sound nobody asked for is still reported once the settle window after a clear has passed', async () => {
    const { engine, events } = setup();
    engine.play(1, 5);
    await flush();
    engine.clear();
    emitReal(mockPlayers[0], status({ playing: true }));
    expect(events.at(-1)).toEqual({ token: null, type: 'unexpected-playing' });
  });

  it('the watchdog stays quiet inside the window after a clear and reports after it', async () => {
    const { engine, events } = setup({ watchdogMs: 20 });
    engine.play(1, 5);
    await flush();
    engine.clear();
    mockPlayers[0].playing = true;
    jest.advanceTimersByTime(40);
    expect(events).toEqual([]);
    jest.advanceTimersByTime(40);
    expect(events.at(-1)).toEqual({ token: null, type: 'unexpected-playing' });
  });
});

describe('release and the optional session release', () => {
  it('release removes the player and stops the watchdog', async () => {
    const { engine } = setup();
    engine.play(1, 5);
    await flush();
    engine.release();
    expect(mockPlayers[0].calls).toContain('remove');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('by default the audio session is not touched; with the option it is deactivated after each clip', async () => {
    const plain = setup();
    plain.engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    emitReal(mockPlayers[0], status({ didJustFinish: true }));
    expect(mockSetActive).not.toHaveBeenCalled();

    mockPlayers.length = 0;
    const opt = setup({ releaseSessionAfterClip: true });
    opt.engine.play(1, 5);
    await flush();
    emitReal(mockPlayers[0], status({ playing: true }));
    emitReal(mockPlayers[0], status({ didJustFinish: true }));
    await flush();
    expect(mockSetActive).toHaveBeenCalledWith(true);
    expect(mockSetActive).toHaveBeenLastCalledWith(false);
  });
});
