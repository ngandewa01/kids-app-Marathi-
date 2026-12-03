import type { Observation, RunRecord } from './protocol';

/** A small timestamped log and the recorded runs, at module level so they survive leaving the panel. Developer tools only. */
const entries: string[] = [];
const MAX = 1500;
const listeners = new Set<() => void>();
export const runs: RunRecord[] = [];
export const observations: Observation[] = [];

const stamp = () => {
  const d = new Date();
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
};

export function log(kind: string, text: string): void {
  entries.push(`${stamp()} ${kind.toUpperCase()} ${text}`);
  if (entries.length > MAX) entries.splice(0, entries.length - MAX);
  listeners.forEach((l) => l());
}

export const getLog = (): readonly string[] => entries;
export const version = () => entries.length + runs.length + observations.length;
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function clearAll(): void {
  entries.length = 0;
  runs.length = 0;
  observations.length = 0;
  listeners.forEach((l) => l());
}
