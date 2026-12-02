import type { Strings } from './packs/mr-IN';

/** Every valid dotted key, such as "common.back". Typos are compile errors. */
type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type StringKey = Leaves<Strings>;

export type Params = Record<string, string | number>;

function lookup(strings: Strings, key: string): string | undefined {
  let node: unknown = strings;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in node) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof node === 'string' ? node : undefined;
}

/**
 * Looks up text for a key and fills in {placeholders}. If the active language lacks the key it
 * falls back to the fallback language, and finally to the key itself, so a gap is visible
 * instead of blank.
 */
export function translate(strings: Strings, fallback: Strings, key: StringKey, params?: Params): string {
  const text = lookup(strings, key) ?? lookup(fallback, key) ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
