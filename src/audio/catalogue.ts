/**
 * Which clips exist, looked up by asset id. It is built from the generated registry (A1), which lists ONLY approved
 * current revisions, so a clip that is missing, unapproved or malformed is simply "not there": no button, no sound, no error.
 */

/** What the player is given: a bundled asset (a number from `require`) or, in tests, a uri. */
export type ClipSource = number | { uri: string };

export type RegistryEntry = {
  source: unknown;
  speaker?: string;
  category?: string;
  revision?: number;
  durationMs?: number;
  sha256?: string;
};

export interface Catalogue {
  /** The playable source for an asset id, or null when there is none. */
  get(assetId: string): ClipSource | null;
  has(assetId: string): boolean;
  size(): number;
}

const isSource = (value: unknown): value is ClipSource =>
  (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'object' &&
    value !== null &&
    typeof (value as { uri?: unknown }).uri === 'string' &&
    (value as { uri: string }).uri.length > 0);

/** An entry whose source is not usable is ignored (it behaves as missing), never thrown on. */
export function createCatalogue(
  entries: Readonly<Record<string, RegistryEntry>> | null | undefined,
): Catalogue {
  const map = new Map<string, ClipSource>();
  for (const [id, entry] of Object.entries(entries ?? {})) {
    if (entry && isSource(entry.source)) map.set(id, entry.source);
  }
  return {
    get: (assetId) => map.get(assetId) ?? null,
    has: (assetId) => map.has(assetId),
    size: () => map.size,
  };
}
