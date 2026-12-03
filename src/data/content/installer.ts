/**
 * Installing the bundled, read-only content database (proven in Milestone 3, checkpoint C0).
 *
 * Why not Expo's own import (`importDatabaseFromAssetAsync`)? In expo-sqlite 58 it is marked
 * hidden ("exposed only for testing purposes"), it skips the copy when a file already exists
 * (so a half-copied file would stay forever), and on Android it copies straight onto the live
 * file. This protocol does not rely on a copy or a move being atomic. It relies only on checks:
 *
 *   1. delete a leftover temporary file from an interrupted run
 *   2. installed file has the same digest as the bundled one -> nothing to do
 *   3. otherwise copy the bundle to a temporary name, then check its digest, then check it opens
 *      and has a content layout this app understands
 *   4. only then move it over the real name, and check the digest again
 *
 * Whatever state a crash leaves behind (no file, a truncated file, a stray temporary file, an old
 * version), the next start repairs it, because the bundle is always there to install from.
 * This module has no Expo imports so the same code is tested in Jest and run on a phone.
 */

/** The content layouts (content_meta.schema_version) this app can read. */
export const SUPPORTED_CONTENT_SCHEMA = { min: 1, max: 1 } as const;

/**
 * What a content database says about itself. `contentVersion` is a hash of the source content
 * (a string), so it changes whenever the content does and nobody has to remember to bump it.
 */
export type ContentMeta = { schemaVersion: number; contentVersion: string; language: string };

/** Everything the installer needs from the phone. Files are named inside the database folder. */
export type ContentFiles = {
  /** Digest of the bundled asset. */
  bundledDigest(): Promise<string>;
  /** Writes the bundled asset to a file with this name, replacing any file of that name. */
  copyBundledTo(name: string): Promise<void>;
  /** Digest of a file, or null if it does not exist. */
  digest(name: string): Promise<string | null>;
  /** Moves a file over another name, replacing it. */
  move(from: string, to: string): Promise<void>;
  /** Deletes a file. Not an error if it is missing. */
  remove(name: string): Promise<void>;
  /** Opens the file as a database, reads content_meta, closes it. Throws if it is unreadable. */
  readMeta(name: string): Promise<ContentMeta>;
};

export type InstallStatus =
  | 'current' // already installed and identical to the bundle
  | 'installed' // there was nothing, now installed
  | 'replaced' // an older valid copy was replaced
  | 'repaired' // an unreadable or damaged copy was replaced
  | 'kept-previous'; // the new copy could not be installed; the older valid copy stays in use

export type InstallErrorCode = 'copy-failed' | 'verify-failed' | 'unreadable' | 'unsupported-schema';

export class ContentInstallError extends Error {
  constructor(
    readonly code: InstallErrorCode,
    readonly cause?: unknown,
  ) {
    super(code);
    this.name = 'ContentInstallError';
  }
}

export type InstallResult = { status: InstallStatus; meta: ContentMeta; problem?: InstallErrorCode };

export function isSupportedSchema(meta: ContentMeta): boolean {
  return (
    Number.isInteger(meta.schemaVersion) &&
    meta.schemaVersion >= SUPPORTED_CONTENT_SCHEMA.min &&
    meta.schemaVersion <= SUPPORTED_CONTENT_SCHEMA.max
  );
}

const SIDE_FILES = ['-journal', '-wal', '-shm'] as const;

async function removeWithSideFiles(files: ContentFiles, name: string) {
  await files.remove(name);
  for (const suffix of SIDE_FILES) await files.remove(name + suffix);
}

/** Makes sure `name` is an intact copy of the bundled content database. Safe to run at every start. */
export async function ensureContentDb(files: ContentFiles, name: string): Promise<InstallResult> {
  const tmp = `${name}.tmp`;

  // 1. A temporary file left by an interrupted run is never trusted.
  await removeWithSideFiles(files, tmp);

  const want = await files.bundledDigest();
  const have = await files.digest(name);

  // 2. What is installed, and is it usable?
  let previous: ContentMeta | null = null;
  if (have !== null) {
    try {
      previous = await files.readMeta(name);
    } catch {
      previous = null; // damaged or not a database
    }
  }
  if (have === want && previous) {
    if (!isSupportedSchema(previous)) throw new ContentInstallError('unsupported-schema');
    return { status: 'current', meta: previous };
  }

  // The older copy keeps working if the new one cannot be installed, but only if this app can read it.
  const fallback = (problem: InstallErrorCode, cause: unknown): InstallResult => {
    if (previous && isSupportedSchema(previous)) return { status: 'kept-previous', meta: previous, problem };
    throw new ContentInstallError(problem, cause);
  };

  // 3. Copy to a temporary name and check it before it can replace anything.
  try {
    await files.copyBundledTo(tmp);
  } catch (error) {
    await removeWithSideFiles(files, tmp);
    return fallback('copy-failed', error);
  }
  if ((await files.digest(tmp)) !== want) {
    await removeWithSideFiles(files, tmp);
    return fallback('verify-failed', undefined);
  }
  let meta: ContentMeta;
  try {
    meta = await files.readMeta(tmp);
  } catch (error) {
    await removeWithSideFiles(files, tmp);
    return fallback('unreadable', error);
  }
  if (!isSupportedSchema(meta)) {
    // A layout from a newer app version: refuse it. What is installed is left exactly as it was.
    await removeWithSideFiles(files, tmp);
    throw new ContentInstallError('unsupported-schema');
  }

  // 4. Replace, then check the result. A crash anywhere in here is repaired by the next start.
  try {
    for (const suffix of SIDE_FILES) await files.remove(name + suffix);
    await files.move(tmp, name);
  } catch (error) {
    await removeWithSideFiles(files, tmp);
    // Some platforms delete the destination before moving. Only fall back if the old copy survived.
    if ((await files.digest(name)) !== have) throw new ContentInstallError('copy-failed', error);
    return fallback('copy-failed', error);
  }
  if ((await files.digest(name)) !== want) throw new ContentInstallError('verify-failed');

  return {
    status: have === null ? 'installed' : previous ? 'replaced' : 'repaired',
    meta,
  };
}
