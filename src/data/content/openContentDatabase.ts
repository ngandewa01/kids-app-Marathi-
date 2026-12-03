import { openDatabaseAsync } from 'expo-sqlite';
import { createContentDb, type ContentDb } from './contentDb';
import { expoContentFiles } from './expoFiles';
import { ensureContentDb, type InstallResult } from './installer';

/** One language's content database: its language, the file name it is installed under, and the bundled asset. */
export type ContentPack = { language: string; fileName: string; assetId: number };

/** Opens an already-installed content database for reading only. */
export async function openInstalledContent(fileName: string): Promise<ContentDb> {
  const native = await openDatabaseAsync(fileName);
  try {
    // Expo has no read-only open option, so writes are refused with query_only.
    await native.execAsync('PRAGMA query_only = ON');
    const check = await native.getFirstAsync<{ query_only: number }>('PRAGMA query_only');
    if (check?.query_only !== 1) throw new Error('the content database could not be made read-only');
  } catch (error) {
    await native.closeAsync();
    throw error;
  }
  return createContentDb({
    all: (sql, params) => native.getAllAsync<Record<string, unknown>>(sql, [...params]),
    close: () => native.closeAsync(),
  });
}

/**
 * Makes sure the bundled database is installed (first run, replacement of an older one, repair of a
 * damaged one: see installer.ts), then opens it for reading. Not called at app start-up yet.
 */
export async function openContentDatabase(
  pack: ContentPack,
): Promise<{ db: ContentDb; install: InstallResult }> {
  const install = await ensureContentDb(expoContentFiles(pack.assetId), pack.fileName);
  if (install.meta.language !== pack.language) {
    throw new Error(`${pack.fileName} holds ${install.meta.language}, expected ${pack.language}`);
  }
  return { db: await openInstalledContent(pack.fileName), install };
}
