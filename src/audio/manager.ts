import type { Catalogue } from './catalogue';
import type { AudioEngine, EngineEvent } from './engine';
import {
  DEFAULT_SOUND_SETTINGS,
  mayPlay,
  type SoundContext,
  type SoundKind,
  type SoundOrigin,
  type SoundSettings,
} from './settings';

/**
 * The rules of playback (docs/MILESTONE_4_A2_PLAN.md section 2.2). Pure TypeScript over an AudioEngine, so every rule is
 * tested on a fake engine.
 *
 *  - one voice at a time; a new request interrupts the current clip and cancels any queued sequence;
 *  - nothing plays unless the child's settings allow that kind and origin; the master switch overrides all;
 *  - any pause or stop it did not ask for is an INTERRUPTION: it clears the source, cancels the queue and never resumes (R4);
 *  - events from a cleared or replaced source are ignored (R5): every play has its own token and a clip only counts as
 *    finished or paused after it has been seen to start;
 *  - a clip that fails is silent and never blocks anything; after two failures it is reported unavailable (R6);
 *  - fire and forget: `play` returns at once and nothing waits for audio;
 *  - lazy: building a manager touches no player and no audio mode.
 */

export type PlayOptions = { kind: SoundKind; origin?: SoundOrigin };
export type SequenceItem = { assetId: string; kind: SoundKind };

export type ManagerSnapshot = {
  /** The asset id playing or loading now, or null. */
  playing: string | null;
  kind: SoundKind | null;
};

export type ManagerStats = {
  requests: number;
  accepted: number;
  blocked: number;
  finished: number;
  interruptions: number;
  stops: number;
  failures: number;
  /** Events dropped because their source was cleared or replaced. */
  ignoredEvents: number;
  /** Sound the library produced that nobody asked for (the guard silenced it). Must stay zero. */
  unrequested: number;
};

export type ManagerOptions = {
  engine: AudioEngine;
  catalogue: Catalogue;
  settings?: SoundSettings;
  context?: SoundContext;
  /** Pause between the parts of a sequence. */
  sequenceGapMs?: number;
  /** A clip that has not started after this long is treated as failed. */
  startTimeoutMs?: number;
  /** A clip is hidden after this many failures in a session. */
  maxFailures?: number;
  onLog?: (kind: string, message: string) => void;
  /**
   * Called when a request or a sequence ends: how long it took from the request to the end of its last clip, and
   * whether it ran to the end (false when it was interrupted, stopped, replaced or failed). For the pilot evaluation
   * (plan 6.4); it observes only and cannot change playback.
   */
  onTiming?: (event: { assetIds: string[]; totalMs: number; completed: boolean }) => void;
  now?: () => number;
};

type Current = {
  token: number;
  assetId: string;
  kind: SoundKind;
  started: boolean;
  timer: ReturnType<typeof setTimeout> | null;
};
type Sequence = {
  id: number;
  items: readonly SequenceItem[];
  index: number;
  origin: SoundOrigin;
  timer: ReturnType<typeof setTimeout> | null;
};

export function createAudioManager(options: ManagerOptions) {
  const { engine, catalogue } = options;
  const gapMs = options.sequenceGapMs ?? 250;
  const startTimeoutMs = options.startTimeoutMs ?? 4000;
  const maxFailures = options.maxFailures ?? 2;
  const log = options.onLog ?? (() => undefined);
  const now = options.now ?? Date.now;
  /** The request or sequence being timed. */
  let timed: { ids: string[]; startedAt: number } | null = null;
  const endTiming = (completed: boolean) => {
    const run = timed;
    timed = null;
    if (!run) return;
    try {
      options.onTiming?.({ assetIds: run.ids, totalMs: now() - run.startedAt, completed });
    } catch {
      // a listener must never break playback
    }
  };

  let settings: SoundSettings = { ...(options.settings ?? DEFAULT_SOUND_SETTINGS) };
  let context: SoundContext = { screenReader: false, ...options.context };
  let nextToken = 0;
  let nextSequence = 0;
  let current: Current | null = null;
  let sequence: Sequence | null = null;
  const failures = new Map<string, number>();
  const listeners = new Set<(snapshot: ManagerSnapshot) => void>();
  const stats: ManagerStats = {
    requests: 0,
    accepted: 0,
    blocked: 0,
    finished: 0,
    interruptions: 0,
    stops: 0,
    failures: 0,
    ignoredEvents: 0,
    unrequested: 0,
  };

  const snapshot = (): ManagerSnapshot => ({
    playing: current?.assetId ?? null,
    kind: current?.kind ?? null,
  });
  const notify = () => {
    const now = snapshot();
    for (const listener of [...listeners]) {
      try {
        listener(now);
      } catch {
        // a listener must never break playback
      }
    }
  };

  function clearTimers() {
    if (current?.timer) clearTimeout(current.timer);
    if (sequence?.timer) clearTimeout(sequence.timer);
  }

  /** Drops the current clip and the queue, and tells the engine to pause and clear the source. */
  function drop() {
    endTiming(false);
    clearTimers();
    current = null;
    sequence = null;
    try {
      engine.clear();
    } catch {
      // a failing engine must not break the rules
    }
  }

  const failuresOf = (assetId: string) => failures.get(assetId) ?? 0;

  /** May this clip play right now? Used for requests, and by speaker buttons to decide whether to appear. */
  function isPlayable(assetId: string, kind: SoundKind, origin: SoundOrigin = 'tap'): boolean {
    return (
      catalogue.has(assetId) && failuresOf(assetId) < maxFailures && mayPlay(settings, kind, origin, context)
    );
  }

  function fail(assetId: string, why: string) {
    failures.set(assetId, failuresOf(assetId) + 1);
    stats.failures += 1;
    log('failure', `${assetId}: ${why}`);
    drop();
    notify();
  }

  function startClip(assetId: string, kind: SoundKind, seq: Sequence | null): boolean {
    const source = catalogue.get(assetId);
    if (!source) return false;
    clearTimers();
    if (!seq || seq.index === 0) {
      endTiming(false); // a new request replaces whatever was being timed
      timed = { ids: [], startedAt: now() };
    }
    timed?.ids.push(assetId);
    const token = ++nextToken;
    const clip: Current = { token, assetId, kind, started: false, timer: null };
    current = clip;
    sequence = seq;
    clip.timer = setTimeout(() => {
      if (current?.token === token && !current.started) fail(assetId, 'did not start in time');
    }, startTimeoutMs);
    try {
      engine.play(source, token);
    } catch (error) {
      fail(assetId, `engine threw: ${String(error)}`);
      return false;
    }
    notify();
    return true;
  }

  /** Plays one clip. Returns whether it was accepted (blocked, missing and failed clips return false and do nothing). */
  function play(assetId: string, opts: PlayOptions): boolean {
    stats.requests += 1;
    const origin = opts.origin ?? 'tap';
    if (!isPlayable(assetId, opts.kind, origin)) {
      stats.blocked += 1;
      return false;
    }
    // A new request from the child interrupts what is playing and cancels any queued sequence.
    const accepted = startClip(assetId, opts.kind, null);
    if (accepted) stats.accepted += 1;
    return accepted;
  }

  function playNext(seq: Sequence) {
    if (sequence?.id !== seq.id) return;
    const item = seq.items[seq.index];
    if (!item) {
      sequence = null;
      return;
    }
    if (!isPlayable(item.assetId, item.kind, seq.origin)) {
      // A part that cannot play ends the whole sequence: half a sentence is worse than none.
      drop();
      notify();
      return;
    }
    startClip(item.assetId, item.kind, seq);
  }

  /** Plays clips one after another (for example the instruction, then the item's word). Cancelled together. */
  function playSequence(items: readonly SequenceItem[], opts: { origin?: SoundOrigin } = {}): boolean {
    stats.requests += 1;
    const origin = opts.origin ?? 'tap';
    if (items.length === 0 || !items.every((i) => isPlayable(i.assetId, i.kind, origin))) {
      stats.blocked += 1;
      return false;
    }
    const seq: Sequence = { id: ++nextSequence, items, index: 0, origin, timer: null };
    const accepted = startClip(items[0].assetId, items[0].kind, seq);
    if (accepted) stats.accepted += 1;
    return accepted;
  }

  function onFinished(clip: Current) {
    stats.finished += 1;
    clearTimers();
    const seq = sequence;
    current = null;
    notify();
    if (seq && seq.index + 1 < seq.items.length) {
      seq.index += 1;
      seq.timer = setTimeout(() => playNext(seq), gapMs);
    } else {
      sequence = null;
      endTiming(true);
    }
    log('finished', clip.assetId);
  }

  function onEvent(event: EngineEvent) {
    // Sound nobody asked for: silence it, count it, never let it stand.
    if (event.type === 'unexpected-playing') {
      stats.unrequested += 1;
      log('unrequested', 'the library played something nobody asked for; cleared');
      drop();
      notify();
      return;
    }
    const clip = current;
    // R5: an event from a cleared source (no token) or from a source that was replaced (another token) is dropped.
    if (!clip || event.token === null || event.token !== clip.token) {
      stats.ignoredEvents += 1;
      return;
    }
    switch (event.type) {
      case 'started':
        clip.started = true;
        if (clip.timer) clearTimeout(clip.timer);
        clip.timer = null;
        notify();
        return;
      case 'finished':
        // A finish for a clip that never started is a leftover of an earlier source: ignore it.
        if (!clip.started) {
          stats.ignoredEvents += 1;
          return;
        }
        onFinished(clip);
        return;
      case 'paused':
        // A pause nobody asked for while the clip was playing: an interruption. It is final.
        if (!clip.started) {
          stats.ignoredEvents += 1;
          return;
        }
        interrupt('the player stopped without being asked to');
        return;
      case 'failed':
        fail(clip.assetId, event.message ?? 'the player reported an error');
        return;
    }
  }

  const unsubscribeEngine = engine.subscribe(onEvent);

  /** Something outside the manager stopped the sound (a call, an alarm, another app, headphones, the app leaving the screen). Final. */
  function interrupt(reason: string) {
    if (current?.started) stats.interruptions += 1;
    log('interrupted', reason);
    drop();
    notify();
  }

  /** The manager's own stop: a screen change, the child changing, a setting going off. Nothing resumes. */
  function stop(reason: string) {
    if (!current && !sequence) return; // nothing to stop: do not even touch the engine (screens call this freely)
    stats.stops += 1;
    log('stop', reason);
    drop();
    notify();
  }

  function setSettings(next: SoundSettings) {
    const before = current;
    settings = { ...next };
    // Turning something off while it plays silences it at once.
    if (before && !mayPlay(settings, before.kind, 'tap', context)) stop('a setting was turned off');
    else if (sequence && !sequence.items.every((i) => mayPlay(settings, i.kind, sequence!.origin, context)))
      stop('a setting was turned off');
  }

  function setContext(next: Partial<SoundContext>) {
    context = { ...context, ...next };
  }

  return {
    play,
    playSequence,
    stop,
    interrupt,
    setSettings,
    setContext,
    isPlayable,
    /** The current settings (a copy). */
    getSettings: (): SoundSettings => ({ ...settings }),
    getSnapshot: snapshot,
    getStats: (): ManagerStats => ({ ...stats }),
    failureCount: failuresOf,
    /** Clips that failed too often to be offered again this session (for the developer panel). */
    unavailableClips: () => [...failures].filter(([, n]) => n >= maxFailures).map(([id]) => id),
    subscribe: (listener: (snapshot: ManagerSnapshot) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Stops everything and forgets the engine subscription. */
    dispose: () => {
      drop();
      unsubscribeEngine();
      listeners.clear();
    },
  };
}

export type AudioManager = ReturnType<typeof createAudioManager>;
