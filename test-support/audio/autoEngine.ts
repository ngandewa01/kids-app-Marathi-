import type { ClipSource } from '../../src/audio/catalogue';
import type { AudioEngine, EngineEvent } from '../../src/audio/engine';

/**
 * An engine that behaves by itself, for whole-lesson tests. Like the real adapter it tags events with the request that
 * is current, drops events for a request that was replaced or cleared, and never plays anything. Modes:
 *   normal     the clip starts and finishes
 *   throw      play() throws
 *   error      the library reports an error
 *   never      nothing ever happens (a hanging load)
 *   interrupt  the clip starts and the system pauses it
 */
export type AutoMode = 'normal' | 'throw' | 'error' | 'never' | 'interrupt';

export function createAutoEngine(initial: AutoMode = 'normal') {
  let mode: AutoMode = initial;
  let expected: number | null = null;
  const listeners = new Set<(event: EngineEvent) => void>();
  /** The source of every play call, in order. */
  const plays: ClipSource[] = [];
  const emit = (event: EngineEvent) => listeners.forEach((l) => l(event));
  const later = (token: number, work: () => void) =>
    void Promise.resolve().then(() => {
      if (expected === token) work();
    });

  const engine: AudioEngine = {
    play(source, token) {
      plays.push(source);
      if (mode === 'throw') throw new Error('engine failure');
      expected = token;
      if (mode === 'normal') {
        later(token, () => emit({ token, type: 'started' }));
        later(token, () => undefined);
        void Promise.resolve()
          .then(() => undefined)
          .then(() => later(token, () => emit({ token, type: 'finished' })));
      } else if (mode === 'error') {
        later(token, () => emit({ token, type: 'failed', message: 'decode error' }));
      } else if (mode === 'interrupt') {
        later(token, () => emit({ token, type: 'started' }));
        void Promise.resolve()
          .then(() => undefined)
          .then(() => later(token, () => emit({ token, type: 'paused' })));
      }
    },
    clear() {
      expected = null;
    },
    release() {
      expected = null;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    engine,
    plays,
    setMode: (next: AutoMode) => {
      mode = next;
    },
  };
}
export type AutoEngine = ReturnType<typeof createAutoEngine>;
