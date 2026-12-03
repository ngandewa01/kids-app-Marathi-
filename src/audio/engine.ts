import type { ClipSource } from './catalogue';

/**
 * The only thing the manager knows about a sound library. Everything the library can do is reduced to this, so the rules
 * are tested on a fake and one file (expoEngine.ts) is the only place that imports `expo-audio`.
 *
 * Every event carries the TOKEN of the play request it belongs to, or `null` when it belongs to no current request (a
 * source that was cleared, or an event nobody asked for). The manager acts only on events for the current token.
 */
export type EngineEvent = {
  token: number | null;
  type: 'started' | 'finished' | 'paused' | 'failed' | 'unexpected-playing';
  message?: string;
};

export interface AudioEngine {
  /** Starts a clip, replacing any current one. Returns at once; results arrive as events. May throw: the manager swallows it. */
  play(source: ClipSource, token: number): void;
  /** Pauses AND clears the source (keeps the player), so the library has nothing it could resume. Events after this carry no token. */
  clear(): void;
  /** Drops the player completely. */
  release(): void;
  subscribe(listener: (event: EngineEvent) => void): () => void;
}
