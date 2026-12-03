/**
 * A timestamped record of everything the A0 panel does and everything the audio library reports.
 * It lives at module level so it survives leaving and returning to the panel (test T13), and it is the
 * evidence for the report. Developer tools only.
 */

export type LogKind =
  | 'request' // we asked for something (play, stop)
  | 'status' // the library reported a player state
  | 'guard' // the guard acted (interruption detected, player released ...)
  | 'app' // the app moved to the background or came back
  | 'flag' // something that must never happen: sound nobody asked for
  | 'note';

export type LogEntry = { at: number; kind: LogKind; text: string };

const MAX_ENTRIES = 1500;
let entries: LogEntry[] = [];
const listeners = new Set<() => void>();
const counters = { unrequestedPlays: 0, interruptions: 0, plays: 0 };

export const clock = { now: () => Date.now() };

export function log(kind: LogKind, text: string): void {
  entries.push({ at: clock.now(), kind, text });
  if (entries.length > MAX_ENTRIES) entries = entries.slice(-MAX_ENTRIES);
  if (kind === 'flag') counters.unrequestedPlays += 1;
  if (kind === 'guard' && text.startsWith('INTERRUPTED')) counters.interruptions += 1;
  listeners.forEach((listener) => listener());
}

export const getEntries = (): readonly LogEntry[] => entries;
export const getCounters = () => ({ ...counters });

/** Counts since the last clearing of the per-run counters; the panel resets these when a test run starts. */
export function resetCounters(): void {
  counters.unrequestedPlays = 0;
  counters.interruptions = 0;
  counters.plays = 0;
  listeners.forEach((listener) => listener());
}

export function notePlay(): void {
  counters.plays += 1;
}

export function clearLog(): void {
  entries = [];
  resetCounters();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `12:03:41.250` style time for the panel and the report. */
export function formatTime(at: number): string {
  const d = new Date(at);
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}
