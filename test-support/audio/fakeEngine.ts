import type { ClipSource } from '../../src/audio/catalogue';
import type { AudioEngine, EngineEvent } from '../../src/audio/engine';

/**
 * A scriptable stand-in for the sound library, for tests. It models the parts that matter to the rules: the library
 * tags events with the request that is current IN THE ENGINE (so a cleared source is untagged), a pause can be made by
 * the "system", and a library that tries to resume by itself can only do so if the source was not cleared.
 * Test only: nothing in src/ imports this file.
 */
export function createFakeEngine() {
  const listeners = new Set<(event: EngineEvent) => void>();
  let expectedToken: number | null = null;
  let source: ClipSource | null = null;
  let playing = false;
  const calls: string[] = [];
  let playThrows = false;

  const emit = (event: EngineEvent) => {
    for (const listener of [...listeners]) listener(event);
  };

  const engine: AudioEngine = {
    play(next, token) {
      calls.push(`play#${token}`);
      if (playThrows) throw new Error('engine failure');
      expectedToken = token;
      source = next;
      playing = false;
    },
    clear() {
      calls.push('clear');
      expectedToken = null;
      source = null;
      playing = false;
    },
    release() {
      calls.push('release');
      expectedToken = null;
      source = null;
      playing = false;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  return {
    engine,
    calls,
    get playing() {
      return playing;
    },
    get source() {
      return source;
    },
    get expectedToken() {
      return expectedToken;
    },
    get playCalls() {
      return calls.filter((c) => c.startsWith('play#')).length;
    },
    throwOnPlay: (value = true) => {
      playThrows = value;
    },
    /** The library reports the clip is playing. */
    start: () => {
      playing = true;
      emit({ token: expectedToken, type: 'started' });
    },
    /** The clip reaches its end. */
    finish: () => {
      playing = false;
      emit({ token: expectedToken, type: 'finished' });
    },
    /** The library reports an error for the current request. */
    fail: (message = 'decode error') => emit({ token: expectedToken, type: 'failed', message }),
    /** A call, an alarm, another app or headphones pause the player. */
    systemPause: () => {
      playing = false;
      emit({ token: expectedToken, type: 'paused' });
    },
    /**
     * The library tries to resume by itself after a system pause. It can only do so if a source is still loaded.
     * Returns whether sound would now be playing (it must never be, after the manager handled the interruption).
     */
    libraryResume: () => {
      if (source !== null) {
        playing = true;
        emit({ token: expectedToken, type: 'unexpected-playing' });
      }
      return playing;
    },
    /** A buggy library plays even though the source was cleared: the watchdog reports it. */
    forcePlaying: () => {
      playing = true;
      emit({ token: null, type: 'unexpected-playing' });
    },
    /** A late finish for a source that is no longer current: tagged with whatever the engine thinks is current. */
    lateEvent: (event: Omit<EngineEvent, 'token'> & { token?: number | null }) =>
      emit({ token: event.token === undefined ? expectedToken : event.token, ...event }),
  };
}

export type FakeEngine = ReturnType<typeof createFakeEngine>;
