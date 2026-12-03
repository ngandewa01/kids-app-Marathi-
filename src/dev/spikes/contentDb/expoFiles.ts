import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { defaultDatabaseDirectory, openDatabaseAsync } from 'expo-sqlite';
import type { ContentFiles, ContentMeta } from './installer';

/**
 * Milestone 3, checkpoint C0 prototype: the installer's view of a real phone, using
 *   expo-asset        (the bundled .db, resolved from require())
 *   expo-file-system  (File, Directory: copy, move, delete, digest)
 *   expo-sqlite       (opening a database to read content_meta; defaultDatabaseDirectory)
 * The content database lives next to user.db, in expo-sqlite's default database folder.
 * Written against the SDK 58 type definitions; the device run is what confirms it behaves.
 */

const dirUri = () => {
  const dir = String(defaultDatabaseDirectory).replace(/\/+$/, '');
  return dir.startsWith('file://') ? dir : `file://${dir}`;
};

export const fileIn = (name: string) => new File(`${dirUri()}/${name}`);

/** The file behind a bundled asset (copied by expo-asset into its cache on first use). */
export async function bundledFile(assetId: number): Promise<File> {
  const asset = await Asset.fromModule(assetId).downloadAsync();
  if (!asset.localUri) throw new Error('the bundled database has no local file');
  return new File(asset.localUri);
}

export type CopyHook = (copied: File) => Promise<void> | void;

/**
 * @param assetId   what require('...db') returned
 * @param afterCopy test hook: runs after the bundle was copied, and may damage the file or throw
 *                  (used to simulate an interrupted copy)
 */
export function expoContentFiles(assetId: number, afterCopy?: CopyHook): ContentFiles {
  new Directory(dirUri()).create({ intermediates: true, idempotent: true });

  return {
    bundledDigest: async () => (await bundledFile(assetId)).digest('SHA-256'),

    copyBundledTo: async (name) => {
      const destination = fileIn(name);
      await (await bundledFile(assetId)).copy(destination, { overwrite: true });
      await afterCopy?.(destination);
    },

    digest: async (name) => {
      const file = fileIn(name);
      return file.exists ? file.digest('SHA-256') : null;
    },

    move: async (from, to) => {
      await fileIn(from).move(fileIn(to), { overwrite: true });
    },

    remove: async (name) => {
      const file = fileIn(name);
      if (file.exists) file.delete();
    },

    readMeta: async (name): Promise<ContentMeta> => {
      // A separate connection that is closed again, so no handle is left on a file we may replace.
      const db = await openDatabaseAsync(name, { useNewConnection: true });
      try {
        await db.execAsync('PRAGMA query_only = ON');
        const rows = await db.getAllAsync<{ key: string; value: string }>(
          'SELECT key, value FROM content_meta',
        );
        const get = (key: string) => rows.find((row) => row.key === key)?.value;
        return {
          schemaVersion: Number(get('schema_version')),
          contentVersion: Number(get('content_version')),
          language: get('language') ?? '',
        };
      } finally {
        await db.closeAsync();
      }
    },
  };
}
