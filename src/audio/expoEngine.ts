import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';
import type { ClipSource } from './catalogue';
import type { AudioEngine, EngineEvent } from './engine';

/**
 * THE ONLY FILE THAT IMPORTS `expo-audio` (enforced by lint and by a test). It turns the library's player into the small
 * AudioEngine the manager understands.
 *
 * What A0 showed on the owner's phone and this file relies on (docs/MILESTONE_4_A0_REPORT.md):
 *  - `expo-audio` can resume a player it paused on a focus loss, so after any interruption the manager asks for `clear()`:
 *    pause AND `replace(null)`, keeping the player. With no source loaded there is nothing to resume (strategy S1).
 *  - the library emits a "finished" status for a cleared source; here such an event is tagged `token: null` and ignored.
 *  - status events carry no source identity, so each event is tagged with the token of the request that is current in
 *    THIS file. A replaced source's late event can only be tagged with the new token, so a finish is reported only after
 *    that request has been seen playing (the manager enforces the same rule).
 *  - FOUND ON THE OWNER'S PHONE (A3 device report): right after a step changed, a status from the PREVIOUS clip ("playing",
 *    then "not playing") arrived 10 to 16 ms after the next clip was requested and was taken for the new clip starting and
 *    then being paused by the system: the new clip was cut and counted as an interruption. A real clip cannot start sooner
 *    than about 100 ms after its request (A0 measured 105 to 197 ms), so every status in the first SETTLE_MS after a
 *    request is ignored. A clip that is really playing, and a real interruption of it, are unaffected.
 *
 * Nothing here runs until the first clip is requested: no player, no audio mode, no timer (requirement R7).
 */

/** The configuration approved in D5 and used in every A0 run. `mixWithOthers` is NOT used (needs separate approval). */
export const AUDIO_MODE = {
  playsInSilentMode: false,
  interruptionMode: 'duckOthers',
  shouldPlayInBackground: false,
  allowsRecording: false,
  shouldRouteThroughEarpiece: false,
} as const;

type Status = {
  playing: boolean;
  didJustFinish: boolean;
  isLoaded?: boolean;
  error?: string | null;
};

type PlayerLike = {
  play(): void;
  pause(): void;
  replace(source: ClipSource | null): void;
  remove(): void;
  addListener(event: 'playbackStatusUpdate', listener: (status: Status) => void): { remove(): void };
  readonly playing: boolean;
};

export type ExpoEngineOptions = {
  /** Also deactivate the audio session after each clip (a measurable fallback if another app's audio is not restored promptly). */
  releaseSessionAfterClip?: boolean;
  /** How often the watchdog looks for sound nobody asked for, in milliseconds. */
  watchdogMs?: number;
  /** Status events this soon after a request cannot be about the new clip and are ignored (see above). */
  settleMs?: number;
  now?: () => number;
};

export function createExpoEngine(options: ExpoEngineOptions = {}): AudioEngine {
  const listeners = new Set<(event: EngineEvent) => void>();
  let player: PlayerLike | null = null;
  let subscription: { remove(): void } | null = null;
  let watchdog: ReturnType<typeof setInterval> | null = null;
  let modeReady: Promise<void> | null = null;
  /** The token of the request this engine is playing for; null after a clear. */
  let expectedToken: number | null = null;
  let started = false;
  let sessionActive = false;
  const settleMs = options.settleMs ?? 60;
  const now = options.now ?? Date.now;
  /** Until this time, status events belong to an earlier clip. */
  let settleUntil = 0;

  const emit = (event: EngineEvent) => {
    for (const listener of [...listeners]) {
      try {
        listener(event);
      } catch {
        // the manager must never be able to break the library callback
      }
    }
  };

  function onStatus(status: Status) {
    // A status right after a request or a clear is the previous clip's: ignore it. Sound nobody asked for is still
    // caught: the watchdog looks again once the window has passed.
    if (now() < settleUntil) return;
    if (status.error) {
      emit({ token: expectedToken, type: 'failed', message: String(status.error) });
      return;
    }
    if (status.playing) {
      if (expectedToken === null) {
        emit({ token: null, type: 'unexpected-playing' });
        return;
      }
      if (!started) {
        started = true;
        emit({ token: expectedToken, type: 'started' });
      }
      return;
    }
    if (status.didJustFinish) {
      const token = expectedToken; // null for a cleared source: the manager ignores it
      const wasStarted = started;
      started = false;
      emit({ token, type: 'finished' });
      if (token !== null && wasStarted && options.releaseSessionAfterClip) void deactivate();
      return;
    }
    if (started && expectedToken !== null) {
      // Not playing, not finished, and nobody asked to stop: the system paused us.
      started = false;
      emit({ token: expectedToken, type: 'paused' });
    }
  }

  function ensurePlayer(): PlayerLike {
    if (!player) {
      player = createAudioPlayer(null, { updateInterval: 100 }) as unknown as PlayerLike;
      subscription = player.addListener('playbackStatusUpdate', onStatus);
      // Catches a resume the status events might not report: the player says it is playing while nothing was requested.
      watchdog = setInterval(() => {
        if (player && player.playing && expectedToken === null && now() >= settleUntil)
          emit({ token: null, type: 'unexpected-playing' });
      }, options.watchdogMs ?? 250);
    }
    return player;
  }

  async function deactivate() {
    try {
      await setIsAudioActiveAsync(false);
      sessionActive = false;
    } catch {
      // not fatal
    }
  }

  return {
    play(source, token) {
      expectedToken = token;
      started = false;
      settleUntil = now() + settleMs;
      const p = ensurePlayer();
      // The audio mode is set once, on the first request (never at start-up). A failure is not fatal: the library default applies.
      modeReady ??= setAudioModeAsync(AUDIO_MODE).catch(() => undefined);
      void modeReady.then(async () => {
        if (expectedToken !== token) return; // replaced, stopped or interrupted while the mode was being set
        try {
          if (options.releaseSessionAfterClip && !sessionActive) {
            await setIsAudioActiveAsync(true);
            sessionActive = true;
            if (expectedToken !== token) return;
          }
          p.replace(source);
          p.play();
          settleUntil = now() + settleMs; // from the moment the new clip was really started
        } catch (error) {
          emit({ token, type: 'failed', message: String(error) });
        }
      });
    },
    clear() {
      expectedToken = null;
      started = false;
      settleUntil = now() + settleMs;
      if (!player) return;
      try {
        player.pause();
        player.replace(null);
      } catch {
        // already gone
      }
      if (options.releaseSessionAfterClip) void deactivate();
    },
    release() {
      expectedToken = null;
      started = false;
      if (watchdog) clearInterval(watchdog);
      watchdog = null;
      subscription?.remove();
      subscription = null;
      try {
        player?.remove();
      } catch {
        // already released
      }
      player = null;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
