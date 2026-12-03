import { log, notePlay } from './eventLog';

/**
 * A PROTOTYPE of the audio manager's interruption guard, for the A0 spike only (developer tools).
 * A2 rebuilds this properly, with tests and the production design. Nothing outside src/dev imports it.
 *
 * The rule it tests: audio must NEVER resume by itself after a call, alarm or another app's sound.
 * `expo-audio` can resume a player it paused on a focus loss, so the guard treats any pause it did not
 * ask for as an interruption and makes resuming impossible, using one of these strategies:
 *   none  do nothing (observe what the library does by itself: the baseline)
 *   S1    pause, clear the source; reuse the player on the next tap
 *   S2    release the player; create a new one on the next tap
 *   S3    S2, plus deactivate the audio session
 * (S4, mixWithOthers, is NOT implemented: it needs the owner's separate approval. S5 is a report, not code.)
 */

export type Strategy = 'none' | 'S1' | 'S2' | 'S3';
export const STRATEGIES: readonly Strategy[] = ['none', 'S1', 'S2', 'S3'];

export type StatusLike = {
  playing: boolean;
  didJustFinish: boolean;
  isLoaded: boolean;
  currentTime: number;
  playbackState?: string;
  timeControlStatus?: string;
  reasonForWaitingToPlay?: string;
  error?: string | null;
};

export type SourceLike = number | { uri: string } | null;

export type PlayerLike = {
  play(): void;
  pause(): void;
  replace(source: SourceLike): void;
  remove(): void;
  addListener(event: 'playbackStatusUpdate', listener: (status: StatusLike) => void): { remove(): void };
  readonly playing: boolean;
};

export type AudioApi = {
  createPlayer(): PlayerLike;
  setActive(active: boolean): Promise<void>;
  now(): number;
};

export type GuardEvents = {
  /** Milliseconds from the play request to the player reporting that it is playing. */
  onLatency?: (ms: number) => void;
  onEnded?: () => void;
  onInterrupted?: (reason: string) => void;
};

export function createGuardedPlayer(api: AudioApi, getStrategy: () => Strategy, events: GuardEvents = {}) {
  let player: PlayerLike | null = null;
  let subscription: { remove(): void } | null = null;
  let watchdog: ReturnType<typeof setInterval> | null = null;
  /** True from a play request until the clip ends, is stopped, or is interrupted. */
  let expectedPlaying = false;
  /** True once the library has reported `playing` for the current request. Before that, "not playing" is just loading. */
  let hasStarted = false;
  let requestedAt = 0;
  let unrequestedEpisode = false;
  let label = '';
  /** The last logged state, so a status that only moves the clock forward is not logged 10 times a second. */
  let lastStateKey = '';
  let lastTickLogged = -1;

  const fmt = (s: StatusLike) =>
    `playing=${s.playing} loaded=${s.isLoaded} finished=${s.didJustFinish} t=${s.currentTime.toFixed(2)} state=${s.playbackState ?? '-'} control=${s.timeControlStatus ?? '-'} wait=${s.reasonForWaitingToPlay ?? '-'}${s.error ? ` error=${s.error}` : ''}`;

  function release(why: string) {
    if (watchdog) clearInterval(watchdog);
    watchdog = null;
    subscription?.remove();
    subscription = null;
    if (player) {
      try {
        player.remove();
      } catch {
        // already released
      }
      log('guard', `player released (${why})`);
    }
    player = null;
  }

  function startWatchdog() {
    if (watchdog) return;
    // Catches a resume the status events might not report: the player says it is playing while nothing was requested.
    watchdog = setInterval(() => {
      if (player && player.playing && !expectedPlaying) flagUnrequested('watchdog saw the player playing');
    }, 250);
  }

  function flagUnrequested(how: string) {
    if (unrequestedEpisode) return;
    unrequestedEpisode = true;
    log('flag', `UNREQUESTED PLAYBACK (${how}). Sound started that nobody asked for.`);
    // Silence it at once. This does not undo the failure: the test counts the flag.
    try {
      player?.pause();
    } catch {
      // ignore
    }
  }

  /** Any pause or stop the guard did not ask for. */
  function interrupted(reason: string) {
    // Only an interruption of a clip that is actually playing counts. The app going to the background while
    // nothing plays is cleaned up (so nothing can resume later) but is NOT an interruption of a test.
    const wasPlaying = expectedPlaying;
    expectedPlaying = false;
    hasStarted = false;
    const strategy = getStrategy();
    if (wasPlaying) {
      log('guard', `INTERRUPTED (${reason}); strategy ${strategy}`);
      events.onInterrupted?.(reason);
    } else {
      log(
        'guard',
        `${reason}: no clip was playing, so this is not an interruption of a test; strategy ${strategy}`,
      );
    }
    if (strategy === 'none' || !player) return;
    if (strategy === 'S1') {
      try {
        player.pause();
        player.replace(null);
        log('guard', 'S1: paused and cleared the source; the player is kept');
      } catch (error) {
        log('guard', `S1 failed: ${String(error)}`);
      }
      return;
    }
    // S2 and S3 release the player so the library has nothing registered to resume.
    release('S2/S3 interruption');
    if (strategy === 'S3') {
      void api.setActive(false).then(
        () => log('guard', 'S3: audio session deactivated'),
        (error: unknown) => log('guard', `S3: deactivating failed: ${String(error)}`),
      );
    }
  }

  function onStatus(status: StatusLike) {
    // Log every CHANGE of state, and only a short tick every 5 s while playing (a report with a line per 100 ms is too long to send).
    const key = [
      status.playing,
      status.isLoaded,
      status.didJustFinish,
      status.playbackState,
      status.timeControlStatus,
      status.reasonForWaitingToPlay,
      status.error,
    ].join('|');
    if (key !== lastStateKey) {
      lastStateKey = key;
      log('status', fmt(status));
    } else if (status.playing && Math.floor(status.currentTime / 5) > lastTickLogged) {
      lastTickLogged = Math.floor(status.currentTime / 5);
      log('status', `still playing t=${status.currentTime.toFixed(1)}`);
    }
    if (status.playing) {
      if (!expectedPlaying) {
        flagUnrequested('status reported playing');
        return;
      }
      if (!hasStarted) {
        hasStarted = true;
        const ms = Math.round((api.now() - requestedAt) * 10) / 10;
        log('guard', `playing after ${ms} ms (${label})`);
        events.onLatency?.(ms);
      }
      return;
    }
    if (status.didJustFinish && expectedPlaying) {
      expectedPlaying = false;
      hasStarted = false;
      log('guard', `clip finished (${label})`);
      events.onEnded?.();
      return;
    }
    if (expectedPlaying && hasStarted) interrupted('the player stopped without being asked to');
  }

  async function play(source: Exclude<SourceLike, null>, name: string) {
    const strategy = getStrategy();
    if (strategy === 'S3') await api.setActive(true);
    if (!player) {
      player = api.createPlayer();
      subscription = player.addListener('playbackStatusUpdate', onStatus);
      log('guard', 'player created');
    }
    unrequestedEpisode = false;
    lastStateKey = '';
    lastTickLogged = -1;
    label = name;
    hasStarted = false;
    expectedPlaying = true;
    requestedAt = api.now();
    notePlay();
    log('request', `play ${name} (${strategy})`);
    player.replace(source);
    player.play();
    startWatchdog();
  }

  /** A stop the guard asked for: never counts as an interruption. */
  function stop(why: string) {
    log('request', `stop (${why})`);
    expectedPlaying = false;
    hasStarted = false;
    try {
      player?.pause();
    } catch {
      // ignore
    }
  }

  return {
    play,
    stop,
    /** The app went to the background, the screen locked or the panel closed: treated like an interruption. */
    interrupt: (reason: string) => interrupted(reason),
    /** Forget the player completely (used for the "cold clip" test and when the panel closes). */
    release: (why: string) => release(why),
    get hasPlayer() {
      return player !== null;
    },
    get isExpectingSound() {
      return expectedPlaying;
    },
  };
}

export type GuardedPlayer = ReturnType<typeof createGuardedPlayer>;
